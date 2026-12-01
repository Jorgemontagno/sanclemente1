import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, CreditCard, MapPin, ShieldCheck, X } from 'lucide-react';
import {
  addDaysISO,
  addMonthsISO,
  computeQuote,
  diffDaysISO,
  formatMoney,
} from '../shared/pricing.ts';
import type {
  Booking,
  Currency,
  OccupiedRange,
  PaymentMethod,
  Property,
  RentalMode,
} from '../shared/types.ts';
import { AvailabilityCalendar } from './AvailabilityCalendar.tsx';
import { PropertyImage } from './PropertyImage.tsx';

interface PropertyDetailModalProps {
  property: Property | null;
  currency: Currency;
  exchangeRate: number;
  occupiedRanges: OccupiedRange[];
  initialMode: RentalMode;
  initialCheckIn: string;
  initialCheckOut: string;
  initialGuests: number;
  onCurrencyChange: (currency: Currency) => void;
  onClose: () => void;
  onBookingCreated: (booking: Booking) => void;
}

const PAYMENT_OPTIONS_ARS: Array<{ id: PaymentMethod; label: string; detail: string }> = [
  {
    id: 'mercadopago',
    label: 'Mercado Pago',
    detail: 'Dinero en cuenta, débito o QR inmediato',
  },
  {
    id: 'transferencia_ars',
    label: 'Transferencia Bancaria CBU / Alias',
    detail: 'Acreditación directa sin recargo financiero',
  },
  {
    id: 'rapipago_pagofacil',
    label: 'RapiPago / PagoFácil',
    detail: 'Cupón presencial válido por 24 horas',
  },
];

const PAYMENT_OPTIONS_USD: Array<{ id: PaymentMethod; label: string; detail: string }> = [
  {
    id: 'tarjeta_usd',
    label: 'Tarjeta Internacional USD',
    detail: 'Visa / Mastercard débito o crédito en dólares',
  },
  {
    id: 'transferencia_usd',
    label: 'Transferencia / Caja de Ahorro USD',
    detail: 'CBU en dólares o transferencia directa',
  },
];

export const PropertyDetailModal: React.FC<PropertyDetailModalProps> = ({
  property,
  currency,
  exchangeRate,
  occupiedRanges,
  initialMode,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  onCurrencyChange,
  onClose,
  onBookingCreated,
}) => {
  const defaultMode: RentalMode = useMemo(() => {
    if (!property) return 'turistico';
    if (property.modality === 'ambos') return initialMode;
    return property.modality;
  }, [property, initialMode]);

  const [rentalMode, setRentalMode] = useState<RentalMode>(defaultMode);
  const [fixedMonths, setFixedMonths] = useState<number>(3);
  const [checkIn, setCheckIn] = useState<string>(initialCheckIn);
  const [checkOut, setCheckOut] = useState<string>(initialCheckOut);
  const [guests, setGuests] = useState<number>(initialGuests);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestNotes, setGuestNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    currency === 'ARS' ? 'mercadopago' : 'tarjeta_usd',
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!property) return;
    setRentalMode(property.modality === 'ambos' ? initialMode : property.modality);
    setGuests(Math.min(initialGuests, property.maxGuests));
    setConfirmedBooking(null);
    setSubmitError(null);
  }, [property, initialMode, initialGuests]);

  useEffect(() => {
    if (currency === 'ARS') {
      setPaymentMethod('mercadopago');
    } else {
      setPaymentMethod('tarjeta_usd');
    }
  }, [currency]);

  useEffect(() => {
    if (!checkIn) return;
    if (rentalMode === 'fijo') {
      setCheckOut(addMonthsISO(checkIn, fixedMonths));
    } else if (!checkOut || checkOut <= checkIn) {
      setCheckOut(addDaysISO(checkIn, 4));
    }
  }, [rentalMode, fixedMonths, checkIn, checkOut]);

  if (!property) return null;

  const unitsCount =
    rentalMode === 'turistico'
      ? checkIn && checkOut && checkOut > checkIn
        ? diffDaysISO(checkIn, checkOut)
        : 0
      : fixedMonths;

  const quote = computeQuote({
    property,
    rentalMode,
    currency,
    unitsCount: Math.max(1, unitsCount),
  });

  const paymentOptions = currency === 'ARS' ? PAYMENT_OPTIONS_ARS : PAYMENT_OPTIONS_USD;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!checkIn || (rentalMode === 'turistico' && (!checkOut || checkOut <= checkIn))) {
      setSubmitError('Seleccioná un rango de fechas disponible en el calendario.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: property.id,
          rentalMode,
          checkIn,
          checkOut: rentalMode === 'turistico' ? checkOut : undefined,
          months: rentalMode === 'fijo' ? fixedMonths : undefined,
          guests,
          guestName,
          guestEmail,
          guestPhone,
          guestNotes,
          currency,
          paymentMethod,
        }),
      });
      const data = (await res.json()) as { booking?: Booking; error?: string };
      if (!res.ok || !data.booking) {
        setSubmitError(data.error || 'No se pudo procesar la reserva.');
        return;
      }
      setConfirmedBooking(data.booking);
      onBookingCreated(data.booking);
    } catch {
      setSubmitError('Error de red al confirmar la seña. Intentá nuevamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/55 backdrop-blur-sm md:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Reserva para ${property.title}`}
    >
      <div className="w-full max-w-5xl max-h-[94dvh] overflow-y-auto rounded-t-3xl md:rounded-2xl bg-[#FAF8F4] border border-[#E5DDD0] shadow-2xl">
        {/* Sticky modal bar */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-4 px-5 py-4 bg-[#FAF8F4]/95 backdrop-blur-md border-b border-[#E5DDD0]">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#0C4A6E] truncate">
              {property.zone} · A {property.distanceToBeachMeters} m del mar
            </p>
            <h2 className="font-display text-lg md:text-xl font-semibold text-[#0F172A] truncate">
              {property.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle de propiedad"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E5DDD0] bg-white text-[#0F172A] hover:bg-[#F3EFE6] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 md:p-7 grid grid-cols-1 lg:grid-cols-12 gap-7">
          {/* Left Column: Visuals & Details */}
          <div className="lg:col-span-5 space-y-5">
            <div className="overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white aspect-[4/3]">
              <PropertyImage
                src={property.imageUrl}
                alt={property.title}
                title={property.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-sm font-medium text-[#0C4A6E]">
                <MapPin className="w-4 h-4 shrink-0" />
                <span>{property.addressRef}</span>
              </div>
              <p className="text-sm leading-relaxed text-[#334155]">{property.description}</p>
            </div>

            <div className="pt-4 border-t border-[#E5DDD0]">
              <h3 className="text-sm font-semibold text-[#0F172A] mb-3">
                Comodidades y equipamiento
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-[#334155]">
                {property.amenities.map((item) => (
                  <li
                    key={item}
                    className="py-1.5 border-b border-[#E5DDD0]/70 flex items-center justify-between gap-2"
                  >
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2 text-xs text-[#64748B] flex flex-wrap gap-x-3 gap-y-1">
              <span>Capacidad máxima: {property.maxGuests} personas</span>
              <span>·</span>
              <span>{property.bedrooms} dormitorios</span>
              <span>·</span>
              <span>{property.bathrooms} baños</span>
            </div>
          </div>

          {/* Right Column: Live Availability & Deposit Checkout */}
          <div className="lg:col-span-7">
            {confirmedBooking ? (
              <div className="rounded-2xl bg-white border border-[#E5DDD0] p-6 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="text-xs font-semibold text-[#15803D]">
                      Reserva confirmada · Seña acreditada
                    </span>
                    <h3 className="font-display text-2xl font-semibold text-[#0F172A] mt-1">
                      Comprobante {confirmedBooking.code}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyCode(confirmedBooking.code)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E5DDD0] text-xs font-medium text-[#0F172A] hover:bg-[#F3EFE6] whitespace-nowrap shrink-0"
                  >
                    {copiedCode ? <Check className="w-4 h-4 text-[#15803D]" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedCode ? 'Copiado' : 'Copiar código'}</span>
                  </button>
                </div>

                <p className="text-sm text-[#334155]">
                  Tus fechas quedaron bloqueadas en tiempo real para{' '}
                  <strong>{confirmedBooking.guestName}</strong>. Guardá este código para consultar
                  el estado en la sección <strong>Mis Reservas</strong>.
                </p>

                <div className="rounded-xl bg-[#FAF8F4] border border-[#E5DDD0] p-4 space-y-2.5 text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="text-[#64748B]">Modalidad</span>
                    <span className="font-medium text-[#0F172A]">
                      {confirmedBooking.rentalMode === 'turistico' ? 'Estadía Turística' : 'Alquiler Fijo'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-[#64748B]">Ingreso / Egreso</span>
                    <span className="font-mono tabular-nums text-[#0F172A]">
                      {confirmedBooking.checkIn} → {confirmedBooking.checkOut}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-[#64748B]">Referencia de pago</span>
                    <span className="font-mono tabular-nums text-[#0F172A]">
                      {confirmedBooking.paymentReference}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#E5DDD0] flex justify-between gap-4">
                    <span className="text-[#334155]">Total acordado</span>
                    <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                      {formatMoney(confirmedBooking.totalAmount, confirmedBooking.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 text-[#15803D] font-semibold">
                    <span>Seña abonada online ({confirmedBooking.depositPercent}%)</span>
                    <span className="font-mono tabular-nums">
                      {formatMoney(confirmedBooking.depositAmount, confirmedBooking.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 text-[#0C4A6E] font-semibold">
                    <span>Saldo a abonar al ingresar</span>
                    <span className="font-mono tabular-nums">
                      {formatMoney(confirmedBooking.balanceAtCheckIn, confirmedBooking.currency)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[48px] rounded-xl bg-[#0C4A6E] text-white text-sm font-semibold hover:bg-[#075985] transition-colors"
                >
                  Volver al catálogo
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
                {/* Mode & Currency Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {property.modality === 'ambos' ? (
                    <div className="inline-flex p-1 rounded-xl bg-[#F3EFE6] border border-[#E5DDD0]">
                      <button
                        type="button"
                        onClick={() => setRentalMode('turistico')}
                        className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                          rentalMode === 'turistico'
                            ? 'bg-white text-[#0C4A6E] shadow-sm'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        Turístico (por noche)
                      </button>
                      <button
                        type="button"
                        onClick={() => setRentalMode('fijo')}
                        className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                          rentalMode === 'fijo'
                            ? 'bg-white text-[#0C4A6E] shadow-sm'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        Alquiler Fijo (mensual)
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-[#0C4A6E]">
                      Modalidad: {property.modality === 'turistico' ? 'Turístico por noche' : 'Alquiler fijo mensual'}
                    </span>
                  )}

                  <div className="inline-flex p-1 rounded-xl bg-[#F3EFE6] border border-[#E5DDD0]">
                    <button
                      type="button"
                      onClick={() => onCurrencyChange('ARS')}
                      className={`min-h-[40px] px-3 rounded-lg text-xs font-mono font-semibold whitespace-nowrap transition-colors ${
                        currency === 'ARS'
                          ? 'bg-[#0C4A6E] text-white'
                          : 'text-[#334155] hover:text-[#0F172A]'
                      }`}
                    >
                      $ ARS
                    </button>
                    <button
                      type="button"
                      onClick={() => onCurrencyChange('USD')}
                      className={`min-h-[40px] px-3 rounded-lg text-xs font-mono font-semibold whitespace-nowrap transition-colors ${
                        currency === 'USD'
                          ? 'bg-[#0C4A6E] text-white'
                          : 'text-[#334155] hover:text-[#0F172A]'
                      }`}
                    >
                      U$D
                    </button>
                  </div>
                </div>

                {/* Fixed duration selector if Fijo */}
                {rentalMode === 'fijo' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-[#E5DDD0] px-4 py-3">
                    <span className="text-sm font-medium text-[#0F172A]">
                      Duración del contrato fijo
                    </span>
                    <div className="flex items-center gap-2">
                      {[1, 3, 6, 12].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setFixedMonths(m)}
                          className={`min-h-[40px] px-3 rounded-lg text-xs font-mono font-semibold border transition-colors ${
                            fixedMonths === m
                              ? 'bg-[#0C4A6E] text-white border-[#0C4A6E]'
                              : 'bg-[#FAF8F4] text-[#334155] border-[#E5DDD0] hover:bg-[#F3EFE6]'
                          }`}
                        >
                          {m} {m === 1 ? 'mes' : 'meses'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Real-time Availability Calendar */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <label className="text-sm font-semibold text-[#0F172A]">
                      {rentalMode === 'turistico'
                        ? 'Seleccioná ingreso y egreso en vivo'
                        : 'Seleccioná fecha de ingreso'}
                    </label>
                    <span className="text-xs font-mono tabular-nums text-[#64748B]">
                      {checkIn ? `${checkIn}${checkOut ? ` → ${checkOut}` : ' → elegí egreso'}` : 'Sin fechas'}
                    </span>
                  </div>
                  <AvailabilityCalendar
                    propertyId={property.id}
                    occupiedRanges={occupiedRanges}
                    rentalMode={rentalMode}
                    checkIn={checkIn}
                    checkOut={checkOut}
                    fixedMonths={fixedMonths}
                    onSelectRange={(newIn, newOut) => {
                      setCheckIn(newIn);
                      setCheckOut(newOut);
                    }}
                  />
                </div>

                {/* Guest Details */}
                <div className="rounded-2xl bg-white border border-[#E5DDD0] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="text-sm font-semibold text-[#0F172A]">Datos del titular</h3>
                    <div className="flex items-center gap-2">
                      <label htmlFor="modal-guests" className="text-xs text-[#64748B]">
                        Huéspedes
                      </label>
                      <select
                        id="modal-guests"
                        value={guests}
                        onChange={(e) => setGuests(Number(e.target.value))}
                        className="min-h-[40px] rounded-lg border border-[#E5DDD0] bg-[#FAF8F4] px-2.5 text-sm font-mono tabular-nums text-[#0F172A]"
                      >
                        {Array.from({ length: property.maxGuests }, (_, i) => i + 1).map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Nombre y apellido completo"
                      className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-2 focus:outline-[#0C4A6E]"
                    />
                    <input
                      type="email"
                      required
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      placeholder="Email para el comprobante"
                      className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-2 focus:outline-[#0C4A6E]"
                    />
                    <input
                      type="tel"
                      required
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="WhatsApp / Teléfono (+54 9 ...)"
                      className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-2 focus:outline-[#0C4A6E]"
                    />
                    <input
                      type="text"
                      value={guestNotes}
                      onChange={(e) => setGuestNotes(e.target.value)}
                      placeholder="Horario estimado de llegada (opcional)"
                      className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-2 focus:outline-[#0C4A6E]"
                    />
                  </div>
                </div>

                {/* Payment Gateway for Online Deposit */}
                <div className="rounded-2xl bg-white border border-[#E5DDD0] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-[#0C4A6E]" />
                      <h3 className="text-sm font-semibold text-[#0F172A]">
                        Pasarela de seña online ({currency === 'ARS' ? '$ ARS' : 'U$D'})
                      </h3>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#64748B]">
                      Ref: 1 U$D = $ ARS {exchangeRate}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {paymentOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPaymentMethod(opt.id)}
                        className={`min-h-[48px] w-full text-left rounded-xl border px-3.5 py-2.5 transition-colors flex items-center justify-between gap-3 ${
                          paymentMethod === opt.id
                            ? 'border-[#0C4A6E] bg-[#E0F2FE]/45'
                            : 'border-[#E5DDD0] bg-[#FAF8F4] hover:bg-[#F3EFE6]'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#0F172A]">{opt.label}</div>
                          <div className="text-xs text-[#64748B]">{opt.detail}</div>
                        </div>
                        <span
                          className={`w-4 h-4 rounded-full border-2 shrink-0 ${
                            paymentMethod === opt.id
                              ? 'border-[#0C4A6E] bg-[#0C4A6E]'
                              : 'border-[#94A3B8]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>

                  {/* Authoritative Quote Breakdown */}
                  <div className="pt-3 border-t border-[#E5DDD0] space-y-2 text-sm">
                    <div className="flex justify-between gap-4 text-[#334155]">
                      <span>
                        {formatMoney(quote.unitPrice, currency)} × {Math.max(1, unitsCount)}{' '}
                        {rentalMode === 'turistico'
                          ? unitsCount === 1
                            ? 'noche'
                            : 'noches'
                          : unitsCount === 1
                            ? 'mes'
                            : 'meses'}
                      </span>
                      <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                        {formatMoney(quote.totalAmount, currency)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 font-semibold text-[#0C4A6E]">
                      <span>Seña online a abonar hoy ({quote.depositPercent}%)</span>
                      <span className="font-mono tabular-nums">
                        {formatMoney(quote.depositAmount, currency)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 text-[#334155]">
                      <span>Saldo restante al ingresar (check-in)</span>
                      <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                        {formatMoney(quote.balanceAtCheckIn, currency)}
                      </span>
                    </div>
                  </div>
                </div>

                {submitError && (
                  <p className="text-sm font-medium text-[#B91C1C]" role="alert">
                    {submitError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || unitsCount < 1}
                  className="w-full min-h-[50px] rounded-xl bg-[#0C4A6E] text-white text-sm font-semibold hover:bg-[#075985] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'Confirmando seña en servidor...'
                      : `Confirmar reserva y señar ${formatMoney(quote.depositAmount, currency)}`}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
