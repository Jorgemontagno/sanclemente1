import React, { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';

const IMPROVED_ANDROID_PROMPT = `# ROL Y CONTEXTO DEL SISTEMA
Actuá como un Arquitecto Senior Android (Kotlin / Jetpack Compose) y Especialista en Sistemas Transaccionales de Hospitalidad. Tu misión es diseñar y desarrollar una aplicación Android nativa de producción llamada **"San Clemente Alquileres"**, evolucionando y digitalizando integralmente la oferta de alojamientos del sitio de referencia (https://sites.google.com/view/sanclementealquiler) en San Clemente del Tuyú, Provincia de Buenos Aires, Argentina.

# 1. DOMINIO DE NEGOCIO Y CATÁLOGO BASE
Modelá un catálogo unificado que cubra **dos modalidades contractuales**:
1. **Alquiler Turístico (Temporal):** Estadías por noche, fin de semana, quincena o temporada de verano, con check-in/check-out diario.
2. **Alquiler Fijo (Residencial / Anual):** Contratos mensuales (1 a 24 meses), con cálculo de tarifa mensual y fechas de vigencia.

Tipologías de propiedades reales inspiradas en el sitio base:
- Departamentos con balcón frente al mar (zona Calle 19 entre Av. Costanera y Calle 1, 4–5 huéspedes).
- Departamentos internos y en planta baja sin escaleras (2–4 huéspedes).
- Casas amplias con parrilla y garaje privado (hasta 8+ huéspedes).
- Dúplex modernos en zonas residenciales cercanas al mar (ej. Calle 6 y 50).
- Equipamiento detallado: Wi-Fi, cocina completa, heladera con freezer, TV / DirecTV prepago, ventiladores/calefacción, cámaras y alarma.

# 2. REQUISITOS FUNCIONALES CRÍTICOS
- **Exploración y Filtros:** Búsqueda instantánea por modalidad (Turístico / Fijo / Ambos), rango de fechas o mes de ingreso, cantidad de huéspedes, distancia al mar y comodidades.
- **Disponibilidad en Tiempo Real (Anti-Overbooking):** Calendario interactivo sincronizado en vivo con el backend. Cada reserva o bloqueo manual debe ejecutarse mediante transacción atómica en servidor para impedir reservas superpuestas entre usuarios concurrentes.
- **Motor Dual de Moneda ("$ ARS" y "U$D"):** Conmutador global instantáneo entre Pesos Argentinos (\`$ ARS\`) y Dólares Estadounidenses (\`U$D\`), usando cifras tabulares (\`fontFeatureSettings = "tnum"\`), snapshot inmutable del tipo de cambio al momento de confirmar la reserva y desglose claro en comprobante.
- **Pasarela de Pagos Segura con Seña Online + Saldo al Ingresar:**
  - El huésped abona únicamente una **seña configurable por propiedad** (ej. 30%–35%) y visualiza el **saldo exacto a abonar al check-in**.
  - Integración para \`$ ARS\`: Mercado Pago Checkout Pro / Mobile SDK, Transferencia CBU/Alias y cupones PagoFácil/RapiPago.
  - Integración para \`U$D\`: Pasarela tokenizada PCI-DSS (Stripe PaymentSheet / tarjeta internacional USD) sin almacenar PAN/CVV en el dispositivo.
  - Validación de montos y webhooks exclusivamente en el backend (nunca confiar en cálculos enviados desde la app cliente).
- **Panel de Gestión en Tiempo Real (Modo Propietario/Admin):**
  - Autenticación con Firebase Auth / Custom Claims o JWT seguro en Android Keystore.
  - Alta y edición de propiedades, tarifas en \`$ ARS\` y \`U$D\`, porcentaje de seña, actualización de tipo de cambio en vivo, bloqueos manuales de calendario y gestión de estados (\`Seña confirmada\`, \`Check-in realizado\`, \`Cancelada con liberación de fechas\`).

# 3. ARQUITECTURA TÉCNICA ANDROID (KOTLIN)
- **UI:** Jetpack Compose + Material 3, diseño editorial costero luminoso (tonos arena \`#FAF8F4\` y azul atlántico \`#0C4A6E\`), ergonomía de zona del pulgar (NavigationBar inferior, tarjetas con relación 4:3, áreas táctiles >= 48dp).
- **Arquitectura:** Clean Architecture + MVVM + UDF (Unidirectional Data Flow) con Hilt para inyección de dependencias y Coroutines / \`StateFlow\`.
- **Sincronización y Offline-First:** Room Database como caché local + WebSockets (Ktor / OkHttp) o Firestore Listeners en tiempo real para actualizar calendarios en < 500ms, con indicador de modo sin conexión.
- **Seguridad:** Play Integrity API, Certificate Pinning, EncryptedSharedPreferences / Keystore para tokens de sesión, y reglas estrictas en backend para roles Huésped vs. Administrador.

# 4. ENTREGABLES ESPERADOS
1. Estructura modular del proyecto Android (módulos \`:core:network\`, \`:core:database\`, \`:feature:catalog\`, \`:feature:booking\`, \`:feature:admin\`).
2. Modelo de datos Kotlin (\`Property\`, \`Booking\`, \`AvailabilityBlock\`, \`DualCurrencyQuote\`) y lógica de detección de solapamiento de fechas.
3. Pantallas completas en Jetpack Compose para Catálogo, Calendario + Checkout de Seña Dual y Panel Admin en tiempo real.
4. Pruebas unitarias (JUnit5 + Turbine) para el motor de cotización \`$ ARS\` / \`U$D\` y prevención de superposición de fechas.`;

const DIAGNOSTIC_POINTS = [
  {
    title: '01. Contexto de dominio extraído del enlace real',
    before: 'Solo mencionaba el link sin detallar tipologías, zonas ni equipamiento.',
    after:
      'Modela explícitamente deptos frente al mar en Calle 19 y Costanera, casas con parrilla, dúplex en Calle 6 y 50, planta baja y modalidad turística + fija mensual.',
  },
  {
    title: '02. Precisión cambiaria ($ ARS / U$D) y seña online',
    before: 'Pedía pasarela de pagos en $ ARS y U$D de forma genérica.',
    after:
      'Define motor dual con snapshot cambiario inmutable, cálculo de seña online (30%-35%) y saldo exacto al ingresar, diferenciando medios locales (Mercado Pago / CBU) e internacionales (Stripe USD).',
  },
  {
    title: '03. Prevención real de dobles reservas',
    before: 'Solicitaba consultar disponibilidad y panel en tiempo real sin especificar concurrencia.',
    after:
      'Exige transacciones atómicas en servidor + listeners/WebSockets en vivo para evitar superposiciones simultáneas.',
  },
  {
    title: '04. Stack nativo Android y seguridad móvil',
    before: 'Decía "para Android" sin definir lenguaje, UI ni resguardos de pago.',
    after:
      'Especifica Kotlin, Jetpack Compose Material 3, MVVM + Hilt, Room offline-first, Android Keystore y validación de pagos PCI-DSS en backend.',
  },
];

export const AndroidPromptStudio: React.FC = () => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(IMPROVED_ANDROID_PROMPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = () => {
    const blob = new Blob([IMPROVED_ANDROID_PROMPT], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'prompt-maestro-san-clemente-android.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="max-w-5xl mx-auto space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[#0C4A6E]">
          Ingeniería de Prompts · Análisis y Mejora para Android Nativo
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A]">
          Prompt Maestro Optimizado para Android
        </h1>
        <p className="text-sm sm:text-base text-[#334155] max-w-3xl">
          Diagnóstico técnico del prompt original basado en{' '}
          <span className="font-mono text-xs text-[#0C4A6E]">
            sites.google.com/view/sanclementealquiler
          </span>{' '}
          junto con la especificación profesional lista para generar la app nativa en Kotlin y
          Jetpack Compose.
        </p>
      </div>

      {/* Diagnostic comparison grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {DIAGNOSTIC_POINTS.map((item) => (
          <article
            key={item.title}
            className="rounded-2xl bg-white border border-[#E5DDD0] p-5 space-y-3"
          >
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">{item.title}</h2>
            <div className="space-y-2 text-sm">
              <div>
                <span className="text-xs font-semibold text-[#64748B]">Prompt original: </span>
                <span className="text-[#334155]">{item.before}</span>
              </div>
              <div className="pt-2 border-t border-[#E5DDD0]">
                <span className="text-xs font-semibold text-[#0C4A6E]">Mejora aplicada: </span>
                <span className="text-[#0F172A]">{item.after}</span>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Master Prompt Artifact Box */}
      <div className="rounded-2xl bg-white border border-[#E5DDD0] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-[#F3EFE6]/70 border-b border-[#E5DDD0]">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">
              Prompt Optimizado (Kotlin + Jetpack Compose + Dual ARS/USD)
            </h2>
            <p className="text-xs text-[#64748B]">
              Listo para copiar o descargar en formato Markdown
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="min-h-[44px] px-4 rounded-xl bg-[#0C4A6E] text-white text-xs sm:text-sm font-semibold hover:bg-[#075985] inline-flex items-center gap-2 whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copiado' : 'Copiar Prompt'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="min-h-[44px] px-4 rounded-xl border border-[#E5DDD0] bg-white text-[#0F172A] text-xs sm:text-sm font-medium hover:bg-[#FAF8F4] inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Descargar .md</span>
            </button>
          </div>
        </div>

        <pre className="p-5 text-xs sm:text-sm leading-relaxed font-mono text-[#0F172A] whitespace-pre-wrap overflow-x-auto bg-[#FAF8F4]/60">
          {IMPROVED_ANDROID_PROMPT}
        </pre>
      </div>
    </section>
  );
};
