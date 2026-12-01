import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showAndroidGuide, setShowAndroidGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#0C4A6E] text-white text-sm font-medium hover:bg-[#075985] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0C4A6E]"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{compact ? 'Instalar' : 'Instalar App'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => (isIOS ? setShowIOSGuide(true) : setShowAndroidGuide(true))}
        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#0C4A6E] text-white text-sm font-medium hover:bg-[#075985] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0C4A6E]"
      >
        <Smartphone className="w-4 h-4 shrink-0" />
        <span>{compact ? 'App Móvil' : 'Instalar PWA'}</span>
      </button>

      {(showIOSGuide || showAndroidGuide) && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Guía de instalación PWA"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#FAF8F4] border border-[#E5DDD0] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                  {showIOSGuide ? 'Instalar en iPhone / iPad' : 'Instalar App en Android'}
                </h3>
                <p className="mt-1 text-sm text-[#334155]">
                  Usá San Clemente Alquileres como aplicación independiente desde tu pantalla de inicio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowIOSGuide(false);
                  setShowAndroidGuide(false);
                }}
                aria-label="Cerrar guía de instalación"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E5DDD0] text-[#334155] hover:bg-[#F3EFE6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {showIOSGuide ? (
              <ol className="mt-5 space-y-3 text-sm text-[#0F172A]">
                <li className="p-3 rounded-xl bg-white border border-[#E5DDD0]">
                  1. Tocá el botón <strong>Compartir</strong> en la barra inferior de Safari.
                </li>
                <li className="p-3 rounded-xl bg-white border border-[#E5DDD0]">
                  2. Deslizá y seleccioná <strong>Agregar a inicio</strong>.
                </li>
                <li className="p-3 rounded-xl bg-white border border-[#E5DDD0]">
                  3. Confirmá con <strong>Agregar</strong> para abrirla en pantalla completa.
                </li>
              </ol>
            ) : (
              <ol className="mt-5 space-y-3 text-sm text-[#0F172A]">
                <li className="p-3 rounded-xl bg-white border border-[#E5DDD0]">
                  1. Abrí el menú de Chrome (tres puntos arriba a la derecha).
                </li>
                <li className="p-3 rounded-xl bg-white border border-[#E5DDD0]">
                  2. Seleccioná <strong>Instalar aplicación</strong> o <strong>Agregar a la pantalla principal</strong>.
                </li>
                <li className="p-3 rounded-xl bg-white border border-[#E5DDD0]">
                  3. La app funciona con acceso directo y caché offline en tu Android.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => {
                setShowIOSGuide(false);
                setShowAndroidGuide(false);
              }}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#0C4A6E] text-white text-sm font-medium hover:bg-[#075985] transition-colors"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
