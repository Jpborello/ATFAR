'use client';

import { useState, useEffect } from 'react';
import {
  Gift,
  Upload,
  Send,
  CheckCircle,
  AlertCircle,
  FileText,
  Loader2,
  LogIn,
  Building2,
  Sparkles,
  MapPin,
  Clock,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { convertFileToWebp } from '@/lib/fileToWebp';

export default function CajasNavidenasPage() {
  const [affiliateData, setAffiliateData] = useState({
    fullName: '',
    dni: '',
    email: '',
    phone: '',
  });

  const [pharmacyData, setPharmacyData] = useState({
    pharmacyName: '',
    pharmacyLocality: '',
  });

  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [convertingFile, setConvertingFile] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const [checkingSession, setCheckingSession] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const checkSession = async () => {
      const isConfigured =
        process.env.NEXT_PUBLIC_SUPABASE_URL !== 'your_supabase_project_url_here' &&
        !!process.env.NEXT_PUBLIC_SUPABASE_URL;

      if (!isConfigured) {
        setCheckingSession(false);
        return;
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setUserId(session.user.id);
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name, phone, email')
          .eq('id', session.user.id)
          .maybeSingle();

        setAffiliateData((prev) => ({
          ...prev,
          fullName: profile?.full_name || prev.fullName,
          phone: profile?.phone || prev.phone,
          email: session.user.email || profile?.email || prev.email,
        }));
      }
      setCheckingSession(false);
    };
    checkSession();
  }, []);

  const handleAffiliateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setAffiliateData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePharmacyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setPharmacyData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const validTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
      const isPdfByExt = file.name.toLowerCase().endsWith('.pdf');
      if (!validTypes.includes(file.type) && !isPdfByExt) {
        toast.warning('Formato inválido. Subí un archivo PDF o una imagen (JPG, PNG, WEBP).');
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.warning('El archivo supera el límite de 10 MB.');
        return;
      }
      setReceiptFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      toast.warning('Necesitás iniciar sesión con tu cuenta de afiliado para anotarte.');
      return;
    }
    if (!receiptFile) {
      toast.warning('Adjuntá una copia de tu último recibo de sueldo para verificar tu afiliación.');
      return;
    }
    if (!pharmacyData.pharmacyName.trim() || !pharmacyData.pharmacyLocality.trim()) {
      toast.warning('Completá el nombre de la farmacia donde trabajás y la localidad.');
      return;
    }

    setLoading(true);
    setStatus('idle');
    setErrorMessage('');

    try {
      const isConfigured =
        process.env.NEXT_PUBLIC_SUPABASE_URL !== 'your_supabase_project_url_here' &&
        !!process.env.NEXT_PUBLIC_SUPABASE_URL;

      if (!isConfigured) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        setStatus('success');
        setReceiptFile(null);
        setLoading(false);
        return;
      }

      // 1. Convertir PDF o imagen a .webp optimizado en el cliente
      setConvertingFile(true);
      const webpFile = await convertFileToWebp(receiptFile);
      setConvertingFile(false);

      // 2. Subir comprobante .webp al bucket 'receipts'
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 12)}.webp`;
      const filePath = `cajas-navidenas/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('receipts')
        .upload(filePath, webpFile, {
          contentType: 'image/webp',
        });

      if (uploadError) throw new Error(`Error al subir comprobante: ${uploadError.message}`);

      // 3. Obtener URL pública
      const { data: { publicUrl } } = supabase.storage
        .from('receipts')
        .getPublicUrl(filePath);

      // 4. Registrar solicitud en 'benefit_requests'
      const { error: insertError } = await supabase
        .from('benefit_requests')
        .insert({
          employee_id: userId,
          benefit_type: 'cajas_navidenas_2026',
          status: 'pending',
          attachment_url: publicUrl,
          metadata: {
            affiliate_name: affiliateData.fullName.trim(),
            affiliate_dni: affiliateData.dni.trim(),
            affiliate_email: affiliateData.email.trim(),
            affiliate_phone: affiliateData.phone.trim(),
            pharmacy_name: pharmacyData.pharmacyName.trim(),
            pharmacy_locality: pharmacyData.pharmacyLocality.trim(),
          },
        });

      if (insertError) throw new Error(`Error al registrar la inscripción: ${insertError.message}`);

      setStatus('success');
      setPharmacyData({ pharmacyName: '', pharmacyLocality: '' });
      setReceiptFile(null);
      toast.success('¡Inscripción registrada para la Caja Navideña!');
    } catch (error: unknown) {
      console.error(error);
      setConvertingFile(false);
      const msg = error instanceof Error ? error.message : 'Error al procesar la solicitud.';
      setErrorMessage(msg);
      setStatus('error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative py-12 px-4 sm:px-6 lg:px-8">
      {/* Background decoration */}
      <div className="absolute inset-0 max-w-7xl mx-auto h-[400px] pointer-events-none opacity-20 dark:opacity-30">
        <div className="absolute top-[10%] right-[10%] w-[300px] h-[300px] rounded-full bg-emerald-500 blur-[90px]" />
      </div>

      <div className="max-w-4xl mx-auto relative space-y-10">
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider border border-emerald-500/20">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Beneficio Fin de Año 2026</span>
          </div>
          <div className="flex justify-center">
            <div className="inline-flex p-3 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 rounded-2xl">
              <Gift className="w-8 h-8" />
            </div>
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            Inscripción Cajas Navideñas 2026
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Beneficio exclusivo para trabajadores de farmacia afiliados al sindicato. Completá tus datos, indicá la farmacia y localidad donde trabajás y adjuntá tu último recibo de sueldo.
          </p>

          {/* Info de Retiro Oficial */}
          <div className="max-w-2xl mx-auto bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6 text-left">
            <div className="flex items-center gap-2.5 text-emerald-800 dark:text-emerald-300">
              <MapPin className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider block text-emerald-700/80 dark:text-emerald-400">
                  Lugar de Retiro
                </span>
                <span className="text-sm font-extrabold">Entre Ríos 3324 (Rosario)</span>
              </div>
            </div>
            <div className="hidden sm:block w-px h-8 bg-emerald-500/30" />
            <div className="flex items-center gap-2.5 text-emerald-800 dark:text-emerald-300">
              <Clock className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider block text-emerald-700/80 dark:text-emerald-400">
                  Fecha y Horario
                </span>
                <span className="text-sm font-extrabold">Desde el Miércoles 16/12 • 09:00 a 15:00 hs</span>
              </div>
            </div>
          </div>
        </div>

        {checkingSession ? (
          <div className="bg-card border border-border rounded-3xl p-12 text-center shadow-lg flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <p className="text-sm font-medium text-muted-foreground">Verificando tu sesión...</p>
          </div>
        ) : !userId ? (
          <div className="bg-card border border-border rounded-3xl p-8 sm:p-10 text-center space-y-6 shadow-xl">
            <div className="inline-flex p-4 bg-primary/10 text-primary rounded-full">
              <LogIn className="w-10 h-10" />
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h2 className="text-2xl font-bold text-foreground">Iniciá sesión para anotarte</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                La inscripción a las cajas navideñas es exclusiva para afiliados registrados en el portal. Ingresá con tu cuenta de empleado (o creá una en 1 minuto) para continuar.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                href="/login?redirect=/cajas-navidenas"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/95 transition-all shadow-md"
              >
                <LogIn className="w-4 h-4" />
                <span>Iniciar Sesión / Registrarme</span>
              </Link>
              <Link
                href="/"
                className="inline-flex items-center justify-center px-5 py-3 rounded-xl border border-border text-sm font-semibold text-foreground hover:bg-muted/30 transition-all"
              >
                Volver al inicio
              </Link>
            </div>
          </div>
        ) : status === 'success' ? (
          <div className="bg-card border border-border rounded-3xl p-8 sm:p-10 text-center space-y-6 shadow-xl animate-fadeIn">
            <div className="inline-flex p-4 bg-emerald-500/10 text-emerald-500 rounded-full">
              <CheckCircle className="w-12 h-12" />
            </div>
            <h2 className="text-2xl font-bold text-foreground">¡Inscripción Registrada con Éxito!</h2>
            <p className="text-muted-foreground max-w-md mx-auto">
              Recibimos tus datos y comprobante para la <strong>Caja Navideña 2026</strong>. Podrás seguir el estado de tu solicitud desde tu panel de empleado.
            </p>
            <div className="max-w-md mx-auto bg-emerald-500/10 border border-emerald-500/25 rounded-2xl p-4 text-xs font-semibold text-emerald-800 dark:text-emerald-300 space-y-1">
              <p className="font-extrabold uppercase tracking-wider text-[10px]">Recordatorio de Retiro</p>
              <p>A partir del <strong>miércoles 16 de diciembre</strong> en <strong>calle Entre Ríos 3324</strong>, de <strong>09:00 a 15:00 horas</strong>.</p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                href="/empleado"
                className="px-6 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition-colors"
              >
                Ver estado en Mi Portal
              </Link>
              <button
                onClick={() => setStatus('idle')}
                className="px-6 py-2.5 rounded-xl border border-border text-foreground text-sm font-semibold hover:bg-muted/30 transition-colors cursor-pointer"
              >
                Cargar otra solicitud
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-card border border-border rounded-3xl p-6 sm:p-10 shadow-xl glass">
            <form onSubmit={handleSubmit} className="space-y-8">
              {status === 'error' && (
                <div className="flex items-start gap-2.5 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-600 text-sm">
                  <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Affiliate Info */}
              <div className="space-y-4">
                <h3 className="text-md font-bold text-foreground border-b border-border pb-2 flex items-center gap-2">
                  <span className="w-1.5 h-4 bg-secondary rounded-full" />
                  Datos del Afiliado
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="fullName" className="text-sm font-semibold text-foreground">
                      Nombre y Apellido *
                    </label>
                    <input
                      type="text"
                      id="fullName"
                      name="fullName"
                      required
                      value={affiliateData.fullName}
                      onChange={handleAffiliateChange}
                      placeholder="Ej. María González"
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-secondary/55 text-sm transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="dni" className="text-sm font-semibold text-foreground">
                      DNI *
                    </label>
                    <input
                      type="text"
                      id="dni"
                      name="dni"
                      required
                      value={affiliateData.dni}
                      onChange={handleAffiliateChange}
                      placeholder="Ej. 30444555"
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-secondary/55 text-sm transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="email" className="text-sm font-semibold text-foreground">
                      Email de contacto *
                    </label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      required
                      value={affiliateData.email}
                      onChange={handleAffiliateChange}
                      placeholder="ejemplo@correo.com"
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-secondary/55 text-sm transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="phone" className="text-sm font-semibold text-foreground">
                      Teléfono Móvil / WhatsApp *
                    </label>
                    <input
                      type="tel"
                      id="phone"
                      name="phone"
                      required
                      value={affiliateData.phone}
                      onChange={handleAffiliateChange}
                      placeholder="Ej. 3415556677"
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-secondary/55 text-sm transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* Pharmacy Info */}
              <div className="space-y-4 pt-2">
                <h3 className="text-md font-bold text-foreground border-b border-border pb-2 flex items-center gap-2">
                  <span className="w-1.5 h-4 bg-primary rounded-full" />
                  Datos de la Farmacia donde Trabaja
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="pharmacyName" className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-primary" />
                      <span>Nombre de la Farmacia *</span>
                    </label>
                    <input
                      type="text"
                      id="pharmacyName"
                      name="pharmacyName"
                      required
                      value={pharmacyData.pharmacyName}
                      onChange={handlePharmacyChange}
                      placeholder="Ej. Farmacia San Martín"
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/55 text-sm transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="pharmacyLocality" className="text-sm font-semibold text-foreground">
                      Localidad *
                    </label>
                    <input
                      type="text"
                      id="pharmacyLocality"
                      name="pharmacyLocality"
                      required
                      value={pharmacyData.pharmacyLocality}
                      onChange={handlePharmacyChange}
                      placeholder="Ej. Rosario"
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/55 text-sm transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* Pay Slip Upload */}
              <div className="space-y-4 pt-2">
                <h3 className="text-md font-bold text-foreground border-b border-border pb-2 flex items-center gap-2">
                  <span className="w-1.5 h-4 bg-emerald-500 rounded-full" />
                  Comprobante de Recibo de Sueldo
                </h3>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-foreground block">
                    Adjuntar último Recibo de Sueldo *
                  </label>
                  <div className="border-2 border-dashed border-border rounded-xl p-6 text-center hover:border-secondary/60 hover:bg-muted/10 transition-all cursor-pointer relative group">
                    <input
                      type="file"
                      accept=".pdf,image/png,image/jpeg,image/webp"
                      onChange={handleFileChange}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <div className="p-3 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full group-hover:scale-105 transition-transform">
                        <Upload className="w-6 h-6" />
                      </div>
                      {receiptFile ? (
                        <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                          <FileText className="w-4.5 h-4.5 text-emerald-500" />
                          <span>{receiptFile.name} ({(receiptFile.size / 1024 / 1024).toFixed(2)} MB)</span>
                        </div>
                      ) : (
                        <>
                          <p className="text-sm font-semibold text-foreground">
                            Hacé clic para buscar o arrastrá tu recibo acá
                          </p>
                          <p className="text-xs text-muted-foreground">
                            PDF, JPG, PNG o WEBP (hasta 10 MB — se optimiza automáticamente a .webp)
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center px-6 py-3.5 rounded-xl bg-primary text-primary-foreground font-bold hover:bg-primary/95 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed group cursor-pointer"
                >
                  {loading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin mr-2" />
                      {convertingFile ? 'Optimizando comprobante (.webp)...' : 'Registrando inscripción...'}
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-2 group-hover:translate-x-0.5 transition-transform" />
                      Registrarme para Caja Navideña
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
