import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  addDaysISO,
  addMonthsISO,
  computeQuote,
  diffDaysISO,
  rangesOverlap,
} from '../src/shared/pricing.ts';
import type {
  AdminDashboardPayload,
  AvailabilityBlock,
  Booking,
  BookingStatus,
  Currency,
  OccupiedRange,
  PaymentMethod,
  Property,
  PublicSyncPayload,
  RentalMode,
} from '../src/shared/types.ts';

interface PersistedDatabase {
  exchangeRate: number;
  adminHash: string | null;
  properties: Property[];
  bookings: Booking[];
  blocks: AvailabilityBlock[];
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function todayISO(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createSeedDatabase(): PersistedDatabase {
  const baseDate = todayISO();
  const nowIso = new Date().toISOString();

  const properties: Property[] = [
    {
      id: 'prop-costanera-balcon',
      slug: 'depto-balcon-calle-19-costanera',
      title: 'Departamento Balcón frente al Mar · Calle 19 y Costanera',
      category: 'departamento',
      modality: 'ambos',
      zone: 'Zona Costanera y Centro',
      addressRef: 'Calle 19 entre Av. Costanera y Calle 1',
      distanceToBeachMeters: 40,
      maxGuests: 5,
      bedrooms: 2,
      bathrooms: 1,
      depositPercent: 30,
      nightlyRateARS: 98000,
      nightlyRateUSD: 82,
      monthlyRateARS: 690000,
      monthlyRateUSD: 575,
      amenities: [
        'Balcón con vista al Atlántico',
        'Wi-Fi fibra óptica',
        'TV LED + DirecTV prepago',
        'Heladera con freezer',
        'Cocina equipada completa',
        'Cámaras y alarma perimetral',
      ],
      description:
        'Unidad luminosa a 40 metros de la playa y a pasos del centro comercial de San Clemente. Ideal para vacaciones familiares o estadías mensuales frente al mar.',
      imageUrl: '/src/assets/images/prop_depto_costanera_balcon_1796090295086.jpg',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'prop-casa-parrilla',
      slug: 'casa-familiar-parrilla-calle-19',
      title: 'Casa Amplia con Parrilla y Parque · Calle 19 al 200',
      category: 'casa',
      modality: 'ambos',
      zone: 'Zona Costanera Norte',
      addressRef: 'Calle 19 entre Av. Costanera y Calle 2',
      distanceToBeachMeters: 120,
      maxGuests: 8,
      bedrooms: 3,
      bathrooms: 2,
      depositPercent: 35,
      nightlyRateARS: 148000,
      nightlyRateUSD: 124,
      monthlyRateARS: 990000,
      monthlyRateUSD: 825,
      amenities: [
        'Parrilla de material y pérgola',
        'Garaje cubierto privado',
        'Parque cercado amplio',
        'Wi-Fi de alta velocidad',
        'Lavarropas y termotanque',
        'Sistema de alarma monitoreada',
      ],
      description:
        'Casa pensada para grupos y familias numerosas con jardín verde, quincho abierto con parrilla tradicional y cochera propia a una cuadra del mar.',
      imageUrl: '/src/assets/images/prop_casa_parrilla_jardin_1796090295657.jpg',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'prop-duplex-calle-6',
      slug: 'duplex-atlantico-calle-6-y-50',
      title: 'Dúplex Atlántico · Calle 6 y 50',
      category: 'duplex',
      modality: 'ambos',
      zone: 'Barrio Residencial Sur',
      addressRef: 'Calle 6 esquina Calle 50',
      distanceToBeachMeters: 280,
      maxGuests: 6,
      bedrooms: 2,
      bathrooms: 2,
      depositPercent: 30,
      nightlyRateARS: 112000,
      nightlyRateUSD: 94,
      monthlyRateARS: 760000,
      monthlyRateUSD: 635,
      amenities: [
        'Entrada vehicular independiente',
        'Patio con parrilla privada',
        'Dos baños completos',
        'Wi-Fi y Smart TV',
        'Ventiladores de techo',
        'Rejas y cámaras exteriores',
      ],
      description:
        'Dúplex moderno de dos plantas en entorno tranquilo, muy buscado tanto para quincenas de verano como para alquiler anual estable.',
      imageUrl: '/src/assets/images/prop_duplex_cercano_mar_1796090297109.jpg',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'prop-depto-planta-baja',
      slug: 'depto-planta-baja-calle-1',
      title: 'Departamento Planta Baja · Calle 1 y 19',
      category: 'departamento',
      modality: 'turistico',
      zone: 'Centro y Playa',
      addressRef: 'Calle 1 entre 19 y 20',
      distanceToBeachMeters: 90,
      maxGuests: 4,
      bedrooms: 1,
      bathrooms: 1,
      depositPercent: 30,
      nightlyRateARS: 74000,
      nightlyRateUSD: 62,
      monthlyRateARS: 520000,
      monthlyRateUSD: 435,
      amenities: [
        'Acceso sin escaleras (Planta Baja)',
        'Cocina comedor luminosa',
        'Heladera y microondas',
        'Wi-Fi incluido',
        'DirecTV prepago',
        'Patio interno ventilado',
      ],
      description:
        'Departamento práctico y fresco en planta baja, sin escaleras, a menos de 100 metros de la bajada de playa y de la peatonal.',
      imageUrl: '/src/assets/images/prop_depto_planta_baja_1796090296673.jpg',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'prop-estudio-fijo',
      slug: 'estudio-residencial-anual-san-martin',
      title: 'Estudio Residencial Costero · Av. San Martín y 3',
      category: 'departamento',
      modality: 'ambos',
      zone: 'Avenida San Martín',
      addressRef: 'Av. San Martín al 300',
      distanceToBeachMeters: 220,
      maxGuests: 2,
      bedrooms: 1,
      bathrooms: 1,
      depositPercent: 30,
      nightlyRateARS: 66000,
      nightlyRateUSD: 55,
      monthlyRateARS: 485000,
      monthlyRateUSD: 405,
      amenities: [
        'Escritorio para trabajo remoto',
        'Wi-Fi simétrico estable',
        'Calefacción tiro balanceado',
        'Cocina completa a gas',
        'Bajas expensas incluidas',
        'Contrato flexible 3 a 12 meses',
      ],
      description:
        'Unidad diseñada para alquiler fijo anual o estadías de trabajo remoto junto al mar, equipada todo el año con calefacción y conectividad estable.',
      imageUrl: '/src/assets/images/prop_estudio_fijo_anual_1796090298029.jpg',
      active: true,
      updatedAt: nowIso,
    },
  ];

  const b1In = addDaysISO(baseDate, 4);
  const b1Out = addDaysISO(baseDate, 9);
  const b2In = addDaysISO(baseDate, 12);
  const b2Out = addDaysISO(baseDate, 17);

  const bookings: Booking[] = [
    {
      id: 'bk-seed-1',
      code: 'SC-4812',
      propertyId: 'prop-costanera-balcon',
      propertyTitle: properties[0].title,
      rentalMode: 'turistico',
      checkIn: b1In,
      checkOut: b1Out,
      unitsCount: 5,
      guests: 4,
      guestName: 'Luciana Fernández',
      guestEmail: 'luciana.fernandez@ejemplo.com',
      guestPhone: '+54 9 11 5542-8810',
      guestNotes: 'Llegamos alrededor de las 14:30 hs.',
      currency: 'ARS',
      exchangeRateSnapshot: 1200,
      totalAmount: 490000,
      depositPercent: 30,
      depositAmount: 147000,
      balanceAtCheckIn: 343000,
      paymentMethod: 'mercadopago',
      paymentReference: 'MP-9083124',
      status: 'deposit_paid',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'bk-seed-2',
      code: 'SC-5190',
      propertyId: 'prop-casa-parrilla',
      propertyTitle: properties[1].title,
      rentalMode: 'turistico',
      checkIn: b2In,
      checkOut: b2Out,
      unitsCount: 5,
      guests: 7,
      guestName: 'Martín Echeverría',
      guestEmail: 'martin.echeverria@ejemplo.com',
      guestPhone: '+54 9 221 440-1920',
      guestNotes: 'Viajamos con dos autos, usamos el garaje.',
      currency: 'USD',
      exchangeRateSnapshot: 1200,
      totalAmount: 620,
      depositPercent: 35,
      depositAmount: 217,
      balanceAtCheckIn: 403,
      paymentMethod: 'tarjeta_usd',
      paymentReference: 'USD-7740291',
      status: 'deposit_paid',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const blocks: AvailabilityBlock[] = [
    {
      id: 'blk-seed-1',
      propertyId: 'prop-duplex-calle-6',
      startDate: addDaysISO(baseDate, 7),
      endDate: addDaysISO(baseDate, 10),
      reason: 'Mantenimiento preventivo de pintura y parrilla',
      createdAt: nowIso,
    },
  ];

  return {
    exchangeRate: 1200,
    adminHash: null,
    properties,
    bookings,
    blocks,
    updatedAt: nowIso,
  };
}

function loadDatabase(): PersistedDatabase {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      const seeded = createSeedDatabase();
      atomicWrite(seeded);
      return seeded;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as PersistedDatabase;
    if (!parsed || !Array.isArray(parsed.properties)) {
      const seeded = createSeedDatabase();
      atomicWrite(seeded);
      return seeded;
    }
    return parsed;
  } catch {
    const seeded = createSeedDatabase();
    atomicWrite(seeded);
    return seeded;
  }
}

function atomicWrite(db: PersistedDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_FILE);
}

let db: PersistedDatabase = loadDatabase();

function hashPasscode(passcode: string, saltHex?: string): string {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScryptHash(passcode: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const candidate = crypto.scryptSync(passcode, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (candidate.length !== original.length) return false;
  return crypto.timingSafeEqual(candidate, original);
}

export function getAdminAuthStatus(): {
  configured: boolean;
  mode: 'env' | 'claimed' | 'unclaimed';
} {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length > 0) {
    return { configured: true, mode: 'env' };
  }
  if (db.adminHash) {
    return { configured: true, mode: 'claimed' };
  }
  return { configured: false, mode: 'unclaimed' };
}

export function claimAdminPasscode(passcode: string): { ok: true } | { ok: false; error: string } {
  const status = getAdminAuthStatus();
  if (status.configured) {
    return { ok: false, error: 'El acceso administrativo ya fue configurado.' };
  }
  const clean = passcode.trim();
  if (clean.length < 6) {
    return { ok: false, error: 'La clave debe tener al menos 6 caracteres.' };
  }
  db.adminHash = hashPasscode(clean);
  db.updatedAt = new Date().toISOString();
  atomicWrite(db);
  return { ok: true };
}

export function verifyAdminPasscode(passcode: string): boolean {
  const clean = passcode.trim();
  if (!clean) return false;
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length > 0) {
    const a = crypto.createHash('sha256').update(clean).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }
  if (!db.adminHash) return false;
  return verifyScryptHash(clean, db.adminHash);
}

export function getPublicState(): PublicSyncPayload {
  const occupiedRanges: OccupiedRange[] = [
    ...db.bookings
      .filter((b) => b.status !== 'cancelled')
      .map((b) => ({
        id: b.id,
        propertyId: b.propertyId,
        checkIn: b.checkIn,
        checkOut: b.checkOut,
        kind: 'booking' as const,
      })),
    ...db.blocks.map((blk) => ({
      id: blk.id,
      propertyId: blk.propertyId,
      checkIn: blk.startDate,
      checkOut: blk.endDate,
      kind: 'block' as const,
      reason: blk.reason,
    })),
  ];

  return {
    properties: db.properties,
    occupiedRanges,
    exchangeRate: db.exchangeRate,
    updatedAt: db.updatedAt,
  };
}

export function getAdminDashboardState(): AdminDashboardPayload {
  return {
    ...getPublicState(),
    bookings: [...db.bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    blocks: [...db.blocks].sort((a, b) => a.startDate.localeCompare(b.startDate)),
  };
}

function isRangeAvailable(propertyId: string, checkIn: string, checkOut: string): boolean {
  for (const b of db.bookings) {
    if (b.propertyId === propertyId && b.status !== 'cancelled') {
      if (rangesOverlap(checkIn, checkOut, b.checkIn, b.checkOut)) {
        return false;
      }
    }
  }
  for (const blk of db.blocks) {
    if (blk.propertyId === propertyId) {
      if (rangesOverlap(checkIn, checkOut, blk.startDate, blk.endDate)) {
        return false;
      }
    }
  }
  return true;
}

export interface CreateBookingInput {
  propertyId: string;
  rentalMode: RentalMode;
  checkIn: string;
  checkOut?: string;
  months?: number;
  guests: number;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  guestNotes?: string;
  currency: Currency;
  paymentMethod: PaymentMethod;
}

export function createBooking(
  input: CreateBookingInput,
): { ok: true; booking: Booking } | { ok: false; status: number; error: string } {
  const property = db.properties.find((p) => p.id === input.propertyId);
  if (!property || !property.active) {
    return { ok: false, status: 404, error: 'La propiedad seleccionada no está disponible.' };
  }

  if (property.modality !== 'ambos' && property.modality !== input.rentalMode) {
    return {
      ok: false,
      status: 400,
      error: 'Esta unidad no admite la modalidad de alquiler seleccionada.',
    };
  }

  const guests = Number(input.guests);
  if (!Number.isFinite(guests) || guests < 1 || guests > property.maxGuests) {
    return {
      ok: false,
      status: 400,
      error: `La capacidad máxima de esta unidad es de ${property.maxGuests} huéspedes.`,
    };
  }

  const isoRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!isoRegex.test(input.checkIn)) {
    return { ok: false, status: 400, error: 'Fecha de ingreso inválida.' };
  }

  let checkOut = input.checkOut || '';
  let unitsCount = 1;

  if (input.rentalMode === 'turistico') {
    if (!isoRegex.test(checkOut)) {
      return { ok: false, status: 400, error: 'Fecha de egreso inválida.' };
    }
    unitsCount = diffDaysISO(input.checkIn, checkOut);
    if (unitsCount < 1 || unitsCount > 90) {
      return {
        ok: false,
        status: 400,
        error: 'La estadía turística debe ser de entre 1 y 90 noches.',
      };
    }
  } else {
    const months = Math.floor(Number(input.months || 1));
    if (months < 1 || months > 24) {
      return {
        ok: false,
        status: 400,
        error: 'El alquiler fijo debe tener entre 1 y 24 meses.',
      };
    }
    unitsCount = months;
    checkOut = addMonthsISO(input.checkIn, months);
  }

  if (input.checkIn >= checkOut) {
    return { ok: false, status: 400, error: 'El egreso debe ser posterior al ingreso.' };
  }

  const guestName = (input.guestName || '').trim();
  const guestEmail = (input.guestEmail || '').trim();
  const guestPhone = (input.guestPhone || '').trim();
  if (guestName.length < 2 || !guestEmail.includes('@') || guestPhone.length < 6) {
    return {
      ok: false,
      status: 400,
      error: 'Completá nombre completo, email válido y teléfono de contacto.',
    };
  }

  const validMethodsARS: PaymentMethod[] = ['mercadopago', 'transferencia_ars', 'rapipago_pagofacil'];
  const validMethodsUSD: PaymentMethod[] = ['tarjeta_usd', 'transferencia_usd'];
  if (input.currency === 'ARS' && !validMethodsARS.includes(input.paymentMethod)) {
    return { ok: false, status: 400, error: 'Medio de pago incompatible con $ ARS.' };
  }
  if (input.currency === 'USD' && !validMethodsUSD.includes(input.paymentMethod)) {
    return { ok: false, status: 400, error: 'Medio de pago incompatible con U$D.' };
  }

  if (!isRangeAvailable(property.id, input.checkIn, checkOut)) {
    return {
      ok: false,
      status: 409,
      error: 'Las fechas seleccionadas ya fueron reservadas o bloqueadas. Elegí otro rango.',
    };
  }

  const quote = computeQuote({
    property,
    rentalMode: input.rentalMode,
    currency: input.currency,
    unitsCount,
  });

  const nowIso = new Date().toISOString();
  const codeNum = crypto.randomInt(1000, 9999);
  const payPrefix = input.currency === 'ARS' ? 'MP' : 'USD';
  const payRef = `${payPrefix}-${crypto.randomInt(1000000, 9999999)}`;

  const booking: Booking = {
    id: `bk-${crypto.randomUUID().slice(0, 8)}`,
    code: `SC-${codeNum}`,
    propertyId: property.id,
    propertyTitle: property.title,
    rentalMode: input.rentalMode,
    checkIn: input.checkIn,
    checkOut,
    unitsCount,
    guests,
    guestName,
    guestEmail,
    guestPhone,
    guestNotes: (input.guestNotes || '').trim().slice(0, 400),
    currency: input.currency,
    exchangeRateSnapshot: db.exchangeRate,
    totalAmount: quote.totalAmount,
    depositPercent: quote.depositPercent,
    depositAmount: quote.depositAmount,
    balanceAtCheckIn: quote.balanceAtCheckIn,
    paymentMethod: input.paymentMethod,
    paymentReference: payRef,
    status: 'deposit_paid',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.bookings.unshift(booking);
  db.updatedAt = nowIso;
  atomicWrite(db);

  return { ok: true, booking };
}

export function lookupBooking(code: string, contact: string): Booking | null {
  const cleanCode = code.trim().toUpperCase();
  const cleanContact = contact.trim().toLowerCase();
  if (!cleanCode || !cleanContact) return null;
  return (
    db.bookings.find(
      (b) =>
        b.code.toUpperCase() === cleanCode &&
        (b.guestEmail.toLowerCase() === cleanContact ||
          b.guestPhone.replace(/\D/g, '') === cleanContact.replace(/\D/g, '')),
    ) || null
  );
}

export function updateBookingStatus(
  bookingId: string,
  status: BookingStatus,
): { ok: true; booking: Booking } | { ok: false; error: string } {
  const booking = db.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, error: 'Reserva no encontrada.' };
  }
  booking.status = status;
  booking.updatedAt = new Date().toISOString();
  db.updatedAt = booking.updatedAt;
  atomicWrite(db);
  return { ok: true, booking };
}

export function upsertProperty(
  payload: Partial<Property> & { id?: string },
): { ok: true; property: Property } | { ok: false; error: string } {
  const nowIso = new Date().toISOString();
  const title = (payload.title || '').trim();
  if (title.length < 4) {
    return { ok: false, error: 'El nombre de la propiedad debe tener al menos 4 caracteres.' };
  }

  const existing = payload.id ? db.properties.find((p) => p.id === payload.id) : undefined;
  if (existing) {
    existing.title = title;
    existing.category = payload.category || existing.category;
    existing.modality = payload.modality || existing.modality;
    existing.zone = (payload.zone || existing.zone).trim();
    existing.addressRef = (payload.addressRef || existing.addressRef).trim();
    existing.distanceToBeachMeters = Math.max(
      0,
      Number(payload.distanceToBeachMeters ?? existing.distanceToBeachMeters),
    );
    existing.maxGuests = Math.max(1, Number(payload.maxGuests ?? existing.maxGuests));
    existing.bedrooms = Math.max(1, Number(payload.bedrooms ?? existing.bedrooms));
    existing.bathrooms = Math.max(1, Number(payload.bathrooms ?? existing.bathrooms));
    existing.depositPercent = Math.min(
      80,
      Math.max(10, Number(payload.depositPercent ?? existing.depositPercent)),
    );
    existing.nightlyRateARS = Math.max(1000, Number(payload.nightlyRateARS ?? existing.nightlyRateARS));
    existing.nightlyRateUSD = Math.max(5, Number(payload.nightlyRateUSD ?? existing.nightlyRateUSD));
    existing.monthlyRateARS = Math.max(10000, Number(payload.monthlyRateARS ?? existing.monthlyRateARS));
    existing.monthlyRateUSD = Math.max(50, Number(payload.monthlyRateUSD ?? existing.monthlyRateUSD));
    if (Array.isArray(payload.amenities)) {
      existing.amenities = payload.amenities.map((a) => String(a).trim()).filter(Boolean);
    }
    if (typeof payload.description === 'string') {
      existing.description = payload.description.trim();
    }
    if (typeof payload.active === 'boolean') {
      existing.active = payload.active;
    }
    existing.updatedAt = nowIso;
    db.updatedAt = nowIso;
    atomicWrite(db);
    return { ok: true, property: existing };
  }

  const id = `prop-${crypto.randomUUID().slice(0, 8)}`;
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const newProp: Property = {
    id,
    slug: slug || id,
    title,
    category: payload.category || 'departamento',
    modality: payload.modality || 'ambos',
    zone: (payload.zone || 'Centro San Clemente').trim(),
    addressRef: (payload.addressRef || 'Zona Centro').trim(),
    distanceToBeachMeters: Math.max(0, Number(payload.distanceToBeachMeters ?? 150)),
    maxGuests: Math.max(1, Number(payload.maxGuests ?? 4)),
    bedrooms: Math.max(1, Number(payload.bedrooms ?? 1)),
    bathrooms: Math.max(1, Number(payload.bathrooms ?? 1)),
    depositPercent: Math.min(80, Math.max(10, Number(payload.depositPercent ?? 30))),
    nightlyRateARS: Math.max(1000, Number(payload.nightlyRateARS ?? 85000)),
    nightlyRateUSD: Math.max(5, Number(payload.nightlyRateUSD ?? 70)),
    monthlyRateARS: Math.max(10000, Number(payload.monthlyRateARS ?? 600000)),
    monthlyRateUSD: Math.max(50, Number(payload.monthlyRateUSD ?? 500)),
    amenities: Array.isArray(payload.amenities) && payload.amenities.length > 0
      ? payload.amenities.map((a) => String(a).trim()).filter(Boolean)
      : ['Wi-Fi', 'Cocina equipada', 'Heladera', 'TV'],
    description: (
      payload.description ||
      'Alojamiento equipado en San Clemente del Tuyú disponible para reservas online.'
    ).trim(),
    imageUrl: '/src/assets/images/prop_depto_planta_baja_1796090296673.jpg',
    active: payload.active ?? true,
    updatedAt: nowIso,
  };

  db.properties.push(newProp);
  db.updatedAt = nowIso;
  atomicWrite(db);
  return { ok: true, property: newProp };
}

export function createBlock(input: {
  propertyId: string;
  startDate: string;
  endDate: string;
  reason: string;
}): { ok: true; block: AvailabilityBlock } | { ok: false; error: string } {
  const property = db.properties.find((p) => p.id === input.propertyId);
  if (!property) {
    return { ok: false, error: 'Propiedad no encontrada.' };
  }
  const isoRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!isoRegex.test(input.startDate) || !isoRegex.test(input.endDate) || input.startDate >= input.endDate) {
    return { ok: false, error: 'Rango de fechas inválido para el bloqueo.' };
  }
  const nowIso = new Date().toISOString();
  const block: AvailabilityBlock = {
    id: `blk-${crypto.randomUUID().slice(0, 8)}`,
    propertyId: input.propertyId,
    startDate: input.startDate,
    endDate: input.endDate,
    reason: (input.reason || 'Bloqueo manual desde panel de gestión').trim(),
    createdAt: nowIso,
  };
  db.blocks.push(block);
  db.updatedAt = nowIso;
  atomicWrite(db);
  return { ok: true, block };
}

export function deleteBlock(blockId: string): boolean {
  const before = db.blocks.length;
  db.blocks = db.blocks.filter((b) => b.id !== blockId);
  if (db.blocks.length !== before) {
    db.updatedAt = new Date().toISOString();
    atomicWrite(db);
    return true;
  }
  return false;
}

export function updateExchangeRate(rate: number): { ok: true; exchangeRate: number } | { ok: false; error: string } {
  const parsed = Math.round(Number(rate));
  if (!Number.isFinite(parsed) || parsed < 100 || parsed > 100000) {
    return { ok: false, error: 'Cotización inválida.' };
  }
  db.exchangeRate = parsed;
  db.updatedAt = new Date().toISOString();
  atomicWrite(db);
  return { ok: true, exchangeRate: parsed };
}
