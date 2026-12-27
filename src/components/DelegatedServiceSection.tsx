"use client";

import Link from "next/link";
import { Briefcase, Check, ArrowRight } from "lucide-react";

const WA_NUMBER = "56934428848";

interface DelegatedServiceSectionProps {
  className?: string;
}

const DELEGATED_PLANS = [
  {
    id: "gestion-rrss",
    title: "Gestión de redes sociales",
    subtitle:
      "Nuestro equipo se hace cargo de tus redes: estrategia, contenido, publicación y comunidad.",
    price: "$350.000",
    priceSuffix: "+ IVA /mes",
    highlighted: false,
    features: [
      "Plan de redes sociales y calendario mensual",
      "Creación de contenido: piezas, copys y edición",
      "Publicación programada y gestión de la comunidad",
      "Informe mensual de resultados",
      "Ejecutivo de cuenta y chat directo por WhatsApp",
    ],
    footnote: null,
    ctaLabel: "Solicitar propuesta",
    waHref: `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(
      "¡Hola! Me interesa delegar mis redes con el plan Gestión de redes sociales ($350.000 + IVA/mes). ¿Podemos conversar?"
    )}`,
  },
  {
    id: "gestion-rrss-ads",
    title: "Gestión de redes + publicidad",
    subtitle:
      "Todo lo anterior, más tus campañas de Google Ads y Meta Ads creadas y optimizadas por nosotros.",
    price: "$490.000",
    priceSuffix: "+ IVA /mes",
    highlighted: true,
    features: [
      "Todo lo de Gestión de redes sociales",
      "Campañas en Google Ads y Meta Ads",
      "Panel de resultados y calendario en vivo",
      "Propuestas de campaña que apruebas tú",
      "Optimización continua de la inversión",
    ],
    footnote: "La inversión publicitaria se paga aparte, directo a Google y Meta.",
    ctaLabel: "Solicitar propuesta",
    waHref: `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(
      "¡Hola! Me interesa delegar mis redes y pauta con el plan Gestión de redes + publicidad ($490.000 + IVA/mes). ¿Podemos conversar?"
    )}`,
  },
] as const;

/**
 * DelegatedServiceSection
 * Bloque oscuro de contraste para clientes que prefieren delegar la operación
 * completa de sus redes sociales y publicidad a nuestro equipo.
 */
export default function DelegatedServiceSection({
  className = "",
}: DelegatedServiceSectionProps) {
  return (
    <div
      className={`rounded-[28px] bg-[#181715] text-white p-7 sm:p-10 lg:p-12 border border-white/10 shadow-2xl relative overflow-hidden ${className}`}
    >
      {/* Brillo sutil de fondo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#E04F26]/15 blur-3xl"
      />

      <div className="relative z-10">
        {/* Badge superior */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#E04F26]/15 border border-[#E04F26]/30 text-xs font-semibold text-[#FF8C69] mb-5">
          <Briefcase className="w-3.5 h-3.5 text-[#FF7A50]" />
          <span>Servicio con equipo</span>
        </div>

        {/* Encabezado */}
        <div className="max-w-2xl mb-8 sm:mb-10">
          <h3 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white">
            ¿Prefieres delegarlo?
          </h3>
          <p className="mt-3 text-sm sm:text-base text-white/75 leading-relaxed">
            Nuestro equipo y nuestros agentes se hacen cargo de tus redes y tu
            publicidad, mientras tú ves todo en vivo desde TENVIKA: cada
            pieza en tu calendario, cada aprobación y cada resultado.
          </p>
          <Link
            href="/agendar"
            className="inline-flex items-center gap-1.5 mt-4 text-sm font-bold text-[#FF7A50] hover:text-[#FF9B7B] transition-colors"
          >
            <span>Agenda una llamada para ver cómo trabajamos</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Tarjetas de servicio delegado */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {DELEGATED_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`rounded-2xl p-6 sm:p-8 flex flex-col justify-between transition-all ${
                plan.highlighted
                  ? "bg-[#251F1C] border-2 border-[#E04F26]/75 shadow-xl shadow-black/30"
                  : "bg-[#22201D] border border-white/10"
              }`}
            >
              <div>
                <h4 className="text-lg sm:text-xl font-black text-white tracking-tight">
                  {plan.title}
                </h4>
                <p className="mt-2 text-xs sm:text-sm text-white/65 leading-relaxed">
                  {plan.subtitle}
                </p>

                {/* Precio */}
                <div className="mt-6 mb-6 flex items-baseline gap-1.5">
                  <span className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                    {plan.price}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-white/55">
                    {plan.priceSuffix}
                  </span>
                </div>

                {/* Lista de beneficios */}
                <ul className="space-y-3">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-white/85"
                    >
                      <Check className="w-4 h-4 text-[#FF7A50] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                {plan.footnote && (
                  <div className="mt-5 rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5 text-[11px] font-medium text-white/60">
                    {plan.footnote}
                  </div>
                )}
              </div>

              <a
                href={plan.waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-7 w-full inline-flex items-center justify-center rounded-xl py-3.5 px-5 text-sm font-bold text-white bg-[#E04F26] hover:bg-[#D64520] transition-colors shadow-lg shadow-black/20"
              >
                {plan.ctaLabel}
              </a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
