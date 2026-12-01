import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addMonthsISO, formatISODate, parseISODate, rangesOverlap } from '../shared/pricing.ts';
import type { OccupiedRange, RentalMode } from '../shared/types.ts';

interface AvailabilityCalendarProps {
  propertyId: string;
  occupiedRanges: OccupiedRange[];
  rentalMode: RentalMode;
  checkIn: string;
  checkOut: string;
  fixedMonths: number;
  onSelectRange: (checkIn: string, checkOut: string) => void;
}

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const WEEKDAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const AvailabilityCalendar: React.FC<AvailabilityCalendarProps> = ({
  propertyId,
  occupiedRanges,
  rentalMode,
  checkIn,
  checkOut,
  fixedMonths,
  onSelectRange,
}) => {
  const today = useMemo(() => getTodayISO(), []);
  const initialDate = useMemo(() => parseISODate(checkIn || today), [checkIn, today]);
  const [viewYear, setViewYear] = useState(initialDate.getUTCFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getUTCMonth());
  const [rangeError, setRangeError] = useState<string | null>(null);

  const propertyOccupied = useMemo(
    () => occupiedRanges.filter((r) => r.propertyId === propertyId),
    [occupiedRanges, propertyId],
  );

  const isNightOccupied = (iso: string): boolean => {
    // A day is occupied as a stay night if iso >= r.checkIn && iso < r.checkOut
    return propertyOccupied.some((r) => iso >= r.checkIn && iso < r.checkOut);
  };

  const hasConflictInRange = (startIso: string, endIso: string): boolean => {
    return propertyOccupied.some((r) =>
      rangesOverlap(startIso, endIso, r.checkIn, r.checkOut),
    );
  };

  const daysGrid = useMemo(() => {
    const firstOfMonth = new Date(Date.UTC(viewYear, viewMonth, 1));
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    // Convert Sunday=0..Saturday=6 to Monday=0..Sunday=6
    const startWeekday = (firstOfMonth.getUTCDay() + 6) % 7;

    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ iso: null, day: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = formatISODate(new Date(Date.UTC(viewYear, viewMonth, d)));
      cells.push({ iso, day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handleDayClick = (iso: string) => {
    if (iso < today) return;
    setRangeError(null);

    if (rentalMode === 'fijo') {
      const computedOut = addMonthsISO(iso, fixedMonths);
      if (hasConflictInRange(iso, computedOut)) {
        setRangeError('El período mensual elegido se superpone con fechas ya reservadas.');
        return;
      }
      onSelectRange(iso, computedOut);
      return;
    }

    // Turístico mode: select Check-in first, then Check-out
    if (!checkIn || (checkIn && checkOut)) {
      if (isNightOccupied(iso)) {
        setRangeError('Esa fecha de ingreso ya está ocupada.');
        return;
      }
      onSelectRange(iso, '');
      return;
    }

    if (iso <= checkIn) {
      if (isNightOccupied(iso)) {
        setRangeError('Esa fecha de ingreso ya está ocupada.');
        return;
      }
      onSelectRange(iso, '');
      return;
    }

    if (hasConflictInRange(checkIn, iso)) {
      setRangeError('Hay fechas ocupadas en el medio del rango seleccionado.');
      return;
    }
    onSelectRange(checkIn, iso);
  };

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="rounded-2xl bg-white border border-[#E5DDD0] p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <button
          type="button"
          onClick={goPrevMonth}
          aria-label="Mes anterior"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E5DDD0] text-[#0F172A] hover:bg-[#F3EFE6] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="text-sm font-semibold text-[#0F172A]">
          {MONTH_NAMES[viewMonth]} {viewYear}
        </div>
        <button
          type="button"
          onClick={goNextMonth}
          aria-label="Mes siguiente"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E5DDD0] text-[#0F172A] hover:bg-[#F3EFE6] transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-[#64748B] mb-1">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-1">
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {daysGrid.map((cell, idx) => {
          if (!cell.iso || cell.day === null) {
            return <div key={`empty-${idx}`} className="h-11" />;
          }
          const iso = cell.iso;
          const isPast = iso < today;
          const occupied = isNightOccupied(iso);
          const isStart = iso === checkIn;
          const isEnd = iso === checkOut;
          const isInRange = Boolean(checkIn && checkOut && iso > checkIn && iso < checkOut);

          // Allow clicking an occupied date ONLY as check-out date if checkIn < iso and no conflict before iso
          const canSelectAsCheckout =
            rentalMode === 'turistico' &&
            Boolean(checkIn && !checkOut && iso > checkIn && !hasConflictInRange(checkIn, iso));

          const disabled = isPast || (occupied && !canSelectAsCheckout);

          let cellStyle =
            'bg-[#FAF8F4] text-[#0F172A] hover:bg-[#E0F2FE] hover:text-[#0C4A6E] border border-transparent';

          if (isPast) {
            cellStyle = 'bg-transparent text-[#94A3B8] cursor-not-allowed opacity-50';
          } else if (occupied && !canSelectAsCheckout) {
            cellStyle =
              'bg-[#FEE2E2] text-[#991B1B] line-through cursor-not-allowed border border-[#FECACA]';
          } else if (isStart || isEnd) {
            cellStyle = 'bg-[#0C4A6E] text-white font-semibold';
          } else if (isInRange) {
            cellStyle = 'bg-[#E0F2FE] text-[#0C4A6E] font-medium';
          }

          return (
            <button
              key={iso}
              type="button"
              disabled={disabled}
              onClick={() => handleDayClick(iso)}
              aria-label={`Fecha ${iso}${occupied ? ' ocupada' : ' disponible'}`}
              className={`min-h-[44px] w-full rounded-lg text-xs font-mono tabular-nums flex items-center justify-center transition-colors ${cellStyle}`}
            >
              {cell.day}
            </button>
          );
        })}
      </div>

      <div className="mt-3 pt-3 border-t border-[#E5DDD0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#334155]">
        <span>Disponible · Fondo arena</span>
        <span>Seleccionado · Azul mar</span>
        <span className="text-[#991B1B]">Ocupado / Bloqueado · Tachado</span>
      </div>

      {rangeError && (
        <p className="mt-2 text-xs font-medium text-[#B91C1C]" role="alert">
          {rangeError}
        </p>
      )}
    </div>
  );
};
