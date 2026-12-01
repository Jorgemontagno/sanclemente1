import type { Currency, Property, RentalMode } from './types.ts';

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatISODate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(dateStr: string, days: number): string {
  const dt = parseISODate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatISODate(dt);
}

export function addMonthsISO(dateStr: string, months: number): string {
  const dt = parseISODate(dateStr);
  dt.setUTCMonth(dt.getUTCMonth() + months);
  return formatISODate(dt);
}

export function diffDaysISO(startStr: string, endStr: string): number {
  const start = parseISODate(startStr).getTime();
  const end = parseISODate(endStr).getTime();
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

export function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function computeQuote(params: {
  property: Property;
  rentalMode: RentalMode;
  currency: Currency;
  unitsCount: number; // nights or months
}): {
  unitPrice: number;
  totalAmount: number;
  depositAmount: number;
  balanceAtCheckIn: number;
  depositPercent: number;
} {
  const { property, rentalMode, currency, unitsCount } = params;
  const safeUnits = Math.max(1, Math.floor(unitsCount));

  let unitPrice = 0;
  if (rentalMode === 'turistico') {
    unitPrice = currency === 'ARS' ? property.nightlyRateARS : property.nightlyRateUSD;
  } else {
    unitPrice = currency === 'ARS' ? property.monthlyRateARS : property.monthlyRateUSD;
  }

  const totalAmount = Math.round(unitPrice * safeUnits);
  const depositPercent = Math.min(80, Math.max(10, property.depositPercent));
  const depositAmount = Math.round((totalAmount * depositPercent) / 100);
  const balanceAtCheckIn = Math.max(0, totalAmount - depositAmount);

  return {
    unitPrice,
    totalAmount,
    depositAmount,
    balanceAtCheckIn,
    depositPercent,
  };
}

export function formatMoney(amount: number, currency: Currency): string {
  const formatted = new Intl.NumberFormat('es-AR', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return currency === 'ARS' ? `$ ARS ${formatted}` : `U$D ${formatted}`;
}
