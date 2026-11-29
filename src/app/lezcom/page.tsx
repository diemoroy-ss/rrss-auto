import type { Metadata } from "next";
import Link from "next/link";
import SocialPilotLogo from "../../components/SocialPilotLogo";

export const metadata: Metadata = {
  title: "Lezcom SpA — Información Corporativa y Productos SaaS (SocialPilot & Santisoft)",
  description:
    "Lezcom SpA es la sociedad tecnológica chilena propietaria, desarrolladora y operadora oficial de SocialPilot (socialpilot.cl) y Santisoft (santisoft.cl).",
};

export default function LezcomCorporatePage() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900">
      {/* Top Institutional Header */}
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center">
              <SocialPilotLogo height={36} width={165} variant="light" />
            </Link>
            <span className="text-stone-300">/</span>
            <span className="rounded-full border border-stone-300 bg-stone-100 px-3 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-stone-800">
              Lezcom SpA · Entidad Legal
            </span>
          </div>
          <Link
            href="/"
            className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
          >
            ← Ir a SocialPilot.cl
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 space-y-12">
        {/* Hero Card: Corporate Identity */}
        <section className="rounded-3xl border border-stone-300 bg-white p-8 sm:p-12 shadow-sm">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-700/20 bg-emerald-50 px-3.5 py-1 font-mono text-xs font-bold text-emerald-900">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            <span>Sociedad por Acciones Constituida en la República de Chile</span>
          </div>

          <h1 className="mt-5 text-3xl font-bold tracking-tight text-stone-950 sm:text-5xl">
            Lezcom SpA
          </h1>
          <p className="mt-2 font-mono text-sm font-semibold text-stone-600">
            Desarrollo de Software, Plataformas SaaS y Automatización Digital para Empresas
          </p>

          <p className="mt-6 max-w-3xl text-base leading-relaxed text-stone-700">
            <strong>Lezcom SpA</strong> es la sociedad tecnológica chilena propietaria, desarrolladora y operadora legal de la plataforma SaaS{" "}
            <strong>SocialPilot</strong> (<Link href="/" className="font-semibold text-[#E04F16] underline">https://socialpilot.cl</Link>) y del ecosistema{" "}
            <strong>Santisoft</strong> (<a href="https://santisoft.cl" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#E04F16] underline">https://santisoft.cl</a>).
            Entregamos soluciones de software en la nube para que comercios, restaurantes y empresas gestionen su presencia digital, catálogos comerciales y fidelización de clientes de manera autónoma.
          </p>

          {/* Official Corporate Fact Sheet */}
          <div className="mt-8 grid grid-cols-1 gap-4 border-t border-stone-200 pt-8 sm:grid-cols-3">
            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4">
              <span className="font-mono text-[11px] font-bold uppercase text-stone-500">
                Razón Social Legal &amp; RUT
              </span>
              <p className="mt-1 text-base font-bold text-stone-950">LEZCOM SpA</p>
              <p className="text-xs font-mono font-semibold text-stone-700 mt-0.5">
                RUT (Tax ID Chile): 76.581.893-1
              </p>
              <p className="text-xs text-stone-600 mt-0.5">
                Constitución: 18 de enero de 2016 · República de Chile
              </p>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4">
              <span className="font-mono text-[11px] font-bold uppercase text-stone-500">
                Marcas y Plataformas Operadas
              </span>
              <p className="mt-1 text-base font-bold text-stone-950">
                SocialPilot &amp; Santisoft
              </p>
              <p className="text-xs text-stone-600">socialpilot.cl · santisoft.cl</p>
              <p className="text-xs text-emerald-700 font-semibold mt-0.5">
                Sociedad Vigente (Ministerio de Economía de Chile)
              </p>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4">
              <span className="font-mono text-[11px] font-bold uppercase text-stone-500">
                Contacto Corporativo y Legal
              </span>
              <p className="mt-1 text-sm font-bold text-stone-950">legal@santisoft.cl</p>
              <p className="text-xs text-stone-600">contacto@santisoft.cl · +56 9 3442 8848</p>
            </div>
          </div>
        </section>

        {/* SaaS Products Owned by Lezcom SpA */}
        <section className="space-y-6">
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#E04F16]">
              Portafolio de Software Propio
            </span>
            <h2 className="mt-1 text-2xl font-bold text-stone-950">
              Productos SaaS desarrollados y operados por Lezcom SpA
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-3xl border border-stone-200 bg-white p-6 flex flex-col justify-between">
              <div>
                <span className="font-mono text-[11px] font-bold uppercase text-[#E04F16]">
                  Producto SaaS 01
                </span>
                <h3 className="mt-2 text-lg font-bold text-stone-950">
                  SocialPilot Marketing
                </h3>
                <p className="mt-2 text-sm text-stone-600 leading-relaxed">
                  Plataforma de creación, planificación y programación automatizada de publicaciones comerciales para LinkedIn, Instagram, Facebook, TikTok, YouTube y Google Business Profile mediante integraciones OAuth oficiales.
                </p>
              </div>
              <Link
                href="/marketing"
                className="mt-5 inline-block text-xs font-bold text-[#E04F16] hover:underline"
              >
                Ver SocialPilot Marketing →
              </Link>
            </div>

            <div className="rounded-3xl border border-stone-200 bg-white p-6 flex flex-col justify-between">
              <div>
                <span className="font-mono text-[11px] font-bold uppercase text-[#C2410C]">
                  Producto SaaS 02
                </span>
                <h3 className="mt-2 text-lg font-bold text-stone-950">
                  SocialPilot Carta QR
                </h3>
                <p className="mt-2 text-sm text-stone-600 leading-relaxed">
                  Sistema de cartas digitales interactivas y gestión de catálogo gastronómico en tiempo real para restaurantes, cafeterías y bares.
                </p>
              </div>
              <Link
                href="/menu"
                className="mt-5 inline-block text-xs font-bold text-[#C2410C] hover:underline"
              >
                Ver SocialPilot Carta QR →
              </Link>
            </div>

            <div className="rounded-3xl border border-stone-200 bg-white p-6 flex flex-col justify-between">
              <div>
                <span className="font-mono text-[11px] font-bold uppercase text-[#047857]">
                  Producto SaaS 03
                </span>
                <h3 className="mt-2 text-lg font-bold text-stone-950">
                  SocialPilot Fideliza
                </h3>
                <p className="mt-2 text-sm text-stone-600 leading-relaxed">
                  Programa de fidelización digital, acumulación de visitas, recompensas y terminal validadora en caja para comercios.
                </p>
              </div>
              <Link
                href="/fideliza"
                className="mt-5 inline-block text-xs font-bold text-[#047857] hover:underline"
              >
                Ver SocialPilot Fideliza →
              </Link>
            </div>
          </div>
        </section>

        {/* Compliance & API Governance Section (Specifically helpful for LinkedIn / Meta / Google App Reviewers) */}
        <section className="rounded-3xl border border-stone-200 bg-white p-8 space-y-4">
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-stone-500">
            Cumplimiento Normativo &amp; Gobernanza de APIs (OAuth 2.0)
          </span>
          <h2 className="text-xl font-bold text-stone-950">
            Declaración de Titularidad para Proveedores de Integración (LinkedIn, Meta, Google, TikTok)
          </h2>
          <p className="text-sm leading-relaxed text-stone-600">
            Todas las aplicaciones de desarrollador registradas bajo el nombre <strong>SocialPilot</strong> o <strong>Santisoft</strong> pertenecen y son administradas directamente por <strong>Lezcom SpA</strong>. Los tokens de autorización OAuth otorgados por los usuarios finales se almacenan con cifrado AES-256 y se utilizan exclusivamente para ejecutar las publicaciones y consultas autorizadas por cada cliente dentro de la plataforma, en estricto cumplimiento de la <strong>Ley N° 21.719</strong> sobre Protección de Datos Personales de Chile.
          </p>
          <div className="flex flex-wrap gap-4 pt-2 text-xs font-bold">
            <Link
              href="/es/privacidad"
              className="rounded-xl border border-stone-300 bg-stone-50 px-4 py-2.5 text-stone-800 hover:bg-stone-100"
            >
              Política de Privacidad Oficial →
            </Link>
            <Link
              href="/es/terminos"
              className="rounded-xl border border-stone-300 bg-stone-50 px-4 py-2.5 text-stone-800 hover:bg-stone-100"
            >
              Términos y Condiciones del Servicio →
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200 bg-white py-8 text-center text-xs text-stone-500">
        <p>© {new Date().getFullYear()} Lezcom SpA. Todos los derechos reservados. Operadora oficial de SocialPilot.cl y Santisoft.cl.</p>
      </footer>
    </div>
  );
}
