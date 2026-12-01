import React, { useState } from 'react';
import { CalendarCheck, Search } from 'lucide-react';
import { formatMoney } from '../shared/pricing.ts';
import type { Booking } from '../shared/types.ts';

interface GuestBookingsViewProps {
  myBookings: Booking[];
  onBookingFound: (booking: Booking) => void;
}

const STATUS_LABEL: Record<Booking['status'], { text: string; tone: string }> = {
  deposit_paid: { text: 'Seña confirmada · Saldo pendiente al ingresar', tone: 'text-[#0C4A6E]' },
  checked_in: { text: 'Check-in realizado · Estadía activa', tone: 'text-[#15803D]' },
  cancelled: { text: 'Reserva cancelada · Fechas liberadas', tone: 'text-[#B91C1C]' },
};

export const GuestBookingsView: React.FC<GuestBookingsViewProps> = ({
  myBookings,
  onBookingFound,
}) => {
  const [code, setCode] = useState('');
  const [contact, setContact] = useState('');
  const [searching, setSearching] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setSearching(true);
    try {
      const res = await fetch('/api/bookings/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, contact }),
      });
      const data = (await res.json()) as { booking?: Booking; error?: string };
      if (!res.ok || !data.booking) {
        setLookupError(data.error || 'No se encontró ninguna reserva con esos datos.');
        return;
      }
      onBookingFound(data.booking);
      setCode('');
      setContact('');
    } catch {
      setLookupError('Error al consultar el servidor.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <section className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
          Mis reservas y comprobantes
        </h1>
        <p className="mt-2 text-sm text-[#334155]">
          Consultá el estado actualizado en tiempo real de tus señas online y el saldo pendiente al
          ingresar.
        </p>
      </div>

      {/* Lookup Card */}
      <form
        onSubmit={(e) => void handleLookup(e)}
        className="rounded-2xl bg-white border border-[#E5DDD0] p-5 space-y-4"
      >
        <h2 className="text-base font-semibold text-[#0F172A]">Buscar una reserva existente</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Código (ej. SC-4812)"
            className="min-h-[44px] rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3.5 text-sm font-mono text-[#0F172A] placeholder:text-[#94A3B8]"
          />
          <input
            type="text"
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Email o teléfono del titular"
            className="min-h-[44px] rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8]"
          />
          <button
            type="submit"
            disabled={searching}
            className="min-h-[44px] rounded-xl bg-[#0C4A6E] text-white text-sm font-semibold hover:bg-[#075985] transition-colors inline-flex items-center justify-center gap-2"
          >
            <Search className="w-4 h-4" />
            <span>{searching ? 'Buscando...' : 'Consultar reserva'}</span>
          </button>
        </div>
        {lookupError && (
          <p className="text-xs font-medium text-[#B91C1C]" role="alert">
            {lookupError}
          </p>
        )}
      </form>

      {/* Bookings List */}
      {myBookings.length === 0 ? (
        <div className="rounded-2xl bg-[#F3EFE6]/70 border border-[#E5DDD0] p-8 text-center">
          <CalendarCheck className="w-8 h-8 text-[#0C4A6E] mx-auto mb-3 opacity-80" />
          <h3 className="font-display text-lg font-semibold text-[#0F172A]">
            Todavía no consultaste reservas en esta sesión
          </h3>
          <p className="mt-1 text-sm text-[#334155]">
            Podés reservar cualquier unidad desde el catálogo o ingresar arriba tu código{' '}
            <span className="font-mono">SC-XXXX</span> (por ejemplo{' '}
            <span className="font-mono">SC-4812</span> con{' '}
            <span className="font-mono">luciana.fernandez@ejemplo.com</span>).
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {myBookings.map((booking) => {
            const statusInfo = STATUS_LABEL[booking.status];
            return (
              <article
                key={booking.id}
                className="rounded-2xl bg-white border border-[#E5DDD0] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className={`text-xs font-semibold ${statusInfo.tone}`}>{statusInfo.text}</p>
                    <h3 className="font-display text-xl font-semibold text-[#0F172A] mt-0.5">
                      {booking.propertyTitle}
                    </h3>
                    <p className="text-xs text-[#64748B] mt-1">
                      Código <span className="font-mono font-semibold text-[#0F172A]">{booking.code}</span> ·{' '}
                      {booking.rentalMode === 'turistico' ? 'Alquiler Turístico' : 'Alquiler Fijo'} ·{' '}
                      {booking.guests} huéspedes
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-xs text-[#64748B]">Ingreso → Egreso</div>
                    <div className="text-sm font-semibold text-[#0F172A]">
                      {booking.checkIn} → {booking.checkOut}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5DDD0] grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                  <div>
                    <div className="text-xs text-[#64748B]">Total de la estadía</div>
                    <div className="font-mono tabular-nums font-semibold text-[#0F172A]">
                      {formatMoney(booking.totalAmount, booking.currency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#64748B]">
                      Seña online ({booking.depositPercent}%)
                    </div>
                    <div className="font-mono tabular-nums font-semibold text-[#15803D]">
                      {formatMoney(booking.depositAmount, booking.currency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#64748B]">Saldo al ingresar</div>
                    <div className="font-mono tabular-nums font-semibold text-[#0C4A6E]">
                      {formatMoney(booking.balanceAtCheckIn, booking.currency)}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
