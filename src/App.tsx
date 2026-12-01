import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  Compass,
  FileCode2,
  LayoutDashboard,
  MapPin,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { AdminPanelView } from './components/AdminPanelView.tsx';
import { AndroidPromptStudio } from './components/AndroidPromptStudio.tsx';
import { GuestBookingsView } from './components/GuestBookingsView.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PropertyDetailModal } from './components/PropertyDetailModal.tsx';
import { PropertyImage } from './components/PropertyImage.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { useRealtimeStore } from './hooks/useRealtimeStore.ts';
import { addDaysISO, formatMoney, rangesOverlap } from './shared/pricing.ts';
import type { Currency, Property, RentalMode } from './shared/types.ts';

type ActiveView = 'explorar' | 'reservas' | 'gestion' | 'prompt';
type ModeFilter = 'todos' | RentalMode;

function getDefaultDates(): { checkIn: string; checkOut: string } {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const today = `${y}-${m}-${d}`;
  return {
    checkIn: addDaysISO(today, 2),
    checkOut: addDaysISO(today, 6),
  };
}

export default function App() {
  const store = useRealtimeStore();
  const defaults = useMemo(() => getDefaultDates(), []);

  const [activeView, setActiveView] = useState<ActiveView>('explorar');
  const [currency, setCurrency] = useState<Currency>('ARS');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCheckIn, setFilterCheckIn] = useState(defaults.checkIn);
  const [filterCheckOut, setFilterCheckOut] = useState(defaults.checkOut);
  const [filterGuests, setFilterGuests] = useState(2);
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);

  const filteredProperties = useMemo(() => {
    return store.properties.filter((prop) => {
      if (!prop.active) return false;
      if (modeFilter !== 'todos' && prop.modality !== 'ambos' && prop.modality !== modeFilter) {
        return false;
      }
      if (prop.maxGuests < filterGuests) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${prop.title} ${prop.zone} ${prop.addressRef} ${prop.amenities.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (onlyAvailable && filterCheckIn && filterCheckOut && filterCheckOut > filterCheckIn) {
        const hasConflict = store.occupiedRanges.some(
          (r) =>
            r.propertyId === prop.id &&
            rangesOverlap(filterCheckIn, filterCheckOut, r.checkIn, r.checkOut),
        );
        if (hasConflict) return false;
      }

      return true;
    });
  }, [
    store.properties,
    store.occupiedRanges,
    modeFilter,
    filterGuests,
    searchQuery,
    onlyAvailable,
    filterCheckIn,
    filterCheckOut,
  ]);

  const navItems: Array<{ id: ActiveView; label: string; mobileLabel: string; icon: React.ReactNode }> = [
    {
      id: 'explorar',
      label: 'Explorar',
      mobileLabel: 'Explorar',
      icon: <Compass className="w-5 h-5" />,
    },
    {
      id: 'reservas',
      label: 'Mis Reservas',
      mobileLabel: 'Reservas',
      icon: <CalendarCheck className="w-5 h-5" />,
    },
    {
      id: 'gestion',
      label: 'Gestión',
      mobileLabel: 'Gestión',
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      id: 'prompt',
      label: 'Prompt Android',
      mobileLabel: 'Prompt',
      icon: <FileCode2 className="w-5 h-5" />,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#0F172A] pb-20 md:pb-0">
      {/* Top Bar Contract: Desktop 3-Zone Header + Compact Mobile Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF8F4]/95 backdrop-blur-md border-b border-[#E5DDD0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveView('explorar')}
            className="font-display text-lg md:text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 text-left"
          >
            San Clemente Alquileres
          </button>

          {/* Zone 2: 4 clean single-line text nav links (Desktop) */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Navegación principal">
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`min-h-[44px] px-1 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'border-[#0C4A6E] text-[#0C4A6E] font-semibold'
                      : 'border-transparent text-[#334155] hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <PWAInstallButton compact />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 md:py-10">
        {activeView === 'explorar' && (
          <div className="space-y-10">
            {/* Editorial Coastal Hero */}
            <section className="relative overflow-hidden rounded-3xl border border-[#E5DDD0] bg-[#0C4A6E]">
              <img
                src="/src/assets/images/hero_san_clemente_coast_1796090294586.jpg"
                alt="Costa atlántica de San Clemente del Tuyú al amanecer"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-slate-950/20" />

              <div className="relative z-10 px-6 py-10 sm:px-10 sm:py-14 max-w-3xl text-white space-y-4">
                <p className="text-xs sm:text-sm font-medium text-[#BAE6FD]">
                  San Clemente del Tuyú · Costa Atlántica Argentina
                </p>
                <h1 className="font-display text-3xl sm:text-5xl font-semibold leading-tight text-white">
                  Alquileres turísticos y fijos frente al mar, con reserva directa en vivo
                </h1>
                <p className="text-sm sm:text-base text-slate-100 leading-relaxed max-w-2xl">
                  Departamentos con balcón, casas con parrilla y dúplex equipados todo el año.
                  Consultá fechas disponibles en tiempo real y aboná tu seña online en{' '}
                  <span className="font-mono font-semibold">$ ARS</span> o{' '}
                  <span className="font-mono font-semibold">U$D</span> con saldo al ingresar.
                </p>
              </div>
            </section>

            {/* Unified Filter & Currency Workspace Bar */}
            <section
              aria-label="Filtros y moneda"
              className="rounded-2xl bg-white border border-[#E5DDD0] p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                {/* Modality segmented control */}
                <div className="inline-flex p-1 rounded-xl bg-[#F3EFE6] border border-[#E5DDD0]">
                  {(
                    [
                      { id: 'todos', label: 'Todos' },
                      { id: 'turistico', label: 'Turístico' },
                      { id: 'fijo', label: 'Alquiler Fijo' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setModeFilter(tab.id)}
                      className={`min-h-[40px] px-3.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                        modeFilter === tab.id
                          ? 'bg-white text-[#0C4A6E] shadow-sm'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Global Currency Switcher ($ ARS / U$D) */}
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono tabular-nums text-[#64748B] hidden sm:inline">
                    Ref: 1 U$D = $ ARS {store.exchangeRate}
                  </span>
                  <div
                    className="inline-flex p-1 rounded-xl bg-[#F3EFE6] border border-[#E5DDD0]"
                    role="group"
                    aria-label="Seleccionar moneda de pago"
                  >
                    <button
                      type="button"
                      onClick={() => setCurrency('ARS')}
                      className={`min-h-[40px] px-3.5 rounded-lg text-xs sm:text-sm font-mono font-semibold whitespace-nowrap transition-colors ${
                        currency === 'ARS'
                          ? 'bg-[#0C4A6E] text-white'
                          : 'text-[#334155] hover:text-[#0F172A]'
                      }`}
                    >
                      $ ARS
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrency('USD')}
                      className={`min-h-[40px] px-3.5 rounded-lg text-xs sm:text-sm font-mono font-semibold whitespace-nowrap transition-colors ${
                        currency === 'USD'
                          ? 'bg-[#0C4A6E] text-white'
                          : 'text-[#334155] hover:text-[#0F172A]'
                      }`}
                    >
                      U$D
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-2 border-t border-[#E5DDD0]">
                <div className="lg:col-span-4 relative">
                  <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar zona, calle 19, parrilla, balcón..."
                    className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] pl-10 pr-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8]"
                  />
                </div>
                <div className="lg:col-span-3">
                  <input
                    type="date"
                    aria-label="Fecha de ingreso"
                    value={filterCheckIn}
                    onChange={(e) => setFilterCheckIn(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm font-mono text-[#0F172A]"
                  />
                </div>
                <div className="lg:col-span-3">
                  <input
                    type="date"
                    aria-label="Fecha de egreso"
                    value={filterCheckOut}
                    onChange={(e) => setFilterCheckOut(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm font-mono text-[#0F172A]"
                  />
                </div>
                <div className="lg:col-span-2">
                  <select
                    aria-label="Cantidad de huéspedes"
                    value={filterGuests}
                    onChange={(e) => setFilterGuests(Number(e.target.value))}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 text-sm text-[#0F172A]"
                  >
                    {[1, 2, 3, 4, 5, 6, 8].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'persona' : 'personas'}+
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#334155]">
                <label className="inline-flex items-center gap-2 cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => setOnlyAvailable(e.target.checked)}
                    className="w-4 h-4 accent-[#0C4A6E]"
                  />
                  <span>Mostrar solo unidades disponibles en las fechas elegidas</span>
                </label>

                <span className="font-mono tabular-nums text-[#64748B]">
                  {filteredProperties.length}{' '}
                  {filteredProperties.length === 1 ? 'unidad encontrada' : 'unidades encontradas'}
                </span>
              </div>
            </section>

            {/* Properties Grid */}
            {store.loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-96 rounded-2xl bg-[#F3EFE6] border border-[#E5DDD0] animate-pulse"
                  />
                ))}
              </div>
            ) : store.loadError ? (
              <div className="rounded-2xl bg-white border border-[#E5DDD0] p-8 text-center space-y-3">
                <p className="text-sm font-medium text-[#B91C1C]">{store.loadError}</p>
                <button
                  type="button"
                  onClick={() => void store.refetchPublic()}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0C4A6E] text-white text-sm font-semibold"
                >
                  Reintentar carga
                </button>
              </div>
            ) : filteredProperties.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#E5DDD0] p-10 text-center space-y-3">
                <SlidersHorizontal className="w-7 h-7 text-[#0C4A6E] mx-auto opacity-80" />
                <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                  No hay propiedades que coincidan con tu filtro
                </h2>
                <p className="text-sm text-[#334155]">
                  Probá ampliando la cantidad de huéspedes o desactivando el filtro de fechas exactas.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setModeFilter('todos');
                    setSearchQuery('');
                    setFilterGuests(2);
                    setOnlyAvailable(false);
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] text-sm font-semibold text-[#0C4A6E]"
                >
                  Limpiar filtros
                </button>
              </div>
            ) : (
              <section
                aria-label="Catálogo de propiedades"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {filteredProperties.map((prop) => {
                  const showingMonthly =
                    modeFilter === 'fijo' ||
                    (prop.modality === 'fijo' && modeFilter !== 'turistico');

                  const displayPrice = showingMonthly
                    ? currency === 'ARS'
                      ? prop.monthlyRateARS
                      : prop.monthlyRateUSD
                    : currency === 'ARS'
                      ? prop.nightlyRateARS
                      : prop.nightlyRateUSD;

                  return (
                    <article
                      key={prop.id}
                      className="rounded-2xl bg-white border border-[#E5DDD0] overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                    >
                      <div>
                        <div className="aspect-[4/3] overflow-hidden bg-[#F3EFE6]">
                          <PropertyImage
                            src={prop.imageUrl}
                            alt={prop.title}
                            title={prop.title}
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="p-5 space-y-2.5">
                          <p className="text-xs text-[#64748B]">
                            {prop.zone} · A {prop.distanceToBeachMeters} m del mar ·{' '}
                            {prop.modality === 'ambos'
                              ? 'Turístico y Fijo'
                              : prop.modality === 'turistico'
                                ? 'Turístico'
                                : 'Alquiler Fijo'}
                          </p>

                          <h2 className="font-display text-xl font-semibold text-[#0F172A] leading-snug">
                            {prop.title}
                          </h2>

                          <p className="text-xs text-[#334155]">
                            Hasta {prop.maxGuests} huéspedes · {prop.bedrooms}{' '}
                            {prop.bedrooms === 1 ? 'dormitorio' : 'dormitorios'} · Seña{' '}
                            {prop.depositPercent}%
                          </p>

                          <div className="flex items-center gap-1.5 text-xs text-[#64748B] pt-1">
                            <MapPin className="w-3.5 h-3.5 shrink-0 text-[#0C4A6E]" />
                            <span className="truncate">{prop.addressRef}</span>
                          </div>
                        </div>
                      </div>

                      <div className="px-5 pb-5 pt-3 border-t border-[#E5DDD0] flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs text-[#64748B]">
                            {showingMonthly ? 'Tarifa mensual' : 'Tarifa por noche'}
                          </div>
                          <div className="font-mono tabular-nums text-lg font-semibold text-[#0F172A]">
                            {formatMoney(displayPrice, currency)}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedProperty(prop)}
                          className="min-h-[44px] px-4 rounded-xl bg-[#0C4A6E] text-white text-xs sm:text-sm font-semibold hover:bg-[#075985] transition-colors whitespace-nowrap shrink-0"
                        >
                          Consultar y señar
                        </button>
                      </div>
                    </article>
                  );
                })}
              </section>
            )}
          </div>
        )}

        {activeView === 'reservas' && (
          <GuestBookingsView
            myBookings={store.myBookings}
            onBookingFound={store.recordUserBooking}
          />
        )}

        {activeView === 'gestion' && (
          <AdminPanelView
            adminToken={store.adminToken}
            properties={store.properties}
            bookings={store.adminBookings}
            blocks={store.adminBlocks}
            exchangeRate={store.exchangeRate}
            socketState={store.socketState}
            onAuthenticated={store.authenticateAdminSocket}
            onLogout={store.logoutAdmin}
          />
        )}

        {activeView === 'prompt' && <AndroidPromptStudio />}
      </main>

      {/* Editorial Footer */}
      <footer className="border-t border-[#E5DDD0] bg-[#F3EFE6]/50 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#64748B]">
          <div>
            San Clemente Alquileres · Inspirado en{' '}
            <span className="font-mono text-[#0C4A6E]">
              sites.google.com/view/sanclementealquiler
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span>Pagos en $ ARS y U$D · Seña online con saldo al ingresar</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (Thumb Zone) */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 pb-safe bg-[#FAF8F4]/95 backdrop-blur-md border-t border-[#E5DDD0] grid grid-cols-4 items-center"
      >
        {navItems.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-[#0C4A6E] font-semibold' : 'text-[#64748B]'
              }`}
            >
              {item.icon}
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Booking & Deposit Gateway Modal */}
      <PropertyDetailModal
        property={selectedProperty}
        currency={currency}
        exchangeRate={store.exchangeRate}
        occupiedRanges={store.occupiedRanges}
        initialMode={modeFilter === 'fijo' ? 'fijo' : 'turistico'}
        initialCheckIn={filterCheckIn}
        initialCheckOut={filterCheckOut}
        initialGuests={filterGuests}
        onCurrencyChange={setCurrency}
        onClose={() => setSelectedProperty(null)}
        onBookingCreated={(booking) => {
          store.recordUserBooking(booking);
        }}
      />

      <OfflineIndicator />
    </div>
  );
}
