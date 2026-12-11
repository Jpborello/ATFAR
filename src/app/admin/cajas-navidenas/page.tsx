/* eslint-disable @next/next/no-img-element */
'use client';

import { useState, useEffect } from 'react';
import {
  PackageCheck,
  Search,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  Loader2,
  FileText,
  ExternalLink,
  Building2,
  Download,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { BenefitRequest } from '@/types';
import { confirmDialog } from '@/components/shared/ConfirmDialog';

export default function AdminCajasNavidenasPage() {
  const [requests, setRequests] = useState<BenefitRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedRequest, setSelectedRequest] = useState<BenefitRequest | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    async function fetchRequests() {
      try {
        const { data, error } = await supabase
          .from('benefit_requests')
          .select('*')
          .eq('benefit_type', 'cajas_navidenas_2026')
          .order('created_at', { ascending: false });

        if (error) throw error;
        setRequests(data || []);
      } catch (err) {
        console.error('Error loading cajas navidenas requests:', err);
        toast.error('No pudimos cargar los inscriptos a Cajas Navideñas.', {
          description: 'Revisá tu conexión y volvé a intentarlo.',
        });
      } finally {
        setLoading(false);
      }
    }

    fetchRequests();
  }, []);

  const handleUpdateStatus = async (id: string, newStatus: 'approved' | 'rejected' | 'pending' | 'delivered') => {
    setActionLoading(id);
    try {
      const { error } = await supabase
        .from('benefit_requests')
        .update({ status: newStatus })
        .eq('id', id);

      if (error) throw error;
      setRequests((prev) => prev.map((req) => (req.id === id ? { ...req, status: newStatus } : req)));
      if (selectedRequest?.id === id) {
        setSelectedRequest((prev) => (prev ? { ...prev, status: newStatus } : null));
      }
      toast.success(
        newStatus === 'delivered'
          ? 'Caja navideña marcada como ENTREGADA.'
          : newStatus === 'approved'
          ? 'Inscripción aprobada.'
          : newStatus === 'rejected'
          ? 'Inscripción rechazada.'
          : 'Auditoría reabierta.'
      );
    } catch (err) {
      console.error('Error updating request status:', err);
      toast.error('Ocurrió un error al actualizar el estado.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (id: string, attachmentUrl: string) => {
    const confirmed = await confirmDialog({
      title: 'Eliminar inscripción',
      message: '¿Seguro que deseas eliminar esta inscripción permanentemente? Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar',
      danger: true,
    });
    if (!confirmed) return;

    setActionLoading(id);
    try {
      const { error } = await supabase
        .from('benefit_requests')
        .delete()
        .eq('id', id);

      if (error) throw error;

      if (attachmentUrl) {
        try {
          const urlParts = attachmentUrl.split('/receipts/');
          if (urlParts.length > 1) {
            const filePath = decodeURIComponent(urlParts[1]);
            await supabase.storage.from('receipts').remove([filePath]);
          }
        } catch (storeErr) {
          console.error('Error deleting file from storage:', storeErr);
        }
      }

      setRequests((prev) => prev.filter((req) => req.id !== id));
      setIsModalOpen(false);
      setSelectedRequest(null);
      toast.success('Inscripción eliminada.');
    } catch (err) {
      console.error('Error deleting request:', err);
      toast.error('Ocurrió un error al eliminar el registro.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleExportCsv = () => {
    if (filteredRequests.length === 0) {
      toast.warning('No hay registros para exportar.');
      return;
    }

    const headers = [
      'Afiliado',
      'DNI / CUIL',
      'Email',
      'Teléfono',
      'Farmacia',
      'Localidad',
      'Estado',
      'Fecha Inscripción',
      'Comprobante',
    ];

    const escapeCsv = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;

    const rows = filteredRequests.map((r) => [
      escapeCsv(r.metadata?.affiliate_name || ''),
      escapeCsv(r.metadata?.affiliate_dni || r.metadata?.affiliate_cuil || ''),
      escapeCsv(r.metadata?.affiliate_email || ''),
      escapeCsv(r.metadata?.affiliate_phone || ''),
      escapeCsv(r.metadata?.pharmacy_name || ''),
      escapeCsv(r.metadata?.pharmacy_locality || r.metadata?.pharmacy_address || ''),
      escapeCsv(
        r.status === 'delivered'
          ? 'Entregada'
          : r.status === 'approved'
          ? 'Aprobada'
          : r.status === 'rejected'
          ? 'Rechazada'
          : 'Pendiente'
      ),
      escapeCsv(r.created_at ? new Date(r.created_at).toLocaleDateString('es-AR') : ''),
      escapeCsv(r.attachment_url || ''),
    ]);

    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `inscriptos_cajas_navidenas_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const totalCount = requests.length;
  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const approvedCount = requests.filter((r) => r.status === 'approved').length;
  const deliveredCount = requests.filter((r) => r.status === 'delivered').length;
  const rejectedCount = requests.filter((r) => r.status === 'rejected').length;

  const filteredRequests = requests.filter((req) => {
    const name = req.metadata?.affiliate_name || '';
    const dniOrCuil = req.metadata?.affiliate_dni || req.metadata?.affiliate_cuil || '';
    const email = req.metadata?.affiliate_email || '';
    const phone = req.metadata?.affiliate_phone || '';
    const pharmacyName = req.metadata?.pharmacy_name || '';
    const pharmacyLoc = req.metadata?.pharmacy_locality || req.metadata?.pharmacy_address || '';

    const q = searchQuery.toLowerCase();
    const matchesSearch =
      name.toLowerCase().includes(q) ||
      dniOrCuil.includes(searchQuery) ||
      email.toLowerCase().includes(q) ||
      phone.includes(searchQuery) ||
      pharmacyName.toLowerCase().includes(q) ||
      pharmacyLoc.toLowerCase().includes(q);

    const matchesStatus = filterStatus === 'all' || req.status === filterStatus;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Inscriptos Cajas Navideñas 2026
          </h1>
          <p className="text-xs font-semibold text-muted-foreground">
            Control de trabajadores afiliados inscriptos, farmacia donde trabajan y recibos de sueldo.
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/95 transition-all shadow-sm cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Exportar Listado (.CSV)</span>
        </button>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Total Inscriptos</span>
            <PackageCheck className="w-4 h-4 text-primary" />
          </div>
          <span className="text-2xl font-black text-foreground block">{totalCount}</span>
        </div>
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Pendientes</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <span className="text-2xl font-black text-amber-600 block">{pendingCount}</span>
        </div>
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Aprobadas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <span className="text-2xl font-black text-emerald-600 block">{approvedCount}</span>
        </div>
        <div className="bg-card border border-indigo-200 bg-indigo-50/40 rounded-2xl p-5 shadow-sm space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider">Entregadas</span>
            <PackageCheck className="w-4 h-4 text-indigo-600" />
          </div>
          <span className="text-2xl font-black text-indigo-700 block">{deliveredCount}</span>
        </div>
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Rechazadas</span>
            <XCircle className="w-4 h-4 text-red-500" />
          </div>
          <span className="text-2xl font-black text-red-600 block">{rejectedCount}</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Buscar por nombre, CUIL, farmacia, teléfono o email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-card text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-border bg-card text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
        >
          <option value="all">Todos los estados</option>
          <option value="pending">Pendientes</option>
          <option value="approved">Aprobadas</option>
          <option value="delivered">Entregadas</option>
          <option value="rejected">Rechazadas</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-3xl shadow-premium overflow-hidden">
        {loading ? (
          <div className="p-12 text-center flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Cargando inscriptos...</span>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <PackageCheck className="w-10 h-10 text-muted-foreground/40 mx-auto" />
            <p className="text-sm font-bold text-foreground">No se encontraron inscripciones</p>
            <p className="text-xs text-muted-foreground">
              Cuando los afiliados se anoten desde el portal aparecerán acá.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/30 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                  <th className="py-4 px-6">Afiliado</th>
                  <th className="py-4 px-6">Farmacia donde Trabaja</th>
                  <th className="py-4 px-6">Contacto</th>
                  <th className="py-4 px-6">Fecha</th>
                  <th className="py-4 px-6">Estado</th>
                  <th className="py-4 px-6 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 text-xs">
                {filteredRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-muted/20 transition-colors">
                    <td className="py-4 px-6">
                      <span className="font-bold text-foreground block">{req.metadata?.affiliate_name || 'Sin nombre'}</span>
                      <span className="text-[11px] text-muted-foreground font-mono">
                        DNI: {req.metadata?.affiliate_dni || req.metadata?.affiliate_cuil || '—'}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="font-bold text-foreground flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                        <span>{req.metadata?.pharmacy_name || 'Sin farmacia'}</span>
                      </span>
                      <span className="text-[11px] text-muted-foreground block">
                        {req.metadata?.pharmacy_locality || req.metadata?.pharmacy_address || '—'}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="font-medium text-foreground block">{req.metadata?.affiliate_phone || '—'}</span>
                      <span className="text-[11px] text-muted-foreground block">{req.metadata?.affiliate_email || '—'}</span>
                    </td>
                    <td className="py-4 px-6 text-[11px] font-medium text-muted-foreground">
                      {req.created_at ? new Date(req.created_at).toLocaleDateString('es-AR') : '—'}
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide border ${
                          req.status === 'delivered'
                            ? 'bg-indigo-500/10 text-indigo-700 border-indigo-500/25'
                            : req.status === 'approved'
                            ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                            : req.status === 'rejected'
                            ? 'bg-red-500/10 text-red-600 border-red-500/20'
                            : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                        }`}
                      >
                        {req.status === 'delivered'
                          ? 'Entregada'
                          : req.status === 'approved'
                          ? 'Aprobada'
                          : req.status === 'rejected'
                          ? 'Rechazada'
                          : 'Pendiente'}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {req.status !== 'delivered' && req.status !== 'rejected' && (
                          <button
                            onClick={() => handleUpdateStatus(req.id, 'delivered')}
                            disabled={actionLoading === req.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 text-[10px] font-bold uppercase tracking-wide transition-all shadow-sm cursor-pointer disabled:opacity-50"
                            title="Marcar caja como entregada"
                          >
                            <PackageCheck className="w-3.5 h-3.5" />
                            <span>Entregado</span>
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setSelectedRequest(req);
                            setIsModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg border border-border text-foreground hover:bg-muted/40 transition-all cursor-pointer"
                          title="Ver detalle y recibo"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(req.id, req.attachment_url || '')}
                          disabled={actionLoading === req.id}
                          className="p-1.5 rounded-lg border border-border text-red-500 hover:bg-red-500/10 hover:border-red-500/20 transition-all cursor-pointer"
                          title="Eliminar inscripción"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {isModalOpen && selectedRequest && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-card border border-border rounded-3xl max-w-lg w-full overflow-hidden shadow-premium relative animate-scaleIn flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-foreground tracking-tight">Detalle de Inscripción</h3>
                <p className="text-[10px] text-muted-foreground font-semibold">
                  Presentada{' '}
                  {selectedRequest.created_at
                    ? `el ${new Date(selectedRequest.created_at).toLocaleDateString('es-AR')} a las ${new Date(
                        selectedRequest.created_at
                      ).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}`
                    : ''}
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-xs text-muted-foreground hover:text-foreground font-bold cursor-pointer bg-transparent border-0"
              >
                Cerrar
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto flex-1 text-left">
              {/* Affiliate Profile */}
              <div className="bg-muted/20 border border-border/60 rounded-2xl p-4 space-y-3">
                <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest block">
                  Datos del Afiliado
                </span>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-[10px] text-muted-foreground block">Nombre y Apellido</span>
                    <span className="text-xs font-bold text-foreground block">{selectedRequest.metadata?.affiliate_name}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground block">DNI / CUIL</span>
                    <span className="text-xs font-bold text-foreground block font-mono">
                      {selectedRequest.metadata?.affiliate_dni || selectedRequest.metadata?.affiliate_cuil || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground block">Email</span>
                    <span className="text-xs font-bold text-foreground block break-all">{selectedRequest.metadata?.affiliate_email}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground block">Teléfono</span>
                    <span className="text-xs font-bold text-foreground block">{selectedRequest.metadata?.affiliate_phone}</span>
                  </div>
                </div>
              </div>

              {/* Pharmacy Info */}
              <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-4 space-y-3">
                <span className="text-[9px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-widest block">
                  Farmacia donde Trabaja
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-[10px] text-muted-foreground block">Nombre de la Farmacia</span>
                    <span className="text-xs font-bold text-foreground block">{selectedRequest.metadata?.pharmacy_name || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground block">Localidad</span>
                    <span className="text-xs font-bold text-foreground block">
                      {selectedRequest.metadata?.pharmacy_locality || selectedRequest.metadata?.pharmacy_address || '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Salary Receipt / Attachment */}
              <div className="space-y-2">
                <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest block">
                  Recibo de Sueldo Adjunto (.webp)
                </span>
                {selectedRequest.attachment_url ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border border-border/85 rounded-xl p-3 bg-muted/20">
                      <div className="flex items-center gap-2">
                        <FileText className="w-5 h-5 text-emerald-600" />
                        <span className="text-xs font-semibold truncate max-w-[180px]">Recibo_Sueldo.webp</span>
                      </div>
                      <a
                        href={selectedRequest.attachment_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-card border border-border text-[10px] font-bold hover:bg-primary hover:text-white transition-all shadow-sm"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir en pestaña</span>
                      </a>
                    </div>
                    <div className="rounded-xl border border-border overflow-hidden bg-slate-50">
                      <img
                        src={selectedRequest.attachment_url}
                        alt="Recibo de sueldo adjunto"
                        className="w-full max-h-64 object-contain mx-auto"
                      />
                    </div>
                  </div>
                ) : (
                  <span className="text-xs text-red-500 block">No se adjuntó ningún recibo de sueldo.</span>
                )}
              </div>
            </div>

            {/* Actions Footer */}
            <div className="p-6 border-t border-border bg-muted/30 flex flex-wrap items-center justify-between gap-2">
              {selectedRequest.status === 'pending' ? (
                <div className="flex flex-wrap items-center justify-end gap-2 w-full">
                  <button
                    onClick={() => handleUpdateStatus(selectedRequest.id, 'rejected')}
                    disabled={actionLoading === selectedRequest.id}
                    className="px-4 py-2.5 rounded-xl border border-border text-red-600 bg-card hover:bg-red-500/5 hover:border-red-500/20 text-xs font-extrabold uppercase tracking-wide transition-all shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    Rechazar
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(selectedRequest.id, 'approved')}
                    disabled={actionLoading === selectedRequest.id}
                    className="px-4 py-2.5 rounded-xl bg-emerald-500 text-white hover:bg-emerald-600 text-xs font-extrabold uppercase tracking-wide transition-all shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    Aprobar
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(selectedRequest.id, 'delivered')}
                    disabled={actionLoading === selectedRequest.id}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 text-xs font-extrabold uppercase tracking-wide transition-all shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    <PackageCheck className="w-4 h-4" />
                    <span>Marcar Entregado</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span className="text-muted-foreground">Estado:</span>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        selectedRequest.status === 'delivered'
                          ? 'bg-indigo-500/10 text-indigo-700'
                          : selectedRequest.status === 'approved'
                          ? 'bg-emerald-500/10 text-emerald-600'
                          : 'bg-red-500/10 text-red-600'
                      }`}
                    >
                      {selectedRequest.status === 'delivered'
                        ? 'Entregada'
                        : selectedRequest.status === 'approved'
                        ? 'Aprobada'
                        : 'Rechazada'}
                    </span>
                    <button
                      onClick={() => handleUpdateStatus(selectedRequest.id, 'pending')}
                      disabled={actionLoading === selectedRequest.id}
                      className="ml-2 text-[10px] text-primary hover:underline bg-transparent border-0 cursor-pointer"
                    >
                      Reabrir auditoría
                    </button>
                  </div>
                  {selectedRequest.status === 'approved' && (
                    <button
                      onClick={() => handleUpdateStatus(selectedRequest.id, 'delivered')}
                      disabled={actionLoading === selectedRequest.id}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 text-xs font-extrabold uppercase tracking-wide transition-all shadow-md disabled:opacity-50 cursor-pointer"
                    >
                      <PackageCheck className="w-4 h-4" />
                      <span>Marcar Entregado</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
