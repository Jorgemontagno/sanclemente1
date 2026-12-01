import React, { useEffect, useState } from 'react';
import {
  CalendarX2,
  CheckCircle2,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { formatMoney } from '../shared/pricing.ts';
import type {
  AvailabilityBlock,
  Booking,
  BookingStatus,
  Property,
  PropertyCategory,
  PropertyModality,
} from '../shared/types.ts';
import type { SocketConnectionState } from '../hooks/useRealtimeStore.ts';

interface AdminPanelViewProps {
  adminToken: string | null;
  properties: Property[];
  bookings: Booking[];
  blocks: AvailabilityBlock[];
  exchangeRate: number;
  socketState: SocketConnectionState;
  onAuthenticated: (token: string) => Promise<void>;
  onLogout: () => void;
}

type AdminTab = 'reservas' | 'propiedades' | 'bloqueos';

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  adminToken,
  properties,
  bookings,
  blocks,
  exchangeRate,
  socketState,
  onAuthenticated,
  onLogout,
}) => {
  const [authStatus, setAuthStatus] = useState<'loading' | 'unclaimed' | 'configured'>('loading');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('reservas');
  const [rateInput, setRateInput] = useState(String(exchangeRate));
  const [feedback, setFeedback] = useState<string | null>(null);

  // Block form state
  const [blockPropId, setBlockPropId] = useState(properties[0]?.id || '');
  const [blockStart, setBlockStart] = useState('');
  const [blockEnd, setBlockEnd] = useState('');
  const [blockReason, setBlockReason] = useState('');

  // Property editor state
  const [editingPropId, setEditingPropId] = useState<string | null>(null);
  const [showPropForm, setShowPropForm] = useState(false);
  const [propTitle, setPropTitle] = useState('');
  const [propCategory, setPropCategory] = useState<PropertyCategory>('departamento');
  const [propModality, setPropModality] = useState<PropertyModality>('ambos');
  const [propZone, setPropZone] = useState('Zona Costanera y Centro');
  const [propAddress, setPropAddress] = useState('Calle 19 entre Costanera y 1');
  const [propBeachMeters, setPropBeachMeters] = useState('100');
  const [propGuests, setPropGuests] = useState('4');
  const [propBedrooms, setPropBedrooms] = useState('2');
  const [propDepositPct, setPropDepositPct] = useState('30');
  const [propNightARS, setPropNightARS] = useState('90000');
  const [propNightUSD, setPropNightUSD] = useState('75');
  const [propMonthARS, setPropMonthARS] = useState('650000');
  const [propMonthUSD, setPropMonthUSD] = useState('540');
  const [propActive, setPropActive] = useState(true);

  useEffect(() => {
    setRateInput(String(exchangeRate));
  }, [exchangeRate]);

  useEffect(() => {
    if (!blockPropId && properties.length > 0) {
      setBlockPropId(properties[0].id);
    }
  }, [properties, blockPropId]);

  useEffect(() => {
    if (adminToken) return;
    let mounted = true;
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((data: { configured: boolean }) => {
        if (!mounted) return;
        setAuthStatus(data.configured ? 'configured' : 'unclaimed');
      })
      .catch(() => {
        if (mounted) setAuthStatus('configured');
      });
    return () => {
      mounted = false;
    };
  }, [adminToken]);

  const showNotice = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passcode.trim().length < 6) {
      setAuthError('La clave debe tener al menos 6 caracteres.');
      return;
    }
    if (passcode !== confirmPasscode) {
      setAuthError('Las claves ingresadas no coinciden.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'No se pudo configurar la clave.');
        return;
      }
      await onAuthenticated(data.token);
      setPasscode('');
      setConfirmPasscode('');
    } catch {
      setAuthError('Error de conexión con el servidor.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Clave incorrecta.');
        return;
      }
      await onAuthenticated(data.token);
      setPasscode('');
    } catch {
      setAuthError('Error de conexión con el servidor.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleUpdateRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/exchange-rate', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ exchangeRate: Number(rateInput) }),
    });
    if (res.ok) {
      showNotice('Cotización actualizada y sincronizada en vivo con todos los clientes.');
    } else {
      const err = (await res.json()) as { error?: string };
      showNotice(err.error || 'No se pudo actualizar la cotización.');
    }
  };

  const handleBookingStatus = async (bookingId: string, status: BookingStatus) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/bookings/${bookingId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showNotice(
        status === 'cancelled'
          ? 'Reserva cancelada y fechas liberadas en tiempo real.'
          : 'Estado de reserva actualizado en tiempo real.',
      );
    }
  };

  const handleCreateBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/blocks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        propertyId: blockPropId,
        startDate: blockStart,
        endDate: blockEnd,
        reason: blockReason,
      }),
    });
    if (res.ok) {
      setBlockStart('');
      setBlockEnd('');
      setBlockReason('');
      showNotice('Bloqueo de calendario aplicado en vivo.');
    } else {
      const err = (await res.json()) as { error?: string };
      showNotice(err.error || 'No se pudo crear el bloqueo.');
    }
  };

  const handleDeleteBlock = async (blockId: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/blocks/${blockId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      showNotice('Fechas liberadas nuevamente en el catálogo.');
    }
  };

  const startEditProperty = (prop: Property) => {
    setEditingPropId(prop.id);
    setPropTitle(prop.title);
    setPropCategory(prop.category);
    setPropModality(prop.modality);
    setPropZone(prop.zone);
    setPropAddress(prop.addressRef);
    setPropBeachMeters(String(prop.distanceToBeachMeters));
    setPropGuests(String(prop.maxGuests));
    setPropBedrooms(String(prop.bedrooms));
    setPropDepositPct(String(prop.depositPercent));
    setPropNightARS(String(prop.nightlyRateARS));
    setPropNightUSD(String(prop.nightlyRateUSD));
    setPropMonthARS(String(prop.monthlyRateARS));
    setPropMonthUSD(String(prop.monthlyRateUSD));
    setPropActive(prop.active);
    setShowPropForm(true);
  };

  const startNewProperty = () => {
    setEditingPropId(null);
    setPropTitle('');
    setPropCategory('departamento');
    setPropModality('ambos');
    setPropZone('Zona Costanera y Centro');
    setPropAddress('Calle 19 entre Costanera y 1');
    setPropBeachMeters('100');
    setPropGuests('4');
    setPropBedrooms('2');
    setPropDepositPct('30');
    setPropNightARS('90000');
    setPropNightUSD('75');
    setPropMonthARS('650000');
    setPropMonthUSD('540');
    setPropActive(true);
    setShowPropForm(true);
  };

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/properties', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        id: editingPropId || undefined,
        title: propTitle,
        category: propCategory,
        modality: propModality,
        zone: propZone,
        addressRef: propAddress,
        distanceToBeachMeters: Number(propBeachMeters),
        maxGuests: Number(propGuests),
        bedrooms: Number(propBedrooms),
        depositPercent: Number(propDepositPct),
        nightlyRateARS: Number(propNightARS),
        nightlyRateUSD: Number(propNightUSD),
        monthlyRateARS: Number(propMonthARS),
        monthlyRateUSD: Number(propMonthUSD),
        active: propActive,
      }),
    });
    if (res.ok) {
      setShowPropForm(false);
      showNotice('Propiedad guardada y publicada en tiempo real.');
    } else {
      const err = (await res.json()) as { error?: string };
      showNotice(err.error || 'No se pudo guardar la propiedad.');
    }
  };

  if (!adminToken) {
    return (
      <section className="max-w-md mx-auto py-8">
        <div className="rounded-2xl bg-white border border-[#E5DDD0] p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#E0F2FE] text-[#0C4A6E] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#0F172A]">
                {authStatus === 'unclaimed'
                  ? 'Configurar acceso de gestión'
                  : 'Panel de gestión en tiempo real'}
              </h1>
              <p className="text-xs text-[#64748B]">
                {authStatus === 'unclaimed'
                  ? 'Primer ingreso: definí la clave de administrador en el servidor.'
                  : 'Ingresá tu clave administrativa para gestionar tarifas, reservas y bloqueos.'}
              </p>
            </div>
          </div>

          {authStatus === 'loading' ? (
            <p className="text-sm text-[#64748B]">Verificando configuración de seguridad...</p>
          ) : authStatus === 'unclaimed' ? (
            <form onSubmit={(e) => void handleClaim(e)} className="space-y-3">
              <input
                type="password"
                required
                minLength={6}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Nueva clave de administrador (mín. 6 caracteres)"
                className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3.5 text-sm text-[#0F172A]"
              />
              <input
                type="password"
                required
                minLength={6}
                value={confirmPasscode}
                onChange={(e) => setConfirmPasscode(e.target.value)}
                placeholder="Confirmar clave"
                className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3.5 text-sm text-[#0F172A]"
              />
              {authError && <p className="text-xs font-medium text-[#B91C1C]">{authError}</p>}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full min-h-[44px] rounded-xl bg-[#0C4A6E] text-white text-sm font-semibold hover:bg-[#075985]"
              >
                {authSubmitting ? 'Guardando clave...' : 'Activar panel de gestión'}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleLogin(e)} className="space-y-3">
              <input
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Clave administrativa"
                className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3.5 text-sm text-[#0F172A]"
              />
              {authError && <p className="text-xs font-medium text-[#B91C1C]">{authError}</p>}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full min-h-[44px] rounded-xl bg-[#0C4A6E] text-white text-sm font-semibold hover:bg-[#075985]"
              >
                {authSubmitting ? 'Verificando...' : 'Ingresar al panel'}
              </button>
            </form>
          )}
        </div>
      </section>
    );
  }

  const activePropsCount = properties.filter((p) => p.active).length;
  const activeBookings = bookings.filter((b) => b.status !== 'cancelled');
  const depositsARS = activeBookings
    .filter((b) => b.currency === 'ARS')
    .reduce((acc, b) => acc + b.depositAmount, 0);
  const depositsUSD = activeBookings
    .filter((b) => b.currency === 'USD')
    .reduce((acc, b) => acc + b.depositAmount, 0);

  return (
    <section className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#0C4A6E]">
            <span
              className={`inline-block w-2 h-2 rounded-full ${
                socketState === 'connected' ? 'bg-[#15803D]' : 'bg-[#D97706]'
              }`}
            />
            <span>
              {socketState === 'connected'
                ? 'WebSocket conectado · Sincronización en tiempo real'
                : 'Reconectando sincronización en vivo...'}
            </span>
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#0F172A] mt-1">
            Panel de Gestión en Tiempo Real
          </h1>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#E5DDD0] bg-white text-sm font-medium text-[#0F172A] hover:bg-[#F3EFE6] whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4" />
          <span>Cerrar sesión</span>
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-xl bg-[#E0F2FE] border border-[#BAE6FD] px-4 py-3 text-sm font-medium text-[#0C4A6E]"
        >
          {feedback}
        </div>
      )}

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-[#E5DDD0] p-4">
          <div className="text-xs text-[#64748B]">Propiedades activas</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-semibold text-[#0F172A]">
            {activePropsCount} / {properties.length}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-[#E5DDD0] p-4">
          <div className="text-xs text-[#64748B]">Reservas vigentes</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-semibold text-[#0F172A]">
            {activeBookings.length}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-[#E5DDD0] p-4">
          <div className="text-xs text-[#64748B]">Señas cobradas ($ ARS)</div>
          <div className="mt-1 text-xl sm:text-2xl font-mono tabular-nums font-semibold text-[#0C4A6E]">
            {formatMoney(depositsARS, 'ARS')}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-[#E5DDD0] p-4">
          <div className="text-xs text-[#64748B]">Señas cobradas (U$D)</div>
          <div className="mt-1 text-xl sm:text-2xl font-mono tabular-nums font-semibold text-[#15803D]">
            {formatMoney(depositsUSD, 'USD')}
          </div>
        </div>
      </div>

      {/* Live Exchange Rate & Workspace Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5DDD0]">
        <div className="inline-flex p-1 rounded-xl bg-[#F3EFE6] border border-[#E5DDD0]">
          {(
            [
              { id: 'reservas', label: `Reservas (${bookings.length})` },
              { id: 'propiedades', label: `Propiedades (${properties.length})` },
              { id: 'bloqueos', label: `Bloqueos (${blocks.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? 'bg-white text-[#0C4A6E] shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => void handleUpdateRate(e)} className="flex items-center gap-2">
          <label htmlFor="exchange-rate-input" className="text-xs font-medium text-[#334155] whitespace-nowrap">
            1 U$D = $ ARS
          </label>
          <input
            id="exchange-rate-input"
            type="number"
            min={100}
            max={100000}
            value={rateInput}
            onChange={(e) => setRateInput(e.target.value)}
            className="min-h-[44px] w-24 rounded-xl border border-[#E5DDD0] bg-white px-3 text-sm font-mono tabular-nums text-[#0F172A]"
          />
          <button
            type="submit"
            className="min-h-[44px] px-3.5 rounded-xl bg-[#0C4A6E] text-white text-xs font-semibold hover:bg-[#075985] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Actualizar tasa</span>
          </button>
        </form>
      </div>

      {/* Tab 1: Reservations */}
      {activeTab === 'reservas' && (
        <div className="rounded-2xl bg-white border border-[#E5DDD0] overflow-hidden">
          {bookings.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#64748B]">
              Aún no hay reservas registradas.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5DDD0] bg-[#FAF8F4] text-xs font-semibold text-[#64748B]">
                    <th className="py-3 px-4">Código</th>
                    <th className="py-3 px-4">Propiedad y Huésped</th>
                    <th className="py-3 px-4">Fechas</th>
                    <th className="py-3 px-4 text-right">Seña / Saldo</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DDD0]">
                  {bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-[#FAF8F4]/70">
                      <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#0F172A] whitespace-nowrap">
                        {b.code}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#0F172A]">{b.propertyTitle}</div>
                        <div className="text-xs text-[#64748B]">
                          {b.guestName} · {b.guestPhone} · {b.rentalMode === 'turistico' ? 'Turístico' : 'Fijo'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#334155] whitespace-nowrap">
                        {b.checkIn} → {b.checkOut}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-[#15803D]">
                          Seña: {formatMoney(b.depositAmount, b.currency)}
                        </div>
                        <div className="text-xs text-[#64748B]">
                          Saldo: {formatMoney(b.balanceAtCheckIn, b.currency)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                        {b.status === 'deposit_paid' && (
                          <span className="text-[#0C4A6E]">Seña confirmada</span>
                        )}
                        {b.status === 'checked_in' && (
                          <span className="text-[#15803D]">Check-in realizado</span>
                        )}
                        {b.status === 'cancelled' && (
                          <span className="text-[#B91C1C]">Cancelada</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {b.status === 'deposit_paid' && (
                            <button
                              type="button"
                              onClick={() => void handleBookingStatus(b.id, 'checked_in')}
                              className="min-h-[38px] px-2.5 rounded-lg border border-[#E5DDD0] text-xs font-medium text-[#15803D] hover:bg-[#F0FDF4] inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Check-in</span>
                            </button>
                          )}
                          {b.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => void handleBookingStatus(b.id, 'cancelled')}
                              className="min-h-[38px] px-2.5 rounded-lg border border-[#E5DDD0] text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] inline-flex items-center gap-1"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Cancelar</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Properties */}
      {activeTab === 'propiedades' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={startNewProperty}
              className="min-h-[44px] px-4 rounded-xl bg-[#0C4A6E] text-white text-sm font-semibold hover:bg-[#075985] inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva propiedad</span>
            </button>
          </div>

          {showPropForm && (
            <form
              onSubmit={(e) => void handleSaveProperty(e)}
              className="rounded-2xl bg-white border border-[#E5DDD0] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                  {editingPropId ? 'Editar unidad' : 'Alta de nueva unidad'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowPropForm(false)}
                  className="text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={propTitle}
                  onChange={(e) => setPropTitle(e.target.value)}
                  placeholder="Título de la propiedad"
                  className="min-h-[44px] rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm sm:col-span-2"
                />
                <select
                  value={propCategory}
                  onChange={(e) => setPropCategory(e.target.value as PropertyCategory)}
                  className="min-h-[44px] rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm"
                >
                  <option value="departamento">Departamento</option>
                  <option value="duplex">Dúplex</option>
                  <option value="casa">Casa</option>
                </select>
                <select
                  value={propModality}
                  onChange={(e) => setPropModality(e.target.value as PropertyModality)}
                  className="min-h-[44px] rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm"
                >
                  <option value="ambos">Turístico y Alquiler Fijo</option>
                  <option value="turistico">Solo Turístico</option>
                  <option value="fijo">Solo Alquiler Fijo</option>
                </select>
                <input
                  type="text"
                  value={propZone}
                  onChange={(e) => setPropZone(e.target.value)}
                  placeholder="Zona"
                  className="min-h-[44px] rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm"
                />
                <input
                  type="text"
                  value={propAddress}
                  onChange={(e) => setPropAddress(e.target.value)}
                  placeholder="Dirección de referencia"
                  className="min-h-[44px] rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm"
                />
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">Noche ($ ARS)</label>
                  <input
                    type="number"
                    required
                    value={propNightARS}
                    onChange={(e) => setPropNightARS(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">Noche (U$D)</label>
                  <input
                    type="number"
                    required
                    value={propNightUSD}
                    onChange={(e) => setPropNightUSD(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">Mes Fijo ($ ARS)</label>
                  <input
                    type="number"
                    required
                    value={propMonthARS}
                    onChange={(e) => setPropMonthARS(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">Mes Fijo (U$D)</label>
                  <input
                    type="number"
                    required
                    value={propMonthUSD}
                    onChange={(e) => setPropMonthUSD(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">% Seña Online</label>
                  <input
                    type="number"
                    min={10}
                    max={80}
                    value={propDepositPct}
                    onChange={(e) => setPropDepositPct(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">Huéspedes máx.</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={propGuests}
                    onChange={(e) => setPropGuests(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">Dormitorios</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={propBedrooms}
                    onChange={(e) => setPropBedrooms(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">Distancia al mar (m)</label>
                  <input
                    type="number"
                    min={0}
                    value={propBeachMeters}
                    onChange={(e) => setPropBeachMeters(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm font-mono tabular-nums"
                  />
                </div>
                <label className="flex items-center gap-2 text-sm text-[#0F172A] pt-5">
                  <input
                    type="checkbox"
                    checked={propActive}
                    onChange={(e) => setPropActive(e.target.checked)}
                    className="w-4 h-4 accent-[#0C4A6E]"
                  />
                  <span>Visible para reservas online</span>
                </label>
              </div>

              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#0C4A6E] text-white text-sm font-semibold hover:bg-[#075985]"
              >
                Guardar cambios en vivo
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {properties.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl bg-white border border-[#E5DDD0] p-4 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="text-xs text-[#64748B]">
                    {p.active ? 'Publicada' : 'Pausada'} · {p.zone} · Seña {p.depositPercent}%
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#0F172A] mt-0.5">
                    {p.title}
                  </h3>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs font-mono tabular-nums text-[#334155]">
                    <div>Noche: {formatMoney(p.nightlyRateARS, 'ARS')} / {formatMoney(p.nightlyRateUSD, 'USD')}</div>
                    <div>Mes: {formatMoney(p.monthlyRateARS, 'ARS')} / {formatMoney(p.monthlyRateUSD, 'USD')}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => startEditProperty(p)}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#E5DDD0] text-xs font-semibold text-[#0C4A6E] hover:bg-[#F3EFE6] self-start"
                >
                  Editar tarifas y datos
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Calendar Blocks */}
      {activeTab === 'bloqueos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => void handleCreateBlock(e)}
            className="lg:col-span-5 rounded-2xl bg-white border border-[#E5DDD0] p-5 space-y-3 h-fit"
          >
            <div className="flex items-center gap-2">
              <CalendarX2 className="w-4 h-4 text-[#0C4A6E]" />
              <h2 className="text-base font-semibold text-[#0F172A]">Bloquear fechas manualmente</h2>
            </div>
            <select
              value={blockPropId}
              onChange={(e) => setBlockPropId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#64748B] mb-1">Desde</label>
                <input
                  type="date"
                  required
                  value={blockStart}
                  onChange={(e) => setBlockStart(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-[#64748B] mb-1">Hasta (egreso)</label>
                <input
                  type="date"
                  required
                  value={blockEnd}
                  onChange={(e) => setBlockEnd(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm font-mono"
                />
              </div>
            </div>
            <input
              type="text"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="Motivo (ej. Reserva telefónica o mantenimiento)"
              className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#0C4A6E] text-white text-sm font-semibold hover:bg-[#075985]"
            >
              Aplicar bloqueo en tiempo real
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {blocks.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#E5DDD0] p-6 text-sm text-[#64748B]">
                No hay bloqueos manuales activos.
              </div>
            ) : (
              blocks.map((blk) => {
                const prop = properties.find((p) => p.id === blk.propertyId);
                return (
                  <div
                    key={blk.id}
                    className="rounded-2xl bg-white border border-[#E5DDD0] p-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#0F172A]">
                        {prop?.title || blk.propertyId}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-[#0C4A6E] mt-0.5">
                        {blk.startDate} → {blk.endDate}
                      </div>
                      <div className="text-xs text-[#64748B] mt-0.5">{blk.reason}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteBlock(blk.id)}
                      aria-label="Liberar bloqueo"
                      className="min-h-[44px] px-3 rounded-xl border border-[#E5DDD0] text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Liberar</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
};
