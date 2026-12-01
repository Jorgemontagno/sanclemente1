export type Currency = 'ARS' | 'USD';

export type RentalMode = 'turistico' | 'fijo';

export type PropertyModality = 'turistico' | 'fijo' | 'ambos';

export type PropertyCategory = 'departamento' | 'duplex' | 'casa';

export type BookingStatus = 'deposit_paid' | 'checked_in' | 'cancelled';

export type PaymentMethod =
  | 'mercadopago'
  | 'transferencia_ars'
  | 'rapipago_pagofacil'
  | 'tarjeta_usd'
  | 'transferencia_usd';

export interface Property {
  id: string;
  slug: string;
  title: string;
  category: PropertyCategory;
  modality: PropertyModality;
  zone: string;
  addressRef: string;
  distanceToBeachMeters: number;
  maxGuests: number;
  bedrooms: number;
  bathrooms: number;
  depositPercent: number;
  nightlyRateARS: number;
  nightlyRateUSD: number;
  monthlyRateARS: number;
  monthlyRateUSD: number;
  amenities: string[];
  description: string;
  imageUrl: string;
  active: boolean;
  updatedAt: string;
}

export interface OccupiedRange {
  id: string;
  propertyId: string;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD (exclusive checkout date)
  kind: 'booking' | 'block';
  reason?: string;
}

export interface AvailabilityBlock {
  id: string;
  propertyId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (exclusive)
  reason: string;
  createdAt: string;
}

export interface Booking {
  id: string;
  code: string;
  propertyId: string;
  propertyTitle: string;
  rentalMode: RentalMode;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
  unitsCount: number; // nights for turistico, months for fijo
  guests: number;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  guestNotes: string;
  currency: Currency;
  exchangeRateSnapshot: number;
  totalAmount: number;
  depositPercent: number;
  depositAmount: number;
  balanceAtCheckIn: number;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PublicSyncPayload {
  properties: Property[];
  occupiedRanges: OccupiedRange[];
  exchangeRate: number;
  updatedAt: string;
}

export interface AdminDashboardPayload extends PublicSyncPayload {
  bookings: Booking[];
  blocks: AvailabilityBlock[];
}
