/**
 * Convierte cualquier imagen (JPG, PNG, WEBP, etc.) o documento PDF a formato .webp
 * optimizado en el navegador antes de subirlo a Supabase Storage.
 * Esto evita sobrecargar el servidor de Vercel y mantiene liviana la base/storage.
 */

const MAX_IMAGE_DIMENSION = 1600;
const MAX_PDF_WIDTH = 1400;
const WEBP_QUALITY = 0.82;

function replaceExtensionWithWebp(filename: string): string {
  const base = filename.replace(/\.[^/.]+$/, '') || 'documento';
  return `${base}.webp`;
}

function canvasToWebpFile(canvas: HTMLCanvasElement, originalName: string): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('No se pudo generar la imagen .webp.'));
          return;
        }
        resolve(
          new File([blob], replaceExtensionWithWebp(originalName), {
            type: 'image/webp',
            lastModified: Date.now(),
          })
        );
      },
      'image/webp',
      WEBP_QUALITY
    );
  });
}

async function imageFileToWebp(file: File): Promise<File> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
      image.src = objectUrl;
    });

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
      const ratio = Math.min(MAX_IMAGE_DIMENSION / width, MAX_IMAGE_DIMENSION / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Tu navegador no soporta conversión de imágenes.');
    }

    // Fondo blanco para evitar transparencias negras en PNGs
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    return await canvasToWebpFile(canvas, file.name);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function pdfFileToWebp(file: File): Promise<File> {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  // Renderizamos hasta 2 páginas apiladas verticalmente (suficiente para recibos y constancias)
  const pagesToRender = Math.min(pdf.numPages, 2);
  const renderedPages: HTMLCanvasElement[] = [];

  for (let pageNum = 1; pageNum <= pagesToRender; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const unscaledViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(2, MAX_PDF_WIDTH / unscaledViewport.width);
    const viewport = page.getViewport({ scale });

    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = Math.round(viewport.width);
    pageCanvas.height = Math.round(viewport.height);

    const ctx = pageCanvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo inicializar el lienzo para convertir el PDF.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas: pageCanvas,
    }).promise;

    renderedPages.push(pageCanvas);
  }

  if (renderedPages.length === 1) {
    return await canvasToWebpFile(renderedPages[0], file.name);
  }

  // Combinar páginas verticalmente
  const totalWidth = Math.max(...renderedPages.map((c) => c.width));
  const gap = 16;
  const totalHeight = renderedPages.reduce((sum, c) => sum + c.height, 0) + gap * (renderedPages.length - 1);

  const combinedCanvas = document.createElement('canvas');
  combinedCanvas.width = totalWidth;
  combinedCanvas.height = totalHeight;

  const combinedCtx = combinedCanvas.getContext('2d');
  if (!combinedCtx) {
    throw new Error('No se pudo combinar las páginas del PDF.');
  }

  combinedCtx.fillStyle = '#f1f5f9';
  combinedCtx.fillRect(0, 0, totalWidth, totalHeight);

  let offsetY = 0;
  for (const pageCanvas of renderedPages) {
    combinedCtx.drawImage(pageCanvas, 0, offsetY);
    offsetY += pageCanvas.height + gap;
  }

  return await canvasToWebpFile(combinedCanvas, file.name);
}

/**
 * Convierte un archivo PDF o imagen a .webp optimizado en el cliente.
 */
export async function convertFileToWebp(file: File): Promise<File> {
  const isPdf =
    file.type === 'application/pdf' ||
    file.name.toLowerCase().endsWith('.pdf');

  if (isPdf) {
    return await pdfFileToWebp(file);
  }

  if (file.type.startsWith('image/')) {
    return await imageFileToWebp(file);
  }

  throw new Error('Formato no soportado. Subí un archivo PDF o una imagen (JPG, PNG, WEBP).');
}
