"use client";

import Link from 'next/link';
import WebChatWidget from '../components/WebChatWidget';
import PageTracker from '../components/PageTracker';
import HeroSection from '../components/HeroSection';
import PricingPlans from '../components/PricingPlans';
import ContactForm from '../components/ContactForm';
import TestimonialsSection from '../components/TestimonialsSection';
import WhatsAppBotSection from '../components/WhatsAppBotSection';
import ProductEcosystemBar from '../components/landings/ProductEcosystemBar';
import ProductEcosystemFooter from '../components/landings/ProductEcosystemFooter';

export default function Home() {
  return (
    <div
      className="theme-coral min-h-screen bg-[#F6F4EF] text-[#181715] overflow-x-clip selection:bg-[#E04F26]/15 selection:text-[#E04F26]"
      style={{ fontFamily: 'var(--font-manrope), sans-serif' }}
    >
      <PageTracker page="landing" />

      {/* 1. Slim Announcement Bar */}
      <div className="bg-[#181715] text-[#F6F4EF] py-2 px-4 text-center text-xs font-mono">
        Tarifa de lanzamiento activa: congela -$10.000/mes mientras sigas activo · 7 días gratis sin tarjeta · Carga inicial asistida (10 cupos/semana)
      </div>

      {/* 2. Unified Barra Switcher */}
      <ProductEcosystemBar
        vertical="home"
        productBadge="Ecosistema"
        surface="light"
        accentColorClass="text-[#E04F26]"
        accentBgClass="bg-[#E04F26]/10"
        accentBorderClass="border-[#E04F26]/25"
        ctaLabel="Crear cuenta gratis"
        ctaHref="/registro"
        secondaryAction={{
          label: "Ver demo",
          href: "/demo-plan-mania",
        }}
        navItems={[
          { label: "Ecosistema", href: "#ecosistema" },
          { label: "WhatsApp", href: "#whatsapp-bot" },
          { label: "Planes", href: "#planes" },
          { label: "Contacto", href: "#contacto" },
        ]}
      />

      <main>
        {/* 3. Hero & Live Studio Console */}
        <HeroSection />

        {/* 4. Ecosistema: 3 Productos con Identidad Material Propia */}
        <section id="ecosistema" className="border-b border-[#DFDAD0] bg-[#ECE8E0] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E04F26]">
                Ecosistema modular · Tres productos independientes
              </div>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-[#181715]">
                Una sola cuenta para Marketing, Carta QR y Fideliza.
              </h2>
              <p className="mt-3 text-base text-[#635E57] leading-relaxed">
                Activa solo el módulo que tu negocio necesita hoy o conéctalos todos sobre un mismo catálogo comercial sin repetir información.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3 items-stretch">
              {/* Producto 1: Marketing (Bloom Studio preview) */}
              <div className="rounded-2xl border border-[#DFDAD0] bg-white overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="bg-[#FAF7F2] border-b border-[#E5DDD2] px-6 py-4 flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D64520]">
                      Producto 01 · Contenido
                    </span>
                    <span className="rounded bg-[#D64520]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#D64520]">
                      Bloom Studio
                    </span>
                  </div>
                  <div className="p-6">
                    <h3 className="text-xl font-bold text-[#1E1714]">SocialPilot Marketing</h3>
                    <ul className="mt-4 space-y-2.5 text-xs text-[#665B53]">
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-[#D64520]">›</span>
                        <span><strong>Imágenes, Reels y textos comerciales:</strong> transforma tus productos en piezas listas con el apoyo de nuestros agentes.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-[#D64520]">›</span>
                        <span><strong>Calendario y programación:</strong> organiza tu mes y publica en Instagram, Facebook, TikTok y LinkedIn.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-[#D64520]">›</span>
                        <span><strong>Radar de Nicho:</strong> detecta oportunidades comerciales reales de tu sector cada semana.</span>
                      </li>
                    </ul>
                  </div>
                </div>
                <div className="px-6 py-4 border-t border-[#ECE8E0] bg-[#FAF9F6] flex items-center justify-between text-xs">
                  <span className="text-[#635E57] font-medium">Desde $49.990/mes</span>
                  <Link href="/marketing" className="font-bold text-[#D64520] hover:underline">
                    Explorar Marketing →
                  </Link>
                </div>
              </div>

              {/* Producto 2: Carta QR (Spore Bistro preview) */}
              <div className="rounded-2xl border border-[#DFDAD0] bg-white overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="bg-[#15110E] border-b border-[#F4ECE2]/10 px-6 py-4 flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#E59866]">
                      Producto 02 · Gastronomía
                    </span>
                    <span className="rounded bg-[#E59866]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#E59866]">
                      Spore Carta
                    </span>
                  </div>
                  <div className="p-6">
                    <h3
                      className="text-xl font-bold text-[#181715]"
                      style={{ fontFamily: 'var(--font-young-serif), Georgia, serif' }}
                    >
                      SocialPilot Carta QR
                    </h3>
                    <ul className="mt-4 space-y-2.5 text-xs text-[#635E57]">
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-[#D96B27]">›</span>
                        <span><strong>Carta digital interactiva:</strong> categorías, fotografías reales, precios en vivo y promociones del día.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-[#D96B27]">›</span>
                        <span><strong>Generador QR dinámico:</strong> descarga tu código listo para mesas, barra o empaques sin reimprimir jamás.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-[#D96B27]">›</span>
                        <span><strong>Control de cocina al segundo:</strong> oculta platos agotados o cambia precios en 10 segundos.</span>
                      </li>
                    </ul>
                  </div>
                </div>
                <div className="px-6 py-4 border-t border-[#ECE8E0] bg-[#FAF9F6] flex items-center justify-between text-xs">
                  <span className="text-[#635E57] font-medium">Solo $14.990/mes</span>
                  <Link href="/menu" className="font-bold text-[#D96B27] hover:underline">
                    Explorar Carta QR →
                  </Link>
                </div>
              </div>

              {/* Producto 3: Fideliza (Hum Card-Stock preview) */}
              <div className="rounded-2xl border border-[#DFDAD0] bg-white overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="bg-[#F6F3EA] border-b-2 border-[#151E28] px-6 py-4 flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#151E28]">
                      Producto 03 · Retención
                    </span>
                    <span className="rounded bg-[#F2DC4E] border border-[#151E28] px-2 py-0.5 font-mono text-[10px] font-bold text-[#151E28]">
                      Hum Pase
                    </span>
                  </div>
                  <div className="p-6">
                    <h3
                      className="text-xl font-bold text-[#151E28]"
                      style={{ fontFamily: 'var(--font-outfit), sans-serif' }}
                    >
                      SocialPilot Fideliza
                    </h3>
                    <ul className="mt-4 space-y-2.5 text-xs text-[#55606E]">
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-[#1EA866]">›</span>
                        <span><strong>Sellos con el teléfono:</strong> tus clientes suman visitas en 5 segundos sin descargar aplicaciones.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-[#1EA866]">›</span>
                        <span><strong>Premios desde tu catálogo:</strong> configura cafés de regalo, postres o descuentos a tu medida.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-[#1EA866]">›</span>
                        <span><strong>Validación con PIN en caja:</strong> evita fraudes con Terminal de Caja y código único por canje.</span>
                      </li>
                    </ul>
                  </div>
                </div>
                <div className="px-6 py-4 border-t border-[#ECE8E0] bg-[#FAF9F6] flex items-center justify-between text-xs">
                  <span className="text-[#635E57] font-medium">Solo $19.990/mes</span>
                  <Link href="/fideliza" className="font-bold text-[#1EA866] hover:underline">
                    Explorar Fideliza →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. WhatsApp Bot Diferenciador */}
        <WhatsAppBotSection theme="coral" />

        {/* 6. Catálogo Central y Autonomía Operativa */}
        <section id="catalogo-central" className="border-b border-[#DFDAD0] bg-[#ECE8E0] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E04F26]">
                Arquitectura conectada · Cero doble trabajo
              </div>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-[#181715]">
                Registra tus productos una sola vez. Úsalos en todos tus módulos.
              </h2>
              <p className="mt-3 text-base text-[#635E57] leading-relaxed">
                El catálogo central de productos, precios, fotografías y promociones es el corazón de SocialPilot. Contrata solo lo que necesitas hoy y suma módulos cuando crezcas sin volver a digitar tus datos.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-[#DFDAD0] bg-white/80 p-7">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#635E57]">
                  Herramientas sueltas
                </span>
                <h3 className="mt-2 text-xl font-bold text-[#181715]">Subir todo tres veces</h3>
                <p className="mt-2 text-sm text-[#635E57] leading-relaxed">
                  Cargas tus platos en un sistema de carta QR, vuelves a subir fotos y precios para diseñar posts en redes sociales y configuras tus premios aparte.
                </p>
              </div>

              <div className="relative overflow-hidden rounded-2xl border border-[#DFDAD0] bg-white p-7 shadow-xs">
                <div className="absolute top-0 left-0 right-0 h-1 bg-[#E04F26]" aria-hidden="true" />
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#E04F26]">
                  Catálogo Central SocialPilot
                </span>
                <h3 className="mt-2 text-xl font-bold text-[#181715]">Una sola fuente comercial</h3>
                <p className="mt-2 text-sm text-[#635E57] leading-relaxed">
                  Registras &quot;Hamburguesa Especial · $8.990 · Promo 2x $14.990&quot; una vez: aparece al instante en tu Carta QR, alimenta tus publicaciones de Marketing y se vincula a tus premios en Fideliza.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Testimonios */}
        <TestimonialsSection theme="coral" />

        {/* 8. Comparativa de Costo y Tiempo */}
        <section id="comparativa" className="border-b border-[#DFDAD0] bg-[#F6F4EF] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E04F26]">
                Comparativa directa · Números reales
              </div>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-[#181715]">
                Tres caminos para tus redes. Uno solo te devuelve tiempo y ventas.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#635E57] leading-relaxed">
                Hagamos números claros para el dueño de negocio en Chile. ¿Cuánto cuesta realmente mantener tus redes activas todos los días?
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {/* Columna 1 */}
              <div className="rounded-2xl border border-[#DFDAD0] bg-white p-7 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold uppercase text-[#635E57]">Opción 1</span>
                    <span className="rounded bg-[#ECE8E0] px-2 py-0.5 font-mono text-[10px] font-bold text-[#635E57]">
                      Hacerlo a mano
                    </span>
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-[#181715]">Hacerlo tú mismo</h3>
                    <div className="mt-2 font-mono text-3xl font-bold text-[#181715]">
                      $0 <span className="text-xs font-normal text-[#635E57]">CLP / mes</span>
                    </div>
                    <p className="text-xs text-rose-700 font-semibold mt-1">
                      &quot;Gratis&quot; en dinero, carísimo en horas perdidas
                    </p>
                  </div>
                  <ul className="space-y-2.5 text-xs text-[#635E57] pt-3 border-t border-[#ECE8E0]">
                    <li className="flex items-start gap-2">
                      <span className="text-rose-600 font-bold">✕</span>
                      <span>Pierdes <strong>+15 horas al mes</strong> pensando qué subir y editando fotos.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-rose-600 font-bold">✕</span>
                      <span><strong>Domingos en la noche</strong> improvisando diseños caseros en Canva.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-rose-600 font-bold">✕</span>
                      <span><strong>Redes abandonadas</strong> a la segunda semana por atender tu local.</span>
                    </li>
                  </ul>
                </div>
                <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#DFDAD0] text-center text-xs text-[#635E57] font-medium">
                  Negocio invisible y dueño agotado.
                </div>
              </div>

              {/* Columna 2 */}
              <div className="rounded-2xl border border-[#DFDAD0] bg-white p-7 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold uppercase text-[#635E57]">Opción 2</span>
                    <span className="rounded bg-rose-100 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-800">
                      Costoso y lento
                    </span>
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-[#181715]">Agencia Tradicional / CM</h3>
                    <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-[#181715]">
                      $450.000+ <span className="text-xs font-normal text-[#635E57]">CLP / mes</span>
                    </div>
                    <p className="text-xs text-rose-700 font-semibold mt-1">
                      Difícil de sostener para un negocio en crecimiento
                    </p>
                  </div>
                  <ul className="space-y-2.5 text-xs text-[#635E57] pt-3 border-t border-[#ECE8E0]">
                    <li className="flex items-start gap-2">
                      <span className="text-rose-600 font-bold">✕</span>
                      <span><strong>Reuniones lentas</strong> e hilos eternos de correos por 8 posts al mes.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-rose-600 font-bold">✕</span>
                      <span><strong>Tardan días en responder</strong> cuando surge una promo urgente del día.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-rose-600 font-bold">✕</span>
                      <span><strong>Contratos amarrados</strong> por 6 a 12 meses sin autonomía de edición.</span>
                    </li>
                  </ul>
                </div>
                <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#DFDAD0] text-center text-xs text-[#635E57] font-medium">
                  Presupuesto alto por un servicio rígido.
                </div>
              </div>

              {/* Columna 3: SocialPilot */}
              <div className="relative rounded-2xl bg-[#181715] text-[#F6F4EF] border-2 border-[#181715] p-7 flex flex-col justify-between space-y-6 shadow-lg overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-1 bg-[#E04F26]" aria-hidden="true" />
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold uppercase text-[#E04F26]">Opción 3</span>
                    <span className="rounded bg-[#E04F26] px-2 py-0.5 font-mono text-[10px] font-bold text-white uppercase">
                      Recomendado
                    </span>
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-white">SocialPilot by Santisoft</h3>
                    <div className="mt-2 font-mono text-3xl font-bold text-white">
                      Desde $49.990 <span className="text-xs font-normal text-stone-400">CLP / mes · Lanzamiento</span>
                    </div>
                    <p className="text-xs text-[#1EA866] font-semibold mt-1">
                      90% más económico que una agencia y 100% bajo tu control
                    </p>
                  </div>
                  <ul className="space-y-2.5 text-xs text-stone-200 pt-3 border-t border-white/10">
                    <li className="flex items-start gap-2">
                      <span className="text-[#1EA866] font-bold">✓</span>
                      <span><strong>Nuestros agentes con tu voz real:</strong> textos persuasivos con la personalidad de tu negocio.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#1EA866] font-bold">✓</span>
                      <span><strong>Espía de competencia y Radar de Nicho:</strong> detecta qué convierte mejor en tu rubro.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#1EA866] font-bold">✓</span>
                      <span><strong>Guiones de Reels y Policía Anti-Baneos</strong> para cuidar tu alcance orgánico.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#1EA866] font-bold">✓</span>
                      <span><strong>Setup Llave en Mano gratis</strong> para dejar tu marca lista desde el día uno.</span>
                    </li>
                  </ul>
                </div>
                <div className="space-y-2">
                  <a
                    href="https://wa.me/56934428848?text=%C2%A1Hola!%20Quiero%20asegurar%20uno%20de%20los%20cupos%20del%20Plan%20PyME%20Crecimiento%20de%20Santisoft%20con%20Setup%20Gratis."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 rounded-xl bg-[#E04F26] hover:bg-[#C7401B] text-white font-semibold text-xs text-center flex items-center justify-center transition-colors"
                  >
                    Asegurar cupo con Setup Gratis →
                  </a>
                  <p className="text-[10px] text-center text-stone-400">
                    Garantía Cero Riesgo de 7 días · Cancela cuando quieras
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 9. Planes */}
        <section id="planes" className="border-b border-[#DFDAD0] bg-[#FAF9F6] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E04F26]">
                Planes transparentes
              </div>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-[#181715]">
                Elige tu ritmo de publicación o contrata solo lo que necesitas en tu local.
              </h2>
            </div>
            <PricingPlans theme="coral" />
          </div>
        </section>

        {/* 10. Contacto */}
        <section id="contacto" className="bg-[#F6F4EF] py-20 lg:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="text-center mb-10">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E04F26]">
                Contacto directo
              </div>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-[#181715]">
                ¿Tienes dudas? Hablemos.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#635E57]">
                Déjanos tus datos y te orientamos para armar el plan que mejor calce con tu negocio.
              </p>
            </div>

            <div className="rounded-2xl border border-[#DFDAD0] bg-white p-7 sm:p-10 shadow-xs">
              <ContactForm theme="coral" />
            </div>

            {/* Social Links Strip */}
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-2xl border border-[#DFDAD0] bg-[#ECE8E0]">
              <div className="text-center sm:text-left">
                <h4 className="text-sm font-bold text-[#181715]">Síguenos en redes sociales</h4>
                <p className="text-xs text-[#635E57] mt-0.5">
                  Novedades, ejemplos reales y consejos para negocios locales
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 flex-wrap justify-center">
                <a
                  href="https://www.instagram.com/santisoftai/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-lg border border-[#DFDAD0] bg-white hover:bg-[#FAF9F6] text-xs font-semibold text-[#181715] transition-colors"
                >
                  Instagram ↗
                </a>
                <a
                  href="https://www.facebook.com/santisoft"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-lg border border-[#DFDAD0] bg-white hover:bg-[#FAF9F6] text-xs font-semibold text-[#181715] transition-colors"
                >
                  Facebook ↗
                </a>
                <a
                  href="https://www.youtube.com/@Santisoftai"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-lg border border-[#DFDAD0] bg-white hover:bg-[#FAF9F6] text-xs font-semibold text-[#181715] transition-colors"
                >
                  YouTube ↗
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* 11. Closing CTA Band */}
        <section className="bg-[#181715] text-[#F6F4EF] py-16 lg:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center">
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
              Tu negocio necesita crecer. No perder horas creando publicaciones.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm sm:text-base text-stone-300 leading-relaxed">
              Administra tu catálogo, tus publicaciones de Marketing, tu Carta QR y tu programa Fideliza desde una sola cuenta.
            </p>
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/registro"
                className="w-full sm:w-auto rounded-xl bg-[#E04F26] hover:bg-[#C7401B] px-6 py-3.5 text-sm font-semibold text-white transition-colors"
              >
                Conocer SocialPilot gratis →
              </Link>
              <Link
                href="/demo-plan-mania"
                className="w-full sm:w-auto rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 px-6 py-3.5 text-sm font-semibold text-white transition-colors"
              >
                Ver demostración en vivo
              </Link>
            </div>
          </div>
        </section>
      </main>

      <ProductEcosystemFooter
        currentVertical="home"
        surface="light"
        tagline="Una sola plataforma y catálogo central para automatizar tus redes, operar tu Carta QR y fidelizar a tus clientes."
      />

      <WebChatWidget />
    </div>
  );
}
