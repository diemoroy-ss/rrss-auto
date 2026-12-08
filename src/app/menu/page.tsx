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
    name: "Restobar",
    bg: "bg-[#15110E]",
    cardBg: "bg-[#211A16] border-[#F4ECE2]/12",
    text: "text-[#F4ECE2]",
    muted: "text-[#A99B8C]",
    accent: "bg-[#E59866] text-[#15110E]",
    badgeBg: "bg-[#E59866]/15 text-[#E59866]",
  },
  bistro: {
    name: "Bistró",
    bg: "bg-[#FAF6EF]",
    cardBg: "bg-white border-stone-200",
    text: "text-[#1E1714]",
    muted: "text-stone-500",
    accent: "bg-[#B84318] text-white",
    badgeBg: "bg-amber-100 text-amber-900",
  },
  cafeteria: {
    name: "Cafetería",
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
    q: "¿Puedo contratar solo Carta QR sin Marketing ni Fideliza?",
    a: "Sí. Por $14.990 al mes tienes acceso completo a tu panel para armar categorías, subir fotos de platos, cambiar precios, destacar promociones del día y descargar tu código QR listo para imprimir.",
  },
  {
    q: "Si cambio un precio o agrego un plato, ¿tengo que volver a imprimir los QR de las mesas?",
    a: "Nunca. El código QR de tus mesas apunta siempre a tu carta en vivo. Si subes un valor o cambias una foto desde tu teléfono, todas las mesas ven el ajuste al segundo.",
  },
  {
    q: "¿Qué pasa si más adelante quiero usar mis platos en redes o en Fideliza?",
    a: "Tus platos se guardan en el Catálogo Central de SocialPilot. Si algún día activas Marketing o Fideliza, ya están cargados con sus fotos y precios sin tener que digitarlos de nuevo.",
  },
  {
    q: "¿Mis comensales necesitan bajar alguna aplicación?",
    a: "No. Apuntan la cámara al código QR de la mesa y la carta abre de inmediato en el navegador del celular, pensada para cargar rápido incluso cuando hay poca señal.",
  },
  {
    q: "¿Puedo apagar un plato si se agota en medio del turno?",
    a: "Sí. Desde tu teléfono lo marcas como agotado en 5 segundos para que nadie pida algo que ya no queda en cocina, y al día siguiente lo vuelves a encender con un toque.",
  },
];

export default function CartaQrLandingPage() {
  const [churrascoPrice, setChurrascoPrice] = useState<"$8.990" | "$7.990">("$8.990");
  const [promoActive, setPromoActive] = useState<boolean>(true);
  const [rollsAvailable, setRollsAvailable] = useState<boolean>(true);
  const [selectedTheme, setSelectedTheme] = useState<MenuThemeKey>("nocturno");
  const [activeCategory, setActiveCategory] = useState<"todos" | "sandwiches" | "rolls">("todos");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const currentTheme = MENU_THEMES[selectedTheme];

  return (
    <div
      className="theme-spore min-h-screen bg-[var(--paper)] text-[var(--ink)] selection:bg-[#E59866]/25 selection:text-[var(--ink)] overflow-x-clip"
      style={{ fontFamily: "var(--font-instrument-sans), sans-serif" }}
    >
      {/* 1. Barra del ecosistema (Oscura cálida) */}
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
          label: "Abrir carta demo",
          href: DEMO_MENU_URL,
        }}
        navItems={[
          { label: "En vivo", href: "#simulador" },
          { label: "Sin PDFs", href: "#por-que-no-pdf" },
          { label: "Catálogo único", href: "#independencia" },
          { label: "Planes", href: "#planes" },
          { label: "Preguntas", href: "#faq" },
        ]}
      />

      <main>
        {/* 2. HERO UNIFICADO: Propuesta + Controles de cocina + Teléfono en vivo en un solo golpe de vista */}
        <section id="simulador" className="border-b border-[#F4ECE2]/10 pt-10 pb-20 lg:pt-14 lg:pb-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
              {/* Izquierda (7 cols): Titular editorial + CTAs + Libro de controles en vivo */}
              <div className="lg:col-span-7 space-y-8 lg:pt-2">
                <div className="space-y-5">
                  <h1
                    className="text-4xl sm:text-5xl lg:text-[52px] font-normal tracking-tight text-[var(--ink)] leading-[1.07]"
                    style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                  >
                    Cambia un precio en cocina y{" "}
                    <span className="underline decoration-[var(--accent)] decoration-2 underline-offset-8">
                      se actualiza en todas tus mesas.
                    </span>
                  </h1>

                  <p className="max-w-xl text-base sm:text-lg leading-relaxed text-[var(--muted)]">
                    Deja atrás los PDFs borrosos que obligan a hacer zoom con luz tenue. Tu carta abre al instante en el celular, sin apps, sin comisiones por pedido y sin volver a imprimir un código QR.
                  </p>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                    <Link
                      href="/registro?module=qr&plan=carta_qr"
                      className="inline-flex items-center justify-center rounded-xl bg-[#D96B27] hover:bg-[#E57A35] px-6 py-3.5 text-sm font-semibold text-white transition-colors"
                    >
                      Crear mi Carta QR ($14.990/mes)
                    </Link>
                    <Link
                      href={DEMO_MENU_URL}
                      className="inline-flex items-center justify-center rounded-xl border border-[#F4ECE2]/20 bg-[var(--well)] hover:bg-[var(--card)] px-5 py-3.5 text-sm font-semibold text-[var(--ink)] transition-colors"
                    >
                      Ver carta real en vivo
                    </Link>
                  </div>
                </div>

                {/* Controles de cocina con divisores limpios de 1px (sin 4 cajas anidadas) */}
                <div className="border-t border-[#F4ECE2]/15 pt-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                    <p className="text-sm font-semibold text-[var(--ink)]">
                      Pruébalo aquí: toca un ajuste y mira el teléfono al lado.
                    </p>
                    <span className="font-mono text-[11px] text-[#6EBF8B]">
                      Sincronización en vivo
                    </span>
                  </div>

                  <div className="divide-y divide-[#F4ECE2]/10 border-y border-[#F4ECE2]/10">
                    {/* Ajuste 1: Precio */}
                    <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[var(--ink)]">
                          Churrasco Italiano Artesanal
                        </p>
                        <p className="text-xs text-[var(--muted)]">
                          Cambia el precio para almuerzo o fin de semana
                        </p>
                      </div>
                      <div className="inline-flex rounded-lg border border-[#F4ECE2]/15 bg-[var(--well)] p-0.5">
                        {(["$8.990", "$7.990"] as const).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setChurrascoPrice(p)}
                            className={`rounded-md px-3 py-1 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                              churrascoPrice === p
                                ? "bg-[#D96B27] text-white"
                                : "text-[var(--muted)] hover:text-[var(--ink)]"
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Ajuste 2: Promoción */}
                    <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[var(--ink)]">
                          Promo destacada: 4 Hand Rolls ($10.000)
                        </p>
                        <p className="text-xs text-[var(--muted)]">
                          Enciéndela arriba de la carta apenas parte el turno
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPromoActive((prev) => !prev)}
                        className={`rounded-lg px-3.5 py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                          promoActive
                            ? "bg-[#6EBF8B] text-[#15110E]"
                            : "bg-[var(--well)] border border-[#F4ECE2]/15 text-[var(--muted)]"
                        }`}
                      >
                        {promoActive ? "Visible" : "Oculta"}
                      </button>
                    </div>

                    {/* Ajuste 3: Stock en cocina */}
                    <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[var(--ink)]">
                          Stock de Hand Rolls Panko
                        </p>
                        <p className="text-xs text-[var(--muted)]">
                          Márcalo agotado un viernes a las 22:00 en un toque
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
                        {rollsAvailable ? "Disponible" : "Agotado"}
                      </button>
                    </div>

                    {/* Ajuste 4: Estilo de la carta */}
                    <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[var(--ink)]">
                          Ambiente visual en mesa
                        </p>
                        <p className="text-xs text-[var(--muted)]">
                          Adapta la carta al estilo de tu local
                        </p>
                      </div>
                      <div className="inline-flex gap-1.5">
                        {(Object.keys(MENU_THEMES) as MenuThemeKey[]).map((tKey) => (
                          <button
                            key={tKey}
                            type="button"
                            onClick={() => setSelectedTheme(tKey)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                              selectedTheme === tKey
                                ? "border-[var(--accent)] bg-[var(--accent)] text-[#15110E]"
                                : "border-[#F4ECE2]/15 bg-[var(--well)] text-[var(--muted)] hover:text-[var(--ink)]"
                            }`}
                          >
                            {MENU_THEMES[tKey].name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Derecha (5 cols): Teléfono del comensal en vivo */}
              <div className="lg:col-span-5 flex justify-center lg:justify-end">
                <div className="w-full max-w-[370px] rounded-[34px] border-[6px] border-[#0C0907] bg-[#0C0907] shadow-2xl overflow-hidden ring-1 ring-[#F4ECE2]/15">
                  <div className="bg-[#0C0907] px-4 py-2 flex items-center justify-between text-[11px] font-mono text-[var(--muted)]">
                    <span>Mesa 04</span>
                    <span className="text-[#6EBF8B]">En vivo</span>
                  </div>

                  <div className={`${currentTheme.bg} ${currentTheme.text} p-4 min-h-[480px] flex flex-col justify-between`}>
                    <div>
                      <div className="flex items-center justify-between border-b border-current/15 pb-3">
                        <div>
                          <div
                            className="text-lg font-bold leading-tight"
                            style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                          >
                            Restobar Manía
                          </div>
                          <div className={`text-[11px] ${currentTheme.muted}`}>
                            Cocina artesanal y terraza · Abierto
                          </div>
                        </div>
                        <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${currentTheme.badgeBg}`}>
                          QR activo
                        </span>
                      </div>

                      {promoActive && (
                        <div className="mt-3 rounded-xl bg-[#D96B27] p-3 text-white">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                              Promoción del día
                            </span>
                            <span className="rounded bg-black/20 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                              $10.000
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-semibold">
                            4 Hand Rolls Panko (Pollo, Queso y Palta)
                          </p>
                        </div>
                      )}

                      <div className="mt-3 flex gap-1.5 overflow-x-auto no-scrollbar py-1">
                        {(
                          [
                            { id: "todos", label: "Todo" },
                            { id: "sandwiches", label: "Sándwiches" },
                            { id: "rolls", label: "Sushi y Rolls" },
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

                      <div className="mt-3 space-y-2.5">
                        {(activeCategory === "todos" || activeCategory === "sandwiches") && (
                          <div className={`rounded-xl border p-2.5 ${currentTheme.cardBg}`}>
                            <div className="flex items-start gap-2.5">
                              <img
                                src="/demo-mania/churrascos.jpg"
                                alt="Churrasco Italiano Artesanal"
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
                                    PRECIO HOY
                                  </span>
                                )}
                                <p className={`mt-1 text-[11px] leading-snug ${currentTheme.muted}`}>
                                  Carne a la plancha, palta hass molida y pan brioche tostado con papas.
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
                                  Pollo teriyaki, queso crema y palta en crocante panko.
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-current/15 flex items-center justify-between text-[11px]">
                      <span className={currentTheme.muted}>Actualizado al instante</span>
                      <Link href={DEMO_MENU_URL} className="font-bold underline">
                        Abrir carta completa
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. POR QUÉ DEJAR EL PDF (Fotografía real + 3 puntos concretos de salón) */}
        <section id="por-que-no-pdf" className="border-b border-[#F4ECE2]/10 bg-[var(--well)] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-3">
                <h2
                  className="text-3xl sm:text-4xl font-normal text-[var(--ink)] leading-tight"
                  style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                >
                  Un PDF colgado en Drive hace esperar a la mesa y frena el pedido.
                </h2>
                <p className="text-base text-[var(--muted)] leading-relaxed">
                  Cuando tu cliente tiene que descargar un archivo de 15 MB y pellizcar la pantalla para ver cuánto cuesta un trago, pide lo mínimo y se demora el doble en ordenar.
                </p>
              </div>
              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-xl border border-[#F4ECE2]/12 aspect-[16/9]">
                  <img
                    src="/demo-mania/churrascos.jpg"
                    alt="Churrascos artesanales servidos en tabla de madera en Restobar Manía"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 border-t border-[#F4ECE2]/12">
              <div className="py-7 md:pr-8 border-b md:border-b-0 md:border-r border-[#F4ECE2]/12">
                <span className="font-mono text-xs font-semibold text-[#E06C65]">01</span>
                <h3
                  className="mt-2 text-xl font-normal text-[var(--ink)]"
                  style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                >
                  Sin pedirle cambios a nadie
                </h3>
                <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                  Cuando sube un insumo no tienes que esperar a que un diseñador arme otro PDF ni preocuparte por si cambió el enlace de las mesas.
                </p>
              </div>

              <div className="py-7 md:px-8 border-b md:border-b-0 md:border-r border-[#F4ECE2]/12">
                <span className="font-mono text-xs font-semibold text-[var(--accent)]">02</span>
                <h3
                  className="mt-2 text-xl font-normal text-[var(--ink)]"
                  style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                >
                  Fotos claras y lectura cómoda
                </h3>
                <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                  Secciones limpias para Entradas, Fondos, Coctelería y Postres que se leen bien con una mano y con la luz baja del salón.
                </p>
              </div>

              <div className="py-7 md:pl-8">
                <span className="font-mono text-xs font-semibold text-[#6EBF8B]">03</span>
                <h3
                  className="mt-2 text-xl font-normal text-[var(--ink)]"
                  style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                >
                  Tus promos siempre primero
                </h3>
                <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                  Muestra el menú de almuerzo o tus tablas para compartir apenas abren la carta, empujando los platos con mejor margen.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. INDEPENDENCIA + CATÁLOGO CENTRAL (Una sola superficie limpia) */}
        <section id="independencia" className="border-b border-[#F4ECE2]/10 bg-[var(--paper)] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-6 space-y-5">
                <h2
                  className="text-3xl sm:text-4xl font-normal text-[var(--ink)] leading-tight"
                  style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                >
                  Parte solo con tu Carta QR. Si después sumas redes, tus platos ya están cargados.
                </h2>
                <p className="text-sm sm:text-base text-[var(--muted)] leading-relaxed">
                  Con el <strong className="text-[var(--ink)]">Plan Carta Digital ($14.990/mes)</strong> manejas tu menú con total autonomía, sin pagar módulos que hoy no necesitas.
                </p>
                <ul className="space-y-3 text-sm text-[#D6CBC0]">
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono font-bold text-[#6EBF8B] shrink-0">✓</span>
                    <span>
                      <strong className="text-[var(--ink)]">Panel propio:</strong> ordenas categorías, subes fotos, ajustas valores y enciendes promos desde el teléfono.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono font-bold text-[#6EBF8B] shrink-0">✓</span>
                    <span>
                      <strong className="text-[var(--ink)]">QR descargable:</strong> archivo listo para imprimir en mesas, barras y bolsas de delivery desde el primer día.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono font-bold text-[#6EBF8B] shrink-0">✓</span>
                    <span>
                      <strong className="text-[var(--ink)]">Un solo registro:</strong> si luego activas Marketing o Fideliza, leen los mismos platos sin escribir nada dos veces.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-6">
                <div className="rounded-2xl border border-[#F4ECE2]/12 bg-[var(--well)] p-6 sm:p-7">
                  <div className="flex items-center justify-between border-b border-[#F4ECE2]/10 pb-4">
                    <div>
                      <p className="text-xs text-[var(--muted)]">Catálogo Central compartido</p>
                      <p className="text-base font-bold text-[var(--ink)] mt-0.5">
                        Churrasco Italiano Artesanal · $8.990
                      </p>
                    </div>
                    <span className="rounded bg-[#6EBF8B]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#6EBF8B]">
                      Activo
                    </span>
                  </div>

                  <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-5 text-xs">
                    <div className="border-t-2 border-[var(--accent)] pt-3">
                      <span className="font-mono text-[11px] font-bold text-[var(--accent)]">
                        Carta QR
                      </span>
                      <p className="mt-1 font-semibold text-[var(--ink)]">En tus mesas</p>
                      <p className="mt-0.5 text-[var(--muted)] leading-relaxed">
                        Visible con foto, descripción y precio del día.
                      </p>
                    </div>
                    <div className="border-t border-[#F4ECE2]/20 pt-3">
                      <span className="font-mono text-[11px] font-bold text-[var(--muted)]">
                        Marketing
                      </span>
                      <p className="mt-1 font-semibold text-[var(--ink)]">Afiche en 1 clic</p>
                      <p className="mt-0.5 text-[var(--muted)] leading-relaxed">
                        Nuestros agentes lo convierten en post para Instagram.
                      </p>
                    </div>
                    <div className="border-t border-[#F4ECE2]/20 pt-3">
                      <span className="font-mono text-[11px] font-bold text-[var(--muted)]">
                        Fideliza
                      </span>
                      <p className="mt-1 font-semibold text-[var(--ink)]">Premio en caja</p>
                      <p className="mt-0.5 text-[var(--muted)] leading-relaxed">
                        Disponible como recompensa para clientes frecuentes.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. RUBROS GASTRONÓMICOS */}
        <section id="rubros" className="border-b border-[#F4ECE2]/10 bg-[var(--well)] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2
                className="text-3xl sm:text-4xl font-normal text-[var(--ink)]"
                style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
              >
                Hecha para el ritmo real de cocina y salón.
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
              {[
                {
                  type: "Restaurantes y restobares",
                  title: "Mesas que ordenan más rápido",
                  desc: "Tus comensales ven entradas, fondos y coctelería apenas se sientan, sin esperar que el garzón desocupe una carta impresa.",
                },
                {
                  type: "Cafeterías y pastelerías",
                  title: "Vitrina siempre al día",
                  desc: "Muestra las tortas o sándwiches que salieron hoy del horno y esconde en un toque lo que se vendió completo en la tarde.",
                },
                {
                  type: "Retiro en local y delivery",
                  title: "Un mismo link para WhatsApp e Instagram",
                  desc: "Pega tu enlace en el perfil o respóndelo por WhatsApp para que el cliente revise los precios vigentes antes de pedir.",
                },
              ].map((r) => (
                <div key={r.type} className="border-t border-[#F4ECE2]/20 pt-5">
                  <div className="text-xs font-semibold text-[var(--accent)]">
                    {r.type}
                  </div>
                  <h3
                    className="mt-2 text-lg font-normal text-[var(--ink)]"
                    style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                  >
                    {r.title}
                  </h3>
                  <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">{r.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. PLANES Y PRECIOS (Contraste oscuro vs pergamino, sin FOMO artificial) */}
        <section id="planes" className="border-b border-[#F4ECE2]/10 bg-[var(--paper)] py-20 lg:py-24">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2
                className="text-3xl sm:text-4xl font-normal text-[var(--ink)]"
                style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
              >
                Contrata solo tu Carta QR o suma los tres módulos.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[var(--muted)]">
                Sin comisiones por pedido ni contratos. Si nos pasas tu carta actual, te ayudamos a dejarla cargada para que partas rápido.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 items-stretch">
              {/* Plan Carta Digital Independiente */}
              <div className="rounded-2xl border-2 border-[var(--accent)] bg-[var(--well)] p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--accent)]">
                      SocialPilot Carta QR
                    </span>
                    <span className="rounded bg-[var(--accent)] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#15110E]">
                      Módulo independiente
                    </span>
                  </div>
                  <h3
                    className="mt-2 text-2xl font-normal text-[var(--ink)]"
                    style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                  >
                    Plan Carta Digital
                  </h3>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="font-mono text-4xl font-bold text-white">$14.990</span>
                    <span className="text-xs text-[var(--muted)]">CLP / mes</span>
                  </div>
                  <p className="mt-3 text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
                    Para administrar y publicar la carta de tu restaurante, café o bar sin contratar nada adicional.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-[var(--ink)]">
                    {[
                      "Carta digital pública sin límite de visitas ni escaneos",
                      "Categorías, platos, fotos y precios editables al instante",
                      "Promociones destacadas y apagado rápido de agotados",
                      "Código QR descargable en alta resolución para mesas",
                      "Temas visuales claros y oscuros para celular",
                      "Botón directo a WhatsApp para pedidos o reservas",
                    ].map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <span className="font-mono font-bold text-[var(--accent)] shrink-0">✓</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-8 space-y-2.5">
                  <Link
                    href="/registro?module=qr&plan=carta_qr"
                    className="block w-full rounded-xl bg-[#D96B27] hover:bg-[#E57A35] py-3.5 text-center text-xs font-semibold text-white transition-colors"
                  >
                    Contratar solo Carta QR
                  </Link>
                  <Link
                    href={DEMO_MENU_URL}
                    className="block w-full text-center text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)] transition-colors py-1"
                  >
                    Ver carta de ejemplo
                  </Link>
                </div>
              </div>

              {/* Marketing Crecimiento (Tarjeta pergamino de alto contraste) */}
              <div className="rounded-2xl border border-[#DFDAD0] bg-[#F4ECE2] text-[#15110E] p-7 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold text-[#B84318]">
                    Carta QR + Fideliza + Redes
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
                    <span className="text-xs text-stone-600 font-medium">CLP / mes</span>
                  </div>
                  <p className="mt-3 text-xs sm:text-sm text-stone-700 leading-relaxed">
                    Usa los platos de tu Carta QR para publicar todos los días en 4 redes y premiar a quienes vuelven a tu local.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-[#15110E] font-medium">
                    {[
                      "SocialPilot Carta QR completo incluido",
                      "30 publicaciones al mes en hasta 4 redes sociales",
                      "SocialPilot Fideliza con tarjetas de sellos digitales",
                      "Un solo Catálogo Central sin cargar platos dos veces",
                      "Acompañamiento en la puesta en marcha inicial",
                    ].map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <span className="font-mono font-bold text-[#B84318] shrink-0">✓</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  href="/registro?module=qr&plan=crecimiento"
                  className="mt-8 block w-full rounded-xl bg-[#15110E] hover:bg-stone-800 py-3.5 text-center text-xs font-semibold text-[#F4ECE2] transition-colors"
                >
                  Activar los 3 módulos conectados
                </Link>
              </div>
            </div>

            <div className="mt-8 text-xs sm:text-sm text-[var(--muted)]">
              ¿Prefieres sumar solo tarjetas de sellos para tu salón? Revisa el{" "}
              <Link
                href="/registro?module=qr&plan=qr_fideliza"
                className="font-semibold text-[var(--accent)] underline"
              >
                Combo Local Carta QR + Fideliza por $29.990/mes
              </Link>
              .
            </div>
          </div>
        </section>

        {/* 7. FAQ + CIERRE DIRECTO */}
        <section id="faq" className="bg-[var(--well)] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 items-start">
              <div className="lg:col-span-5 space-y-4">
                <h2
                  className="text-3xl sm:text-4xl font-normal text-[var(--ink)] leading-tight"
                  style={{ fontFamily: "var(--font-young-serif), Georgia, serif" }}
                >
                  Publica tu carta hoy y olvídate de reimprimir QR.
                </h2>
                <p className="text-sm text-[var(--muted)] leading-relaxed">
                  Creas tu cuenta, subes tus categorías y descargas los códigos listos para tus mesas en pocos minutos.
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Link
                    href="/registro?module=qr&plan=carta_qr"
                    className="rounded-xl bg-[#D96B27] hover:bg-[#E57A35] px-5 py-3 text-xs font-semibold text-white transition-colors"
                  >
                    Crear mi Carta QR ahora
                  </Link>
                  <Link
                    href={DEMO_MENU_URL}
                    className="rounded-xl border border-[#F4ECE2]/20 bg-[var(--paper)] hover:bg-[var(--card)] px-5 py-3 text-xs font-semibold text-[var(--ink)] transition-colors"
                  >
                    Ver carta demo
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 border-t border-[#F4ECE2]/12">
                {FAQS_QR.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.q} className="border-b border-[#F4ECE2]/12">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="flex w-full items-center justify-between gap-4 py-5 text-left text-sm sm:text-base font-semibold text-[var(--ink)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                        aria-expanded={isOpen}
                      >
                        <span>{item.q}</span>
                        <span className="font-mono text-base text-[var(--accent)] shrink-0">
                          {isOpen ? "−" : "+"}
                        </span>
                      </button>
                      {isOpen && (
                        <div className="pb-5 pr-8 text-sm leading-relaxed text-[var(--muted)]">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      <ProductEcosystemFooter
        currentVertical="menu"
        surface="dark"
        tagline="Tu carta digital siempre actualizada para mesas, retiro y delivery, editable desde el celular en segundos."
      />
    </div>
  );
}
