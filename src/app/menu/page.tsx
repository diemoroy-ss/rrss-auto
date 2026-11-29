"use client";

import { useState } from "react";
import Link from "next/link";
import ProductEcosystemBar from "../../components/landings/ProductEcosystemBar";
import ProductEcosystemFooter from "../../components/landings/ProductEcosystemFooter";

type MenuThemeKey = "nocturno" | "bistro" | "cafeteria";

const DEMO_MENU_URL = "/menu/AGdJLwdz0QNhBPcRp1FdWWMooAb2___default";

const MENU_THEMES: Record<
  MenuThemeKey,
  {
    name: string;
    bg: string;
    cardBg: string;
    text: string;
    muted: string;
    accent: string;
    badgeBg: string;
  }
> = {
  nocturno: {
    name: "Restobar de Noche",
    bg: "bg-[#15110E]",
    cardBg: "bg-[#211A16] border-[#F4ECE2]/12",
    text: "text-[#F4ECE2]",
    muted: "text-[#A99B8C]",
    accent: "bg-[#E59866] text-[#15110E]",
    badgeBg: "bg-[#E59866]/15 text-[#E59866]",
  },
  bistro: {
    name: "Bistró de Día",
    bg: "bg-[#FAF6EF]",
    cardBg: "bg-white border-stone-200",
    text: "text-[#1E1714]",
    muted: "text-stone-500",
    accent: "bg-[#B84318] text-white",
    badgeBg: "bg-amber-100 text-amber-900",
  },
  cafeteria: {
    name: "Cafetería Botánica",
    bg: "bg-[#F3F6F2]",
    cardBg: "bg-white border-emerald-900/15",
    text: "text-[#141E18]",
    muted: "text-stone-500",
    accent: "bg-[#0A6B48] text-white",
    badgeBg: "bg-emerald-100 text-emerald-900",
  },
};

const FAQS_QR = [
  {
    q: "¿Puedo contratar solo la Carta QR sin contratar Marketing ni Fideliza?",
    a: "Sí, 100%. SocialPilot Carta QR es un producto independiente. Por $14.990 al mes tienes acceso completo a tu panel para crear categorías, subir platos con fotografía, cambiar precios, activar promociones del día y descargar tu código QR listo para imprimir.",
  },
  {
    q: "Si cambio un precio o agrego un plato nuevo, ¿tengo que volver a imprimir los códigos QR de las mesas?",
    a: "Nunca. Tu código QR es dinámico y apunta a tu carta digital en vivo. Cualquier cambio de precio, foto o plato que hagas desde tu celular se actualiza en el acto en todos los códigos QR que ya tienes en tus mesas.",
  },
  {
    q: "¿Qué pasa si más adelante quiero usar mis platos para publicar en redes o crear premios en Fideliza?",
    a: "Como tu Carta QR guarda tus platos en el Catálogo Central de SocialPilot, no tendrás que volver a cargar fotos ni valores. Si más adelante decides activar Marketing o Fideliza, todos tus productos ya estarán registrados y listos para usarse.",
  },
  {
    q: "¿Mis clientes tienen que descargar alguna aplicación para ver la carta?",
    a: "No. Apuntan con la cámara de su celular al código QR de la mesa y la carta se abre de inmediato en el navegador, optimizada para cargar rápido incluso con señal débil.",
  },
  {
    q: "¿Puedo ocultar un plato cuando se agota en la cocina durante el turno?",
    a: "Sí. Desde tu celular puedes cambiar la disponibilidad de cualquier producto en 5 segundos para que nadie pida algo que ya no queda, y volver a encenderlo al día siguiente con un solo toque.",
  },
];

export default function CartaQrLandingPage() {
  // Spore defaults to nocturno ("Restobar de Noche") in the mobile preview
  const [churrascoPrice, setChurrascoPrice] = useState<"$8.990" | "$7.990">("$8.990");
  const [promoActive, setPromoActive] = useState<boolean>(true);
  const [rollsAvailable, setRollsAvailable] = useState<boolean>(true);
  const [selectedTheme, setSelectedTheme] = useState<MenuThemeKey>("nocturno");
  const [activeCategory, setActiveCategory] = useState<"todos" | "sandwiches" | "rolls">("todos");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const currentTheme = MENU_THEMES[selectedTheme];

  return (
    <div
      className="theme-spore min-h-screen bg-[#15110E] text-[#F4ECE2] selection:bg-[#E59866]/25 selection:text-[#F4ECE2] overflow-x-clip"
      style={{ fontFamily: "var(--font-instrument-sans), sans-serif" }}
    >
      {/* 1. Unified Barra Switcher (Dark Candlelit Surface) */}
      <ProductEcosystemBar
        vertical="menu"
        productBadge="Carta QR"
        surface="dark"
        accentColorClass="text-[#E59866]"
        accentBgClass="bg-[#E59866]/15"
        accentBorderClass="border-[#E59866]/30"
        ctaLabel="Crear mi Carta QR"
        ctaHref="/registro?module=qr&plan=carta_qr"
        secondaryAction={{
          label: "Abrir carta demo ↗",
          href: DEMO_MENU_URL,
        }}
        navItems={[
          { label: "Simulador", href: "#simulador" },
          { label: "El Fin del PDF", href: "#por-que-no-pdf" },
          { label: "Catálogo Único", href: "#independencia" },
          { label: "Planes", href: "#planes" },
          { label: "Preguntas", href: "#faq" },
        ]}
      />

      <main>
        {/* 2. HERO: Candlelit Bistro Spread + Kitchen-to-Table Simulator */}
        <section id="simulador" className="relative border-b border-[#F4ECE2]/10 pt-12 pb-20 lg:pt-16 lg:pb-24">
          {/* Subtle warm candlelight radial */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-1/4 h-96 w-96 rounded-full bg-[#D96B27]/12 blur-3xl"
          />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            {/* Asymmetric Editorial Hero */}
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-7 space-y-6">
                <div className="flex items-center gap-3">
                  <span className="h-px w-8 bg-[#E59866]" aria-hidden="true" />
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E59866]">
                    SocialPilot Carta QR · Para restaurantes, bares y cafés
                  </span>
                </div>

                <h1
                  className="text-4xl sm:text-5xl lg:text-[52px] font-normal tracking-tight text-[#F4ECE2] leading-[1.08]"
                  style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                >
                  Tu carta digital siempre al día,{" "}
                  <span className="underline decoration-[#E59866] decoration-2 underline-offset-8">
                    sin reimprimir un solo código QR.
                  </span>
                </h1>

                <p className="max-w-xl text-base sm:text-lg leading-relaxed text-[#A99B8C]">
                  Reemplaza los PDFs pesados que nadie puede leer con luz tenue por un menú gastronómico interactivo. Ajusta precios en segundos, apaga platos agotados desde cocina y mantén tus mesas actualizadas al instante.
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <Link
                    href="/registro?module=qr&plan=carta_qr"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D96B27] hover:bg-[#E57A35] px-6 py-3.5 text-sm font-semibold text-white transition-colors"
                  >
                    <span>Crear mi Carta QR · $14.990/mes →</span>
                  </Link>
                  <Link
                    href={DEMO_MENU_URL}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#F4ECE2]/20 bg-[#1E1814] hover:bg-[#27201B] px-5 py-3.5 text-sm font-semibold text-[#F4ECE2] transition-colors"
                  >
                    <span>Ver carta real en vivo ↗</span>
                  </Link>
                </div>
                <p className="text-xs text-[#A99B8C]">
                  Sube tu carta hoy y llega al fin de semana con precios editables en 10 segundos · Sin comisiones por pedido
                </p>
              </div>

              {/* Right: Editorial Framed Candlelit Culinary Photo */}
              <div className="lg:col-span-5">
                <div className="relative rounded-2xl border border-[#F4ECE2]/15 bg-[#1E1814] p-2.5 shadow-2xl">
                  <div className="relative overflow-hidden rounded-xl aspect-[4/3]">
                    <img
                      src="/demo-mania/churrascos.jpg"
                      alt="Churrascos artesanales y cerveza de bar en tabla de madera"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#15110E]/85 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-[11px] font-semibold text-[#6EBF8B] flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-[#6EBF8B]" />
                        <span>Sincronizado · Mesa 04</span>
                      </span>
                      <span className="rounded bg-[#15110E]/85 border border-[#F4ECE2]/15 px-2.5 py-1 font-mono text-[10px] text-[#F4ECE2]">
                        Manía Restobar
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Kitchen-to-Table Controller on Stepped Dark Walnut */}
            <div className="mt-16 rounded-2xl border border-[#F4ECE2]/12 bg-[#1E1814] p-5 sm:p-8 shadow-2xl">
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
                {/* Left: Kitchen Controls */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-md border border-[#E59866]/30 bg-[#E59866]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E59866]">
                    Comanda de Cocina en Vivo
                  </div>

                  <h2
                    className="text-2xl sm:text-3xl font-normal text-[#F4ECE2] leading-snug"
                    style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                  >
                    Toca un ajuste aquí y mira cómo cambia al segundo en la mesa de tu cliente.
                  </h2>

                  <p className="text-sm text-[#A99B8C] leading-relaxed">
                    Cuando sube un insumo o se agotan los hand rolls un viernes a las 10 de la noche, lo resuelves tú desde tu teléfono:
                  </p>

                  {/* Control 1: Price Toggle */}
                  <div className="rounded-xl border border-[#F4ECE2]/10 bg-[#27201B] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="block font-mono text-[10px] font-semibold uppercase text-[#A99B8C]">
                        1. Precio en vivo
                      </span>
                      <p className="text-sm font-semibold text-[#F4ECE2]">
                        Churrasco Italiano Artesanal
                      </p>
                    </div>
                    <div className="inline-flex rounded-lg border border-[#F4ECE2]/10 bg-[#15110E] p-1">
                      {(["$8.990", "$7.990"] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setChurrascoPrice(p)}
                          className={`rounded-md px-3 py-1 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                            churrascoPrice === p
                              ? "bg-[#D96B27] text-white"
                              : "text-[#A99B8C] hover:text-[#F4ECE2]"
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Control 2: Promo Banner */}
                  <div className="rounded-xl border border-[#F4ECE2]/10 bg-[#27201B] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="block font-mono text-[10px] font-semibold uppercase text-[#A99B8C]">
                        2. Promoción destacada
                      </span>
                      <p className="text-sm font-semibold text-[#F4ECE2]">
                        4 Hand Rolls Panko · $10.000
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPromoActive((prev) => !prev)}
                      className={`rounded-lg px-3.5 py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                        promoActive
                          ? "bg-[#6EBF8B] text-[#15110E]"
                          : "bg-[#15110E] border border-[#F4ECE2]/15 text-[#A99B8C]"
                      }`}
                    >
                      {promoActive ? "● PROMO ACTIVA" : "○ PROMO APAGADA"}
                    </button>
                  </div>

                  {/* Control 3: Kitchen Stock */}
                  <div className="rounded-xl border border-[#F4ECE2]/10 bg-[#27201B] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="block font-mono text-[10px] font-semibold uppercase text-[#A99B8C]">
                        3. Disponibilidad en cocina
                      </span>
                      <p className="text-sm font-semibold text-[#F4ECE2]">
                        Hand Rolls Panko Crispy
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRollsAvailable((prev) => !prev)}
                      className={`rounded-lg px-3.5 py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                        rollsAvailable
                          ? "bg-[#6EBF8B] text-[#15110E]"
                          : "bg-[#E06C65] text-[#15110E]"
                      }`}
                    >
                      {rollsAvailable ? "✓ DISPONIBLE HOY" : "✕ AGOTADO EN COCINA"}
                    </button>
                  </div>

                  {/* Control 4: In-phone Theme Selector */}
                  <div className="rounded-xl border border-[#F4ECE2]/10 bg-[#27201B] p-4">
                    <span className="block font-mono text-[10px] font-semibold uppercase text-[#A99B8C] mb-2">
                      4. Estilo visual de la carta en mesa
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {(Object.keys(MENU_THEMES) as MenuThemeKey[]).map((tKey) => (
                        <button
                          key={tKey}
                          type="button"
                          onClick={() => setSelectedTheme(tKey)}
                          className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                            selectedTheme === tKey
                              ? "border-[#E59866] bg-[#E59866] text-[#15110E]"
                              : "border-[#F4ECE2]/15 bg-[#15110E] text-[#A99B8C] hover:text-[#F4ECE2]"
                          }`}
                        >
                          {MENU_THEMES[tKey].name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right: Real Diner Mobile Phone with Real Photos */}
                <div className="lg:col-span-6 flex justify-center">
                  <div className="w-full max-w-[375px] rounded-[34px] border-[6px] border-[#0C0907] bg-[#0C0907] shadow-2xl overflow-hidden ring-1 ring-[#F4ECE2]/15">
                    {/* Top Bar */}
                    <div className="bg-[#0C0907] px-4 py-2 flex items-center justify-between text-[11px] font-mono text-[#A99B8C]">
                      <span>Mesa 04 · Carta Digital</span>
                      <span className="text-[#6EBF8B]">● En vivo</span>
                    </div>

                    {/* Menu Canvas */}
                    <div className={`${currentTheme.bg} ${currentTheme.text} p-4 min-h-[470px] flex flex-col justify-between`}>
                      <div>
                        {/* Restaurant Header */}
                        <div className="flex items-center justify-between border-b border-current/15 pb-3">
                          <div>
                            <div
                              className="text-lg font-bold leading-tight"
                              style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                            >
                              Restobar Manía
                            </div>
                            <div className={`text-[11px] ${currentTheme.muted}`}>
                              Cocina artesanal y terraza · Abierto ahora
                            </div>
                          </div>
                          <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${currentTheme.badgeBg}`}>
                            QR Vivo
                          </span>
                        </div>

                        {/* Promo Banner */}
                        {promoActive && (
                          <div className="mt-3 rounded-xl bg-gradient-to-r from-[#D96B27] to-[#B84318] p-3 text-white shadow-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                                Promoción del Día
                              </span>
                              <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                                $10.000
                              </span>
                            </div>
                            <p className="mt-1 text-xs font-semibold">
                              4 Hand Rolls Panko (Pollo, Queso y Palta)
                            </p>
                          </div>
                        )}

                        {/* Category Tabs */}
                        <div className="mt-3 flex gap-1.5 overflow-x-auto no-scrollbar py-1">
                          {(
                            [
                              { id: "todos", label: "Todo el menú" },
                              { id: "sandwiches", label: "Sándwiches" },
                              { id: "rolls", label: "Sushi & Rolls" },
                            ] as const
                          ).map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setActiveCategory(cat.id)}
                              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                                activeCategory === cat.id
                                  ? currentTheme.accent
                                  : "bg-current/10 opacity-75"
                              }`}
                            >
                              {cat.label}
                            </button>
                          ))}
                        </div>

                        {/* Dish Cards with REAL Photos */}
                        <div className="mt-3 space-y-2.5">
                          {(activeCategory === "todos" || activeCategory === "sandwiches") && (
                            <div className={`rounded-xl border p-2.5 ${currentTheme.cardBg}`}>
                              <div className="flex items-start gap-2.5">
                                <img
                                  src="/demo-mania/churrascos.jpg"
                                  alt="Churrasco Italiano"
                                  className="h-14 w-14 shrink-0 rounded-lg object-cover"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold truncate">
                                      Churrasco Italiano Artesanal
                                    </span>
                                    <span className="shrink-0 font-mono text-xs font-bold">
                                      {churrascoPrice}
                                    </span>
                                  </div>
                                  {churrascoPrice === "$7.990" && (
                                    <span className="inline-block mt-0.5 rounded bg-[#6EBF8B]/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#6EBF8B]">
                                      PRECIO ESPECIAL HOY
                                    </span>
                                  )}
                                  <p className={`mt-1 text-[11px] leading-snug ${currentTheme.muted}`}>
                                    Carne sellada a la plancha, palta hass molida y pan brioche tostado con papas.
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}

                          {(activeCategory === "todos" || activeCategory === "rolls") && (
                            <div
                              className={`rounded-xl border p-2.5 transition-opacity ${currentTheme.cardBg} ${
                                !rollsAvailable ? "opacity-55" : ""
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                <img
                                  src="/demo-mania/hand_rolls.jpg"
                                  alt="Hand Rolls Panko Crispy"
                                  className="h-14 w-14 shrink-0 rounded-lg object-cover"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold truncate">
                                      Hand Rolls Panko Crispy
                                    </span>
                                    <span className="shrink-0 font-mono text-xs font-bold">
                                      $4.490
                                    </span>
                                  </div>
                                  {!rollsAvailable && (
                                    <span className="inline-block mt-0.5 rounded bg-[#E06C65]/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#E06C65]">
                                      AGOTADO HOY
                                    </span>
                                  )}
                                  <p className={`mt-1 text-[11px] leading-snug ${currentTheme.muted}`}>
                                    Rellenos con pollo teriyaki, queso crema y palta en crocante panko.
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Footer inside phone */}
                      <div className="mt-4 pt-3 border-t border-current/15 flex items-center justify-between text-[11px]">
                        <span className={currentTheme.muted}>Cambio en 1 segundo</span>
                        <Link href={DEMO_MENU_URL} className="font-bold underline">
                          Abrir carta demo real ↗
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. EL FIN DEL PDF (Ruled Hospitality Section on Dark Walnut) */}
        <section id="por-que-no-pdf" className="border-b border-[#F4ECE2]/10 bg-[#1E1814] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E59866]">
                Experiencia en mesa
              </div>
              <h2
                className="mt-2 text-3xl sm:text-4xl font-normal text-[#F4ECE2] leading-tight"
                style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
              >
                Un PDF en Google Drive no es una carta digital. Es una traba para tus ventas.
              </h2>
              <p className="mt-3 text-base text-[#A99B8C] leading-relaxed">
                Cuando tu cliente escanea un QR en mesa y tiene que esperar que baje un archivo de 15 MB para pellizcar la pantalla buscando el precio de un trago, pide menos y tarda más en ordenar.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 border-t border-[#F4ECE2]/12">
              <div className="py-7 md:pr-8 border-b md:border-b-0 md:border-r border-[#F4ECE2]/12">
                <div className="font-mono text-[11px] font-bold uppercase text-[#E06C65]">
                  La fricción del PDF estático
                </div>
                <h3
                  className="mt-2 text-xl font-normal text-[#F4ECE2]"
                  style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                >
                  Zoom incómodo y precios viejos
                </h3>
                <p className="mt-2 text-sm text-[#A99B8C] leading-relaxed">
                  Cada alza de precios implica pedirle a un diseñador otro PDF, subirlo de nuevo y cruzar los dedos para que no cambie el link de las mesas.
                </p>
              </div>

              <div className="py-7 md:px-8 border-b md:border-b-0 md:border-r border-[#F4ECE2]/12">
                <div className="font-mono text-[11px] font-bold uppercase text-[#E59866]">
                  Lectura móvil nativa
                </div>
                <h3
                  className="mt-2 text-xl font-normal text-[#F4ECE2]"
                  style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                >
                  Diseñada para el pulgar y el apetito
                </h3>
                <p className="mt-2 text-sm text-[#A99B8C] leading-relaxed">
                  Fotos nítidas de tus platos, pestañas limpias por sección (Entradas, Fondos, Coctelería, Postres) y precios claros sin forzar la vista.
                </p>
              </div>

              <div className="py-7 md:pl-8">
                <div className="font-mono text-[11px] font-bold uppercase text-[#6EBF8B]">
                  Ticket promedio más alto
                </div>
                <h3
                  className="mt-2 text-xl font-normal text-[#F4ECE2]"
                  style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                >
                  Promociones arriba desde el segundo cero
                </h3>
                <p className="mt-2 text-sm text-[#A99B8C] leading-relaxed">
                  Destaca el menú de almuerzo o tus tablas para compartir apenas abren la carta, guiando el pedido hacia tus platos más rentables.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. INDEPENDENCIA + CATÁLOGO ÚNICO */}
        <section id="independencia" className="border-b border-[#F4ECE2]/10 bg-[#15110E] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-6 space-y-4">
                <span className="inline-block rounded-md border border-[#E59866]/30 bg-[#E59866]/10 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#E59866]">
                  Arquitectura Modular SocialPilot
                </span>
                <h2
                  className="text-3xl sm:text-4xl font-normal text-[#F4ECE2] leading-tight"
                  style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                >
                  Contrata solo Carta QR hoy. Si mañana creces, tus platos ya están listos para redes.
                </h2>
                <p className="text-sm sm:text-base text-[#A99B8C] leading-relaxed">
                  No te obligamos a pagar herramientas que aún no necesitas. Con el{" "}
                  <strong className="text-[#F4ECE2]">Plan Carta Digital ($14.990/mes)</strong> administras tu restaurante con total independencia.
                </p>
                <ul className="space-y-2.5 text-xs sm:text-sm text-[#D6CBC0]">
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono font-bold text-[#6EBF8B]">✓</span>
                    <span>
                      <strong className="text-[#F4ECE2]">Panel autónomo:</strong> creas categorías, subes fotos reales, fijas precios y editas promociones en vivo.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono font-bold text-[#6EBF8B]">✓</span>
                    <span>
                      <strong className="text-[#F4ECE2]">QR listo para imprimir:</strong> descarga en alta resolución para mesas, barras y delivery desde el día uno.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono font-bold text-[#6EBF8B]">✓</span>
                    <span>
                      <strong className="text-[#F4ECE2]">Cero doble trabajo:</strong> si después activas Marketing o Fideliza, toman tus platos sin digitar nada nuevo.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-6">
                <div className="rounded-2xl border border-[#F4ECE2]/12 bg-[#1E1814] p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-[#F4ECE2]/10 pb-3">
                    <span className="font-mono text-xs uppercase text-[#A99B8C]">
                      Un registro · Tres usos posibles
                    </span>
                    <span className="rounded bg-[#E59866]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#E59866]">
                      Catálogo Central
                    </span>
                  </div>

                  <div className="rounded-xl border border-[#F4ECE2]/10 bg-[#15110E] p-4 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase text-[#A99B8C]">
                        Plato registrado una vez
                      </span>
                      <p className="text-sm font-bold text-[#F4ECE2]">
                        Churrasco Italiano Artesanal · $8.990
                      </p>
                    </div>
                    <span className="rounded bg-[#6EBF8B]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#6EBF8B]">
                      Activo
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="rounded-xl border border-[#E59866] bg-[#27201B] p-3.5">
                      <span className="font-mono text-[10px] font-bold uppercase text-[#E59866]">
                        1. Carta QR
                      </span>
                      <p className="mt-1 font-bold text-[#F4ECE2]">Visible en tus mesas</p>
                      <p className="mt-0.5 text-[#A99B8C]">Con foto, descripción y precio en vivo.</p>
                    </div>
                    <div className="rounded-xl border border-[#F4ECE2]/10 bg-[#15110E] p-3.5">
                      <span className="font-mono text-[10px] font-bold uppercase text-[#A99B8C]">
                        2. Marketing
                      </span>
                      <p className="mt-1 font-bold text-[#F4ECE2]">Post en 1 clic</p>
                      <p className="mt-0.5 text-[#A99B8C]">Se transforma en afiche para Instagram.</p>
                    </div>
                    <div className="rounded-xl border border-[#F4ECE2]/10 bg-[#15110E] p-3.5">
                      <span className="font-mono text-[10px] font-bold uppercase text-[#A99B8C]">
                        3. Fideliza
                      </span>
                      <p className="mt-1 font-bold text-[#F4ECE2]">Como premio</p>
                      <p className="mt-0.5 text-[#A99B8C]">Premia a tus comensales frecuentes.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. RUBROS GASTRONÓMICOS */}
        <section id="rubros" className="border-b border-[#F4ECE2]/10 bg-[#1E1814] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E59866]">
                Adaptado a tu atención
              </div>
              <h2
                className="mt-2 text-3xl sm:text-4xl font-normal text-[#F4ECE2]"
                style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
              >
                Pensada para el ritmo real de la gastronomía.
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                {
                  type: "Restaurantes y Restobares",
                  title: "Rotación ágil en salón y terraza",
                  desc: "Tus comensales revisan entradas, fondos y carta de tragos apenas toman asiento, sin esperar a que desocupen una carta física.",
                },
                {
                  type: "Cafeterías y Pastelerías",
                  title: "Vitrina del día siempre fresca",
                  desc: "Enciende las tortas o sándwiches que salieron hoy del horno y oculta con un toque lo que se agotó en la tarde.",
                },
                {
                  type: "Locales con Retiro y Delivery",
                  title: "Link en bio, WhatsApp y empaques",
                  desc: "Comparte tu carta por Instagram o WhatsApp para que tus clientes revisen los valores vigentes antes de pedir.",
                },
              ].map((r) => (
                <div key={r.type} className="rounded-xl border border-[#F4ECE2]/12 bg-[#15110E] p-6">
                  <div className="font-mono text-[11px] font-semibold uppercase text-[#E59866]">
                    {r.type}
                  </div>
                  <h3
                    className="mt-2 text-lg font-normal text-[#F4ECE2]"
                    style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                  >
                    {r.title}
                  </h3>
                  <p className="mt-2 text-xs text-[#A99B8C] leading-relaxed">{r.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. PLANES Y PRECIOS (High-contrast Parchment Comparison) */}
        <section id="planes" className="border-b border-[#F4ECE2]/10 bg-[#15110E] py-20 lg:py-24">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E59866]">
                Tarifa fija sin comisiones por pedido
              </div>
              <h2
                className="mt-2 text-3xl sm:text-4xl font-normal text-[#F4ECE2]"
                style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
              >
                Elige solo tu Carta QR o suma el ecosistema completo.
              </h2>
            </div>

            {/* Operational FOMO + Assisted Setup Strip */}
            <div className="mt-8 rounded-2xl border border-[#E59866]/30 bg-[#1E1814] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
              <div className="space-y-1.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#A99B8C]">
                  Otro fin de semana con PDF o carta impresa
                </span>
                <p className="text-sm font-semibold text-[#F4ECE2]">
                  Cada cambio de insumo o plato agotado se traduce en mesas frustradas y reimpresiones perdidas.
                </p>
                <p className="text-xs text-[#A99B8C] leading-relaxed">
                  Mientras postergas el cambio, tus comensales siguen haciendo zoom a un PDF borroso o preguntando precios uno por uno.
                </p>
              </div>
              <div className="rounded-xl border border-[#E59866]/30 bg-[#15110E] p-4 space-y-1.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#E59866]">
                  Puesta en marcha asistida · Cupos semanales
                </span>
                <p className="text-xs text-[#F4ECE2] leading-relaxed">
                  Envíanos tu carta actual y la dejamos cargada en menos de <strong>48 horas</strong> sin costo extra (10 locales por semana). Si eliges <strong>Marketing Crecimiento</strong>, congelas -$10.000/mes y te llevas Carta QR + Fideliza incluidos.
                </p>
              </div>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 items-stretch">
              {/* Plan Carta Digital Independiente (Featured Dark Walnut + Copper) */}
              <div className="rounded-2xl border-2 border-[#E59866] bg-[#1E1814] p-7 flex flex-col justify-between relative">
                <div className="absolute -top-3 left-6 rounded-md bg-[#E59866] px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#15110E]">
                  Módulo Independiente
                </div>
                <div>
                  <span className="font-mono text-xs font-bold uppercase text-[#E59866]">
                    SocialPilot Carta QR
                  </span>
                  <h3
                    className="mt-2 text-2xl font-normal text-[#F4ECE2]"
                    style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                  >
                    Plan Carta Digital
                  </h3>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="font-mono text-4xl font-bold text-white">$14.990</span>
                    <span className="text-xs text-[#A99B8C]">CLP / mes</span>
                  </div>
                  <p className="mt-3 text-xs text-[#A99B8C] leading-relaxed">
                    Todo lo que necesitas para administrar y publicar la carta digital de tu restaurante, cafetería o bar sin contratar otros módulos.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs text-[#F4ECE2]">
                    <li>✓ <strong>Carta digital pública sin límite de visitas</strong></li>
                    <li>✓ Panel de categorías, platos, fotos reales y precios</li>
                    <li>✓ Promociones destacadas y apagado de platos agotados</li>
                    <li>✓ Generación y descarga de código QR imprimible</li>
                    <li>✓ Temas visuales adaptados para lectura en celular</li>
                    <li>✓ Enlace directo a WhatsApp para pedidos o reservas</li>
                  </ul>
                </div>
                <div className="mt-8 space-y-2">
                  <Link
                    href="/registro?module=qr&plan=carta_qr"
                    className="block w-full rounded-xl bg-[#D96B27] hover:bg-[#E57A35] py-3.5 text-center text-xs font-semibold text-white transition-colors"
                  >
                    Contratar solo Carta QR →
                  </Link>
                  <Link
                    href={DEMO_MENU_URL}
                    className="block w-full text-center text-xs font-semibold text-[#A99B8C] hover:text-[#F4ECE2] py-1"
                  >
                    Ver carta de ejemplo en vivo ↗
                  </Link>
                </div>
              </div>

              {/* Marketing Crecimiento (Parchment Contrast Card!) */}
              <div className="rounded-2xl border border-[#DFDAD0] bg-[#F4ECE2] text-[#15110E] p-7 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-xs font-bold uppercase text-[#B84318]">
                    Carta QR + Fideliza + Marketing
                  </span>
                  <h3
                    className="mt-2 text-2xl font-normal text-[#15110E]"
                    style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                  >
                    Marketing Crecimiento
                  </h3>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="font-mono text-xs text-stone-500 line-through">$99.990</span>
                    <span className="font-mono text-4xl font-bold text-[#15110E]">$89.990</span>
                    <span className="text-xs text-stone-600 font-medium">CLP / mes · Tarifa congelada</span>
                  </div>
                  <p className="mt-3 text-xs text-stone-700 leading-relaxed">
                    Usa los mismos platos de tu Carta QR para publicar todos los días en 4 redes y premiar la recurrencia de tus comensales.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs text-[#15110E] font-medium">
                    <li>✓ <strong>SocialPilot Carta QR completo incluido</strong></li>
                    <li>✓ <strong>Marketing Crecimiento:</strong> 30 posteos/mes en hasta 4 redes</li>
                    <li>✓ <strong>SocialPilot Fideliza:</strong> tarjetas de sellos digitales para tu local</li>
                    <li>✓ Un solo Catálogo Central sin cargar platos dos veces</li>
                    <li>✓ Soporte prioritario en puesta en marcha</li>
                  </ul>
                </div>
                <Link
                  href="/registro?module=qr&plan=crecimiento"
                  className="mt-8 block w-full rounded-xl bg-[#15110E] hover:bg-stone-800 py-3.5 text-center text-xs font-semibold text-[#F4ECE2] transition-colors"
                >
                  Activar los 3 módulos conectados →
                </Link>
              </div>
            </div>

            <div className="mt-8 text-center text-xs text-[#A99B8C]">
              ¿Prefieres sumar solo tarjetas de sellos en tu local? Activa el{" "}
              <Link
                href="/registro?module=qr&plan=qr_fideliza"
                className="font-semibold text-[#E59866] underline"
              >
                Combo Local Carta QR + Fideliza por $29.990 CLP/mes →
              </Link>
            </div>
          </div>
        </section>

        {/* 7. PREGUNTAS FRECUENTES + FINAL CTA */}
        <section id="faq" className="bg-[#1E1814] py-20 lg:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="text-center">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#A99B8C]">
                Dudas frecuentes
              </div>
              <h2
                className="mt-2 text-2xl sm:text-3xl font-normal text-[#F4ECE2]"
                style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
              >
                Respuestas claras antes de publicar tu carta
              </h2>
            </div>

            <div className="mt-10 border-t border-[#F4ECE2]/12">
              {FAQS_QR.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="border-b border-[#F4ECE2]/12">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-semibold text-[#F4ECE2] hover:text-[#E59866] transition-colors cursor-pointer"
                      aria-expanded={isOpen}
                    >
                      <span>{item.q}</span>
                      <span className="font-mono text-base text-[#E59866] shrink-0">
                        {isOpen ? "−" : "+"}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="pb-5 pr-8 text-xs sm:text-sm leading-relaxed text-[#A99B8C]">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Closing CTA */}
            <div className="mt-14 rounded-2xl border border-[#F4ECE2]/15 bg-[#15110E] p-7 sm:p-10 text-center">
              <h3
                className="text-xl sm:text-3xl font-normal text-[#F4ECE2]"
                style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
              >
                Publica hoy la carta digital de tu local y olvídate de los PDFs viejos.
              </h3>
              <p className="mx-auto mt-2.5 max-w-lg text-xs sm:text-sm text-[#A99B8C]">
                Crea tu cuenta, registra tus platos y descarga tu código QR listo para imprimir en tus mesas.
              </p>
              <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  href="/registro?module=qr&plan=carta_qr"
                  className="w-full sm:w-auto rounded-xl bg-[#D96B27] hover:bg-[#E57A35] px-6 py-3 text-xs font-semibold text-white transition-colors"
                >
                  Crear mi Carta QR ahora →
                </Link>
                <Link
                  href={DEMO_MENU_URL}
                  className="w-full sm:w-auto rounded-xl border border-[#F4ECE2]/20 bg-[#1E1814] hover:bg-[#27201B] px-6 py-3 text-xs font-semibold text-[#F4ECE2] transition-colors"
                >
                  Ver carta demo en vivo ↗
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <ProductEcosystemFooter
        currentVertical="menu"
        surface="dark"
        tagline="SocialPilot Carta QR entrega autonomía total a restaurantes, cafeterías y bares para gestionar sus platos, precios y promociones en tiempo real."
      />
    </div>
  );
}
