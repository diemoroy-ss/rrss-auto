"use client";
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { DemoFormSchema } from '../lib/schemas';

const HERO_VIDEOS = [
  { src: '/rrss1.mp4', label: 'Intro · SocialPilot' },
  { src: '/rrss2.mp4', label: 'Generación de Contenido' },
  { src: '/rrss3.mp4', label: 'Estrategia de 14 días' },
  { src: '/rrss4.mp4', label: 'Publicación Automática' },
  { src: '/rrss5.mp4', label: 'Métricas y Reportes' },
  { src: '/rrss6.mp4', label: 'Empieza Gratis Hoy' },
];

export default function HeroSection() {
  const [rubro, setRubro] = useState("");
  const [promo, setPromo] = useState("");
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [demoOutput, setDemoOutput] = useState("");
  const [demoType, setDemoType] = useState<'rrss' | 'blog'>('rrss');
  const [demoButtonText, setDemoButtonText] = useState("Generar muestra en vivo →");
  const [typedOutput, setTypedOutput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showAdvancedModal, setShowAdvancedModal] = useState(false);
  const [advancedStep, setAdvancedStep] = useState(0);
  const [advancedImgUrl, setAdvancedImgUrl] = useState("");
  const [activeHeroVideo, setActiveHeroVideo] = useState(0);
  const [modalVideoIndex, setModalVideoIndex] = useState<number | null>(null);

  // Auto-rotate hero videos every 4.5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveHeroVideo((prev) => (prev + 1) % HERO_VIDEOS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  // Keyboard navigation for video modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (modalVideoIndex === null) return;
      if (e.key === 'ArrowLeft') {
        setModalVideoIndex((prev) => (prev === null ? 0 : (prev === 0 ? HERO_VIDEOS.length - 1 : prev - 1)));
      } else if (e.key === 'ArrowRight') {
        setModalVideoIndex((prev) => (prev === null ? 0 : (prev === HERO_VIDEOS.length - 1 ? 0 : prev + 1)));
      } else if (e.key === 'Escape') {
        setModalVideoIndex(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalVideoIndex]);

  const handleDemoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validationResult = DemoFormSchema.safeParse({ nombre, email, rubro, promo });
    if (!validationResult.success) {
      alert("Por favor completa los campos correctamente: " + validationResult.error.issues.map(err => err.message).join(', '));
      return;
    }

    setLoadingDemo(true);
    setDemoButtonText("Generando...");
    setShowAdvancedModal(true);
    setAdvancedStep(1);

    const stepTimer1 = setTimeout(() => setAdvancedStep(2), 2000);
    const stepTimer2 = setTimeout(() => setAdvancedStep(3), 12000);

    try {
      const res = await fetch("/api/generate-demo-advanced", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rubro, promo, demoType, nombre, email })
      });
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);

      const data = await res.json();
      if (data.error) {
        alert("Ocurrió un error generando el contenido. Intenta nuevamente.");
        setShowAdvancedModal(false);
      } else {
        setDemoOutput(data.text || "");
        setAdvancedImgUrl(data.imgUrl || "");
        setAdvancedStep(4);

        setIsTyping(true);
        setTypedOutput("");
        const textToType = data.text || "";
        let i = 0;
        const typeChar = () => {
          if (i < textToType.length) {
            setTypedOutput(textToType.substring(0, i + 1));
            i++;
            setTimeout(typeChar, 15);
          } else {
            setIsTyping(false);
          }
        };
        typeChar();
      }
    } catch (err) {
      console.error(err);
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      alert("Ocurrió un error generando el contenido. Intenta nuevamente.");
      setShowAdvancedModal(false);
    } finally {
      setLoadingDemo(false);
      setDemoButtonText("Generar muestra en vivo →");
    }
  };

  return (
    <>
      <section id="hero" className="border-b border-[#DFDAD0] bg-[#F6F4EF] pt-12 pb-16 lg:pt-16 lg:pb-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          {/* 12-Col Hero Split */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Column (7 cols) */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="flex items-center justify-center lg:justify-start gap-3">
                <span className="h-px w-8 bg-[#E04F26]" aria-hidden="true" />
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#635E57]">
                  Plataforma modular para negocios
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-extrabold tracking-tight text-[#181715] leading-[1.06]">
                Tu negocio necesita clientes nuevos cada semana. No tardes enteras frente a Canva.
              </h1>

              <p className="max-w-xl mx-auto lg:mx-0 text-base sm:text-lg leading-relaxed text-[#635E57]">
                Un equipo de agentes especializados transforma tus productos y fotos en publicaciones listas, administra tu Carta QR en mesa y opera tu club de fidelización desde una sola cuenta y catálogo.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-1">
                <Link
                  href="/registro"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E04F26] hover:bg-[#C7401B] px-6 py-3.5 text-sm font-semibold text-white transition-colors"
                >
                  <span>Crear cuenta gratis →</span>
                </Link>
                <Link
                  href="/demo-plan-mania"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DFDAD0] bg-white hover:bg-[#ECE8E0] px-5 py-3.5 text-sm font-semibold text-[#181715] transition-colors"
                >
                  <span>Ver demostración en vivo</span>
                </Link>
              </div>
              <p className="text-xs font-medium text-[#635E57]">
                Sin tarjeta · Pruebas con tu negocio real en 5 minutos · Cancelas cuando quieras
              </p>

              {/* 3 Clickable Vertical Pills */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 pt-2">
                <Link
                  href="/marketing"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#DFDAD0] bg-white px-3 py-1.5 text-xs font-semibold text-[#181715] hover:border-[#D64520] transition-colors"
                >
                  <span className="h-2 w-2 rounded-full bg-[#D64520]" />
                  <span>Marketing Redes</span>
                </Link>
                <Link
                  href="/menu"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#DFDAD0] bg-white px-3 py-1.5 text-xs font-semibold text-[#181715] hover:border-[#D96B27] transition-colors"
                >
                  <span className="h-2 w-2 rounded-full bg-[#D96B27]" />
                  <span>Carta QR Digital</span>
                </Link>
                <Link
                  href="/fideliza"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#DFDAD0] bg-white px-3 py-1.5 text-xs font-semibold text-[#181715] hover:border-[#1EA866] transition-colors"
                >
                  <span className="h-2 w-2 rounded-full bg-[#1EA866]" />
                  <span>Fideliza Clientes</span>
                </Link>
              </div>
            </div>

            {/* Right Column (5 cols): 9:16 Video Player */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <div className="rounded-3xl bg-[#ECE8E0] p-3 sm:p-4 border border-[#DFDAD0]">
                <div
                  onClick={() => setModalVideoIndex(activeHeroVideo)}
                  className="relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#181715] border border-[#181715] shadow-md group cursor-pointer w-[210px] sm:w-[250px] lg:w-[270px]"
                >
                  {HERO_VIDEOS.map((v, i) => (
                    <div
                      key={i}
                      className={`absolute inset-0 w-full h-full transition-opacity duration-500 ${
                        i === activeHeroVideo ? 'opacity-100 z-10' : 'opacity-0 z-0'
                      }`}
                    >
                      <video
                        src={v.src}
                        autoPlay
                        muted
                        loop
                        playsInline
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-4 left-3 right-3 flex justify-center">
                        <span className="bg-[#181715]/80 backdrop-blur-sm text-[#F6F4EF] px-3 py-1 rounded-md text-[10px] font-mono tracking-wider border border-white/15 uppercase text-center">
                          {v.label}
                        </span>
                      </div>
                    </div>
                  ))}

                  {/* Clean Play Overlay */}
                  <div className="absolute inset-0 bg-[#181715]/45 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center gap-2.5 z-20 pointer-events-none p-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-[#E04F26] text-white flex items-center justify-center shadow-lg">
                      <svg className="w-5 h-5 fill-current ml-0.5" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </div>
                    <span className="bg-[#181715]/90 text-white text-[11px] font-medium px-3 py-1.5 rounded-lg border border-white/15">
                      Ampliar y escuchar audio
                    </span>
                  </div>

                  {/* Indicator Bars */}
                  <div className="absolute bottom-4 left-0 right-0 z-30 flex justify-center gap-1.5 px-4">
                    {HERO_VIDEOS.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveHeroVideo(idx);
                        }}
                        className={`h-1.5 rounded-full transition-[width,background-color] duration-200 cursor-pointer ${
                          idx === activeHeroVideo ? 'w-6 bg-white' : 'w-2 bg-white/40 hover:bg-white/70'
                        }`}
                        aria-label={`Ver video ${idx + 1}`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Live Studio Console (Letterpress Instrument below Hero) */}
          <div className="mt-16 rounded-2xl border border-[#DFDAD0] bg-white overflow-hidden shadow-xs">
            {/* Recessed Felt Top Bar */}
            <div className="border-b border-[#DFDAD0] bg-[#ECE8E0] px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#181715]">
                PRUEBA EN VIVO — GENERA UNA PUBLICACIÓN COMERCIAL CON NUESTROS AGENTES
              </span>
              <span className="font-mono text-[11px] text-[#635E57]">
                Marketing · Carta QR · Fideliza
              </span>
            </div>

            {/* 3-Module Compact Strip */}
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#ECE8E0] border-b border-[#ECE8E0]">
              <div className="p-5">
                <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase text-[#D64520]">
                  <span>01. Marketing</span>
                  <span className="text-[#635E57]">Independiente</span>
                </div>
                <p className="mt-1.5 text-xs text-[#635E57] leading-relaxed">
                  <strong className="text-[#181715]">Creación y programación:</strong> convierte productos en imágenes, Reels y calendario mensual.
                </p>
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase text-[#D96B27]">
                  <span>02. Carta QR</span>
                  <span className="text-[#635E57]">Independiente</span>
                </div>
                <p className="mt-1.5 text-xs text-[#635E57] leading-relaxed">
                  <strong className="text-[#181715]">Menú interactivo:</strong> categorías, fotos, precios en vivo y QR imprimible para mesa.
                </p>
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase text-[#1EA866]">
                  <span>03. Fideliza</span>
                  <span className="text-[#635E57]">Independiente</span>
                </div>
                <p className="mt-1.5 text-xs text-[#635E57] leading-relaxed">
                  <strong className="text-[#181715]">Club de sellos:</strong> acumula visitas por teléfono sin bajar apps y canjea con PIN en caja.
                </p>
              </div>
            </div>

            {/* Live Demo Form */}
            <div className="p-5 sm:p-6 bg-[#FAF9F6]">
              <div className="mb-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setDemoType('rrss')}
                  className="font-mono text-xs font-semibold text-[#181715] cursor-pointer"
                >
                  Prueba con tu propio rubro y promoción →
                </button>
                <span className="hidden sm:inline font-mono text-[11px] text-[#635E57]">
                  Resultado real en ~20 segundos
                </span>
              </div>
              <form onSubmit={handleDemoSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  id="rubro"
                  type="text"
                  placeholder="Rubro (ej: cafetería, clínica)"
                  value={rubro}
                  onChange={(e) => setRubro(e.target.value)}
                  required
                  className="rounded-xl border border-[#DFDAD0] bg-white px-3.5 py-2.5 text-xs sm:text-sm text-[#181715] placeholder:text-[#8A837B] focus:border-[#E04F26] focus:outline-none"
                />
                <input
                  id="promo"
                  type="text"
                  placeholder="Producto o promo a destacar"
                  value={promo}
                  onChange={(e) => setPromo(e.target.value)}
                  required
                  className="rounded-xl border border-[#DFDAD0] bg-white px-3.5 py-2.5 text-xs sm:text-sm text-[#181715] placeholder:text-[#8A837B] focus:border-[#E04F26] focus:outline-none"
                />
                <input
                  id="nombre"
                  type="text"
                  placeholder="Tu Nombre"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  required
                  className="rounded-xl border border-[#DFDAD0] bg-white px-3.5 py-2.5 text-xs sm:text-sm text-[#181715] placeholder:text-[#8A837B] focus:border-[#E04F26] focus:outline-none"
                />
                <input
                  id="email"
                  type="email"
                  placeholder="Tu Correo Electrónico"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="rounded-xl border border-[#DFDAD0] bg-white px-3.5 py-2.5 text-xs sm:text-sm text-[#181715] placeholder:text-[#8A837B] focus:border-[#E04F26] focus:outline-none"
                />
                <button
                  id="genBtn"
                  type="submit"
                  disabled={loadingDemo}
                  className="rounded-xl bg-[#E04F26] hover:bg-[#C7401B] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
                >
                  {demoButtonText}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Live Demo Output Modal */}
      {showAdvancedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#181715]/80 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto flex flex-col shadow-2xl border border-[#DFDAD0] relative">
            <button
              onClick={() => setShowAdvancedModal(false)}
              className="absolute top-4 right-4 text-[#635E57] hover:text-[#181715] font-bold text-2xl leading-none cursor-pointer"
              aria-label="Cerrar modal"
            >
              &times;
            </button>
            <div className="p-8">
              {advancedStep < 4 ? (
                <div className="flex flex-col items-center justify-center py-8 gap-8 w-full max-w-sm mx-auto">
                  <div className="text-center">
                    <h3
                      className="text-2xl font-bold mb-2 text-[#181715]"
                      style={{ fontFamily: "var(--font-instrument-serif), Georgia, serif" }}
                    >
                      Nuestros agentes están creando tu muestra...
                    </h3>
                    <p className="text-[#635E57] text-sm">Esto tomará unos 20 a 30 segundos.</p>
                  </div>

                  <div className="flex flex-col gap-4 w-full text-left">
                    {[
                      { step: 1, label: "Analizando solicitud e industria" },
                      { step: 2, label: "Diseñando recursos visuales adaptados a tu marca" },
                      { step: 3, label: "Redactando texto comercial y verificando tono" },
                    ].map((s) => (
                      <div key={s.step} className="flex items-center gap-3">
                        <div
                          className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                            advancedStep > s.step
                              ? "bg-[#1EA866] text-white"
                              : advancedStep === s.step
                              ? "border-2 border-[#E04F26] text-[#E04F26]"
                              : "border-2 border-[#DFDAD0]"
                          }`}
                        >
                          {advancedStep > s.step ? "✓" : advancedStep === s.step ? "•" : ""}
                        </div>
                        <span
                          className={`text-sm ${
                            advancedStep >= s.step ? "text-[#181715] font-semibold" : "text-[#8A837B]"
                          }`}
                        >
                          {s.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-6">
                  <div className="text-center border-b border-[#ECE8E0] pb-4">
                    <h3
                      className="text-2xl font-bold text-[#181715]"
                      style={{ fontFamily: "var(--font-instrument-serif), Georgia, serif" }}
                    >
                      ¡Tu contenido está listo!
                    </h3>
                    <p className="text-sm text-[#635E57] mt-1">
                      También enviamos una copia a tu correo electrónico.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="flex flex-col gap-2">
                      <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#635E57]">
                        Imagen propuesta
                      </span>
                      <div className="relative rounded-xl overflow-hidden bg-[#F6F4EF] border border-[#DFDAD0] aspect-square flex items-center justify-center">
                        {advancedImgUrl ? (
                          <>
                            <img
                              src={advancedImgUrl}
                              alt="Contenido generado por nuestros agentes"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center opacity-25 select-none overflow-hidden">
                              <div className="transform -rotate-45 text-white font-black text-3xl tracking-widest drop-shadow-md">
                                SANTISOFT.CL
                              </div>
                            </div>
                          </>
                        ) : (
                          <span className="text-sm text-[#635E57]">Sin imagen generada</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#635E57]">
                        Texto ({demoType === 'blog' ? 'Blog SEO' : 'Redes Sociales'})
                      </span>
                      <div className="bg-[#FAF9F6] border border-[#DFDAD0] rounded-xl p-4 text-sm leading-relaxed text-[#181715] whitespace-pre-wrap h-full max-h-[380px] overflow-y-auto">
                        {typedOutput}
                        {isTyping && <span className="animate-pulse inline-block ml-1">|</span>}
                      </div>
                    </div>
                  </div>

                  {!isTyping && (
                    <div className="flex flex-col sm:flex-row gap-3 mt-2 pt-5 border-t border-[#ECE8E0] justify-center">
                      <Link
                        href="#planes"
                        onClick={() => setShowAdvancedModal(false)}
                        className="flex-1 text-center rounded-xl border border-[#DFDAD0] bg-white hover:bg-[#ECE8E0] py-3 text-xs font-semibold text-[#181715] transition-colors"
                      >
                        Ver planes
                      </Link>
                      <Link
                        href={`/agendar?n=${encodeURIComponent(nombre)}&e=${encodeURIComponent(email)}`}
                        onClick={() => setShowAdvancedModal(false)}
                        className="flex-1 text-center rounded-xl bg-[#E04F26] hover:bg-[#C7401B] py-3 text-xs font-semibold text-white transition-colors"
                      >
                        Agendar demostración
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Video Modal */}
      {modalVideoIndex !== null && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#181715]/90 backdrop-blur-xl p-3 sm:p-6"
          onClick={() => setModalVideoIndex(null)}
        >
          <div
            className="relative max-w-sm sm:max-w-md w-full flex flex-col items-center justify-center bg-[#181715] rounded-2xl p-3 sm:p-5 border border-white/15 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between px-2 pb-3 mb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-white bg-[#E04F26] px-3 py-1 rounded-md">
                  {HERO_VIDEOS[modalVideoIndex].label}
                </span>
                <span className="text-[11px] font-mono text-stone-400">
                  {modalVideoIndex + 1}/{HERO_VIDEOS.length}
                </span>
              </div>
              <button
                onClick={() => setModalVideoIndex(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-sm font-bold transition-colors cursor-pointer"
                aria-label="Cerrar video"
              >
                ✕
              </button>
            </div>

            <div className="relative w-full aspect-[9/16] max-h-[55vh] sm:max-h-[70vh] rounded-xl overflow-hidden bg-black flex items-center justify-center border border-white/10">
              <video
                key={modalVideoIndex}
                src={HERO_VIDEOS[modalVideoIndex].src}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />

              <button
                onClick={() => setModalVideoIndex((prev) => (prev === null ? 0 : (prev === 0 ? HERO_VIDEOS.length - 1 : prev - 1)))}
                className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/65 hover:bg-black/90 text-white border border-white/20 flex items-center justify-center text-lg shadow-xl transition-transform hover:scale-105 cursor-pointer"
                aria-label="Video anterior"
              >
                ‹
              </button>

              <button
                onClick={() => setModalVideoIndex((prev) => (prev === null ? 0 : (prev === HERO_VIDEOS.length - 1 ? 0 : prev + 1)))}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/65 hover:bg-black/90 text-white border border-white/20 flex items-center justify-center text-lg shadow-xl transition-transform hover:scale-105 cursor-pointer"
                aria-label="Video siguiente"
              >
                ›
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
