"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import SocialPilotLogo from "../../components/SocialPilotLogo";

type MenuStyleId = "capsula" | "stripe" | "editorial" | "contextual";

interface ProductOption {
  id: "marketing" | "menu" | "fideliza";
  name: string;
  tagline: string;
  badge: string;
  color: string;
  dotBg: string;
  href: string;
}

const PRODUCTS: ProductOption[] = [
  {
    id: "marketing",
    name: "SocialPilot Marketing",
    tagline: "Creación y programación de contenido para redes",
    badge: "Contenido",
    color: "#D9381E",
    dotBg: "bg-[#D9381E]",
    href: "/marketing",
  },
  {
    id: "menu",
    name: "SocialPilot Carta QR",
    tagline: "Menú interactivo y cambios de precio en tiempo real",
    badge: "Carta QR",
    color: "#B84318",
    dotBg: "bg-[#B84318]",
    href: "/menu",
  },
  {
    id: "fideliza",
    name: "SocialPilot Fideliza",
    tagline: "Club de sellos digitales y retención de clientes",
    badge: "Fideliza",
    color: "#0A6B48",
    dotBg: "bg-[#0A6B48]",
    href: "/fideliza",
  },
];

export default function MaquetaMenuPage() {
  const [activeStyle, setActiveStyle] = useState<MenuStyleId>("capsula");
  const [currentProduct, setCurrentProduct] = useState<ProductOption>(PRODUCTS[1]); // Default Carta QR
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClick = () => setDropdownOpen(false);
    if (dropdownOpen) {
      window.addEventListener("click", handleClick);
      return () => window.removeEventListener("click", handleClick);
    }
  }, [dropdownOpen]);

  const navLinks = [
    { label: "Simulador", href: "#simulador" },
    { label: "Ventajas", href: "#ventajas" },
    { label: "Planes", href: "#planes" },
    { label: "Preguntas", href: "#faq" },
  ];

  return (
    <div className="min-h-screen bg-[#F9F6F0] text-[#1E1A17] selection:bg-[#B84318]/15 selection:text-[#B84318] overflow-x-clip pb-24">
      
      {/* ========================================================= */}
      {/* BARRA FLOTANTE FIJA PARA PROBAR Y COMPARAR LOS 4 ESTILOS */}
      {/* ========================================================= */}
      <aside className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-full max-w-2xl px-4 pointer-events-none">
        <div className="pointer-events-auto rounded-2xl bg-stone-950/90 text-white p-2.5 shadow-2xl backdrop-blur-md border border-stone-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 pl-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-semibold text-stone-200">Prueba los 4 estilos:</span>
          </div>

          <div className="flex items-center gap-1 bg-stone-900 rounded-xl p-1 border border-stone-800">
            {[
              { id: "capsula", label: "1. Cápsula Flotante", badge: "Linear" },
              { id: "stripe", label: "2. Barra Switcher", badge: "Stripe" },
              { id: "editorial", label: "3. Editorial", badge: "Hallmark" },
              { id: "contextual", label: "4. Pestañas Hero", badge: "Dock" },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  setActiveStyle(st.id as MenuStyleId);
                  setDropdownOpen(false);
                }}
                className={`rounded-lg px-2.5 py-1.5 font-medium transition-colors cursor-pointer ${
                  activeStyle === st.id
                    ? "bg-white text-stone-950 shadow-xs font-semibold"
                    : "text-stone-400 hover:text-white"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* ========================================================= */}
      {/* RENDERIZADO DEL ESTILO DE MENÚ ACTIVO */}
      {/* ========================================================= */}

      {/* --------------------------------------------------------- */}
      {/* ESTILO 1: LA CÁPSULA FLOTANTE (ESTILO LINEAR / RAYCAST) */}
      {/* --------------------------------------------------------- */}
      {activeStyle === "capsula" && (
        <header className="sticky top-4 z-40 px-4 sm:px-6">
          <div
            className={`mx-auto max-w-5xl rounded-full border border-stone-300/80 bg-white/90 backdrop-blur-md px-4 sm:px-6 py-2.5 shadow-[0_8px_30px_rgb(0,0,0,0.06)] transition-all duration-200 ${
              scrolled ? "shadow-md bg-white/95" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-4">
              
              {/* Left: Brand + Small Product Pill */}
              <div className="flex items-center gap-3 shrink-0">
                <Link href="/" className="flex items-center focus:outline-none">
                  <SocialPilotLogo height={28} width={130} variant="light" priority />
                </Link>
                <span className="text-stone-300 font-light select-none">/</span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider"
                  style={{ backgroundColor: `${currentProduct.color}15`, color: currentProduct.color }}
                >
                  {currentProduct.badge}
                </span>
              </div>

              {/* Center: Simplified Clean Nav Links */}
              <nav className="hidden md:flex items-center gap-6">
                {navLinks.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="text-xs font-medium text-stone-600 hover:text-stone-950 transition-colors"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>

              {/* Right: Actions */}
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href="/login"
                  className="hidden sm:inline-flex text-xs font-medium text-stone-600 hover:text-stone-950 px-2 py-1"
                >
                  Ingresar
                </a>
                <Link
                  href="/registro?module=qr&plan=carta_qr"
                  className="rounded-full px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
                  style={{ backgroundColor: currentProduct.color }}
                >
                  Crear Carta QR →
                </Link>
              </div>

            </div>
          </div>
        </header>
      )}

      {/* --------------------------------------------------------- */}
      {/* ESTILO 2: BARRA ÚNICA CON DROPDOWN TIPO STRIPE / VERCEL */}
      {/* --------------------------------------------------------- */}
      {activeStyle === "stripe" && (
        <header className="sticky top-0 z-40 border-b border-stone-200/90 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
            
            {/* Left: Brand + Interactive Dropdown Switcher */}
            <div className="flex items-center gap-3 relative">
              <Link href="/" className="flex items-center focus:outline-none">
                <SocialPilotLogo height={30} width={140} variant="light" priority />
              </Link>

              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDropdownOpen((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-800 transition-colors cursor-pointer"
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: currentProduct.color }} />
                  <span>{currentProduct.badge}</span>
                  <svg
                    className={`h-3 w-3 text-stone-500 transition-transform ${dropdownOpen ? "rotate-180" : ""}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Dropdown Menu */}
                {dropdownOpen && (
                  <div className="absolute left-0 mt-2 w-72 rounded-2xl border border-stone-200 bg-white p-2 shadow-xl z-50">
                    <div className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-stone-400">
                      Cambiar de Módulo:
                    </div>
                    {PRODUCTS.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => {
                          setCurrentProduct(prod);
                          setDropdownOpen(false);
                        }}
                        className={`w-full flex items-start gap-2.5 rounded-xl p-2.5 text-left transition-colors cursor-pointer ${
                          currentProduct.id === prod.id ? "bg-stone-100" : "hover:bg-stone-50"
                        }`}
                      >
                        <span className="mt-1 h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: prod.color }} />
                        <div>
                          <div className="text-xs font-bold text-stone-900">{prod.name}</div>
                          <div className="text-[11px] text-stone-500 leading-snug">{prod.tagline}</div>
                        </div>
                      </button>
                    ))}
                    <div className="mt-1 pt-1.5 border-t border-stone-100 px-2 flex justify-between text-[11px]">
                      <Link href="/" className="text-stone-500 hover:text-stone-900 font-medium">
                        Ver Ecosistema Completo ↗
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Center: Clean Nav Links */}
            <nav className="hidden md:flex items-center gap-6">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="text-xs font-medium text-stone-600 hover:text-stone-950 transition-colors"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            {/* Right: Secondary + Primary CTAs */}
            <div className="flex items-center gap-3">
              <a href="/login" className="hidden sm:inline-block text-xs font-semibold text-stone-600 hover:text-stone-950">
                Iniciar sesión
              </a>
              <Link
                href="/registro?module=qr&plan=carta_qr"
                className="rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition-colors"
                style={{ backgroundColor: currentProduct.color }}
              >
                Probar gratis
              </Link>
            </div>

          </div>
        </header>
      )}

      {/* --------------------------------------------------------- */}
      {/* ESTILO 3: MASTHEAD EDITORIAL ASIMÉTRICO (HALLMARK PURO) */}
      {/* --------------------------------------------------------- */}
      {activeStyle === "editorial" && (
        <header className="border-b border-stone-300/60 bg-transparent px-4 sm:px-8 py-5">
          <div className="mx-auto max-w-6xl flex items-center justify-between gap-6">
            
            {/* Left: Asymmetric Typographic Lockup */}
            <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3">
              <Link href="/" className="focus:outline-none">
                <SocialPilotLogo height={32} width={145} variant="light" priority />
              </Link>
              <span className="text-[11px] font-serif italic text-stone-500">
                Carta gastronómica interactiva y en vivo
              </span>
            </div>

            {/* Right: Restrained, elegant utility links */}
            <div className="flex items-center gap-5 text-xs font-medium text-stone-700">
              <div className="hidden sm:flex items-center gap-5">
                <a href="#simulador" className="hover:text-stone-950">Simulador</a>
                <a href="#planes" className="hover:text-stone-950">Planes ($14.990)</a>
                <a href="#faq" className="hover:text-stone-950">Preguntas</a>
              </div>
              <span className="hidden sm:inline-block text-stone-300 font-light">|</span>
              <Link
                href="/registro?module=qr&plan=carta_qr"
                className="rounded-md border border-stone-900 bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 transition-colors"
              >
                Crear Carta
              </Link>
            </div>

          </div>
        </header>
      )}

      {/* --------------------------------------------------------- */}
      {/* ESTILO 4: CABECERA MINI + PESTAÑAS DOCK EN EL CONTENIDO */}
      {/* --------------------------------------------------------- */}
      {activeStyle === "contextual" && (
        <>
          <header className="border-b border-stone-200/60 bg-white/80 backdrop-blur-xs px-4 sm:px-6 py-2.5">
            <div className="mx-auto max-w-6xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SocialPilotLogo height={28} width={130} variant="light" priority />
              </div>
              <div className="flex items-center gap-3 text-xs">
                <a href="/login" className="text-stone-600 hover:text-stone-900 font-medium">
                  Ingresar al panel
                </a>
                <Link
                  href="/registro?module=qr&plan=carta_qr"
                  className="rounded-lg bg-[#B84318] px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  Probar Carta QR
                </Link>
              </div>
            </div>
          </header>

          {/* Sub-navbar dock contextual justo antes del Hero */}
          <div className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#F9F6F0]/95 backdrop-blur-md py-2 px-4">
            <div className="mx-auto max-w-6xl flex items-center justify-between">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
                {[
                  { id: "simulador", label: "⚡ Simulador en Mesa" },
                  { id: "ventajas", label: "El Fin del PDF" },
                  { id: "planes", label: "Tarifas ($14.990)" },
                  { id: "faq", label: "Dudas Frecuentes" },
                ].map((tb) => (
                  <a
                    key={tb.id}
                    href={`#${tb.id}`}
                    className="whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium text-stone-600 hover:bg-stone-200/70 hover:text-stone-950 transition-colors"
                  >
                    {tb.label}
                  </a>
                ))}
              </div>
              <span className="hidden sm:inline-block font-mono text-[11px] text-stone-500">
                Módulo Independiente
              </span>
            </div>
          </div>
        </>
      )}

      {/* ========================================================= */}
      {/* CUERPO DE EJEMPLO DE LA LANDING PARA EVALUAR CONTRASTE */}
      {/* ========================================================= */}
      <main className="mx-auto max-w-5xl px-4 pt-12 sm:pt-16 sm:px-6">
        
        {/* Banner explicativo del mockup */}
        <div className="mb-8 rounded-2xl border border-stone-300 bg-white p-5 shadow-xs">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#B84318]">
                Maqueta Interactiva de Navegación
              </span>
              <h1 className="text-xl sm:text-2xl font-serif font-bold text-stone-950 mt-1">
                Comparativa de los 4 Estilos de Cabecera
              </h1>
              <p className="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed">
                Haz clic en la barra flotante negra al fondo de tu pantalla para alternar entre los estilos y ver cómo interactúa cada uno con el scroll y el contenido.
              </p>
            </div>
            <div className="shrink-0 rounded-xl bg-stone-100 p-2 text-center text-xs font-mono text-stone-700">
              Estilo activo:<br />
              <strong className="text-stone-950 uppercase">{activeStyle}</strong>
            </div>
          </div>
        </div>

        {/* Sección Hero Simulada */}
        <section className="text-center py-10 space-y-5">
          <div className="inline-flex items-center gap-2 rounded-md bg-stone-100 px-3 py-1 border border-stone-200 text-xs font-medium text-stone-700">
            <span className="h-2 w-2 rounded-full bg-[#B84318]" />
            <span>Gestión Gastronómica en Vivo</span>
          </div>

          <h2 className="font-serif text-4xl sm:text-5xl font-semibold tracking-tight text-stone-950 max-w-2xl mx-auto leading-tight">
            Tu carta digital siempre al día.{" "}
            <span className="italic font-normal text-[#B84318]">
              Sin volver a reimprimir un código QR.
            </span>
          </h2>

          <p className="max-w-xl mx-auto text-sm sm:text-base text-stone-600 leading-relaxed">
            Reemplaza los PDFs lentos por una carta gastronómica interactiva. Cambia precios en 10 segundos y administra tus platos desde tu celular.
          </p>
        </section>

        {/* Bloque simulador para dar altura y probar scroll */}
        <section id="simulador" className="mt-8 rounded-2xl border border-stone-300 bg-[#F2EDE3] p-8 shadow-xs">
          <h3 className="font-serif text-2xl font-bold text-stone-950">
            Simulador Cocina a Mesa
          </h3>
          <p className="text-xs text-stone-600 mt-1">
            (Haz scroll hacia abajo para ver cómo se comporta la barra elegida)
          </p>
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-stone-300 bg-white p-4">
              <span className="text-xs text-stone-500 font-mono">Control 1</span>
              <p className="text-sm font-bold text-stone-900 mt-1">Precio en Vivo: $8.990</p>
            </div>
            <div className="rounded-xl border border-stone-300 bg-white p-4">
              <span className="text-xs text-stone-500 font-mono">Control 2</span>
              <p className="text-sm font-bold text-stone-900 mt-1">Promo Activa: 2x $14.990</p>
            </div>
            <div className="rounded-xl border border-stone-300 bg-white p-4">
              <span className="text-xs text-stone-500 font-mono">Control 3</span>
              <p className="text-sm font-bold text-stone-900 mt-1">Disponibilidad: En Cocina</p>
            </div>
          </div>
        </section>

        <section id="ventajas" className="mt-16 py-12 border-t border-stone-200">
          <h3 className="font-serif text-2xl font-bold text-stone-950">
            Por qué decirle adiós al PDF
          </h3>
          <p className="text-sm text-stone-600 mt-2">
            Archivos pesados de 15 MB con poca señal espantan al comensal. Una carta interactiva carga en menos de 1 segundo.
          </p>
        </section>

        <section id="planes" className="mt-16 py-12 border-t border-stone-200">
          <h3 className="font-serif text-2xl font-bold text-stone-950">
            Planes y Precios Claros
          </h3>
          <p className="text-sm text-stone-600 mt-2">
            Solo Carta QR por $14.990 CLP/mes o el combo completo de marketing.
          </p>
        </section>

        <section id="faq" className="mt-16 py-12 border-t border-stone-200">
          <h3 className="font-serif text-2xl font-bold text-stone-950">
            Preguntas Frecuentes
          </h3>
          <p className="text-sm text-stone-600 mt-2">
            Respuestas a las dudas más comunes sobre la implementación.
          </p>
        </section>

      </main>

    </div>
  );
}
