"use client";

import Link from "next/link";
import { useState } from "react";
import { FaCheck, FaWhatsapp, FaShieldAlt, FaRocket, FaCrown } from "react-icons/fa";
import { useLivePlans } from "../hooks/useLivePlans";

const WA_NUMBER = "56934428848";

interface MarketingTierCard {
  id: string;
  name: string;
  tagline: string;
  badge?: string;
  cleanBadge?: string;
  originalPriceMonthly: number;
  priceMonthly: number;
  priceAnnual: number;
  networksLabel: string;
  postsLabel: string;
  description: string;
  isFeatured?: boolean;
  ctaText: string;
  ctaHref: string;
  waHref: string;
  features: string[];
  bonusText?: string;
  cleanBonusText?: string;
}

const MARKETING_TIERS: MarketingTierCard[] = [
  {
    id: "esencial",
    name: "Marketing Esencial",
    tagline: "HASTA 2 REDES — 12 POSTEOS / MES",
    originalPriceMonthly: 59990,
    priceMonthly: 49990,
    priceAnnual: 44990,
    networksLabel: "Hasta 2 redes a elección",
    postsLabel: "12 posteos / mes (3 por semana)",
    description:
      "Ideal para negocios locales y profesionales que necesitan presencia constante y profesional sin perder horas cada semana.",
    isFeatured: false,
    ctaText: "Activar Esencial ($49.990)",
    ctaHref: "/confirmar-plan?plan=esencial",
    waHref: `https://wa.me/${WA_NUMBER}?text=%C2%A1Hola!%20Quiero%20consultar%20por%20el%20Plan%20Marketing%20Esencial%20con%20Precio%20Lanzamiento%20(%2449.990%20CLP%2Fmes).`,
    features: [
      "Hasta 2 redes sociales a elección (Instagram, Facebook, TikTok o LinkedIn)",
      "12 publicaciones mensuales completas (3 por semana — sin descontar doble por red)",
      "Hasta 15 diseños y gráficas comerciales al mes con nuestros agentes",
      "4 guiones de Reels + secuencias de Stories listos para grabar",
      "Clonación de Voz de Marca + Escudo Policía Anti-Baneos",
      "Catálogo Central de productos y promociones integrado",
      "Soporte directo por WhatsApp de lunes a viernes",
    ],
  },
  {
    id: "crecimiento",
    name: "Marketing Crecimiento",
    tagline: "HASTA 4 REDES — 30 POSTEOS / MES",
    badge: "MÁS ELEGIDO — ECOSISTEMA INCLUIDO",
    cleanBadge: "MÁS ELEGIDO — ECOSISTEMA INCLUIDO",
    originalPriceMonthly: 99990,
    priceMonthly: 89990,
    priceAnnual: 80990,
    networksLabel: "Hasta 4 redes conectadas",
    postsLabel: "30 posteos / mes (1 diario)",
    description:
      "Para PyMEs que buscan vender todos los días en redes y ahorrar los $450.000+ que cobra una agencia tradicional.",
    isFeatured: true,
    bonusText:
      "ECOSISTEMA INCLUIDO SIN COSTO EXTRA: Incluye SocialPilot Carta QR + SocialPilot Fideliza sincronizados con tu catálogo.",
    cleanBonusText:
      "AHORRO TOTAL DE $44.980/MES: -$10.000 de lanzamiento + Carta QR ($14.990) y Fideliza ($19.990) incluidos sin costo extra mientras sigas activo.",
    ctaText: "Activar Crecimiento ($89.990)",
    ctaHref: "/confirmar-plan?plan=crecimiento",
    waHref: `https://wa.me/${WA_NUMBER}?text=%C2%A1Hola!%20Quiero%20activar%20Marketing%20Crecimiento%20con%20Precio%20Lanzamiento%20(%2489.990%20CLP%2Fmes)%20y%20ecosistema%20incluido.`,
    features: [
      "Hasta 4 redes conectadas: Instagram, Facebook, TikTok y LinkedIn",
      "30 publicaciones mensuales completas (presencia diaria todo el mes)",
      "Hasta 45 diseños y carruseles mensuales con nuestros agentes",
      "15 guiones y videos cortos (Reels / TikTok) al mes",
      "Estrategia Mensual + Radar de Nicho + Espía de Competencia",
      "Pack Publicidad Lista (Meta & Google Ads)",
      "SocialPilot Carta QR + SocialPilot Fideliza incluidos gratis",
      "Atención prioritaria por WhatsApp",
    ],
  },
  {
    id: "escala",
    name: "Marketing Escala",
    tagline: "TODAS LAS REDES — 60 POSTEOS / MES",
    badge: "MULTI-MARCA Y ALTO VOLUMEN",
    cleanBadge: "MULTI-MARCA Y ALTO VOLUMEN",
    originalPriceMonthly: 159990,
    priceMonthly: 149990,
    priceAnnual: 134990,
    networksLabel: "Todas las redes (hasta 7)",
    postsLabel: "60 posteos / mes (2 diarios)",
    description:
      "Para marcas establecidas, comercios de alto ritmo o negocios con sucursales que operan en todos los canales.",
    isFeatured: false,
    bonusText:
      "INCLUYE HASTA 2 MARCAS / SUCURSALES + Blog SEO + SocialPilot Carta QR y Fideliza completos.",
    cleanBonusText:
      "Incluye hasta 2 marcas o sucursales, módulo Blog SEO y SocialPilot Carta QR + Fideliza completos.",
    ctaText: "Activar Escala ($149.990)",
    ctaHref: "/confirmar-plan?plan=escala",
    waHref: `https://wa.me/${WA_NUMBER}?text=%C2%A1Hola!%20Me%20interesa%20Marketing%20Escala%20con%20Precio%20Lanzamiento%20(%24149.990%20CLP%2Fmes).`,
    features: [
      "Todas las redes disponibles: IG, FB, TikTok, LinkedIn, Google Negocio, YouTube y X",
      "60 publicaciones mensuales completas (hasta 2 diarias o campañas simultáneas)",
      "Hasta 100 diseños comerciales y 30 Reels / videos cortos al mes",
      "Hasta 2 marcas o sucursales administradas desde la misma cuenta",
      "Módulo Blog SEO + Radar de Nicho + Meta & Google Ads",
      "SocialPilot Carta QR + SocialPilot Fideliza incluidos sin costo extra",
      "Soporte VIP prioritario por WhatsApp",
    ],
  },
];

const LOCAL_MODULE_PLANS = [
  {
    id: "carta_qr",
    name: "Solo Carta QR",
    priceMonthly: 14990,
    listPrice: null as number | null,
    badge: "Gastronomía",
    dotColor: "#D96B27",
    desc: "Carta digital interactiva, disponibilidad en vivo, atributos editables y QR imprimible.",
    href: "/confirmar-plan?plan=carta_qr",
    accent: "amber",
  },
  {
    id: "fideliza",
    name: "Solo Fideliza",
    priceMonthly: 19990,
    listPrice: null as number | null,
    badge: "Club VIP",
    dotColor: "#1EA866",
    desc: "Tarjetas de sellos/puntos sin descargar apps y Terminal de Caja con PIN antifraude.",
    href: "/confirmar-plan?plan=fideliza",
    accent: "emerald",
  },
  {
    id: "qr_fideliza",
    name: "Combo Local (QR + Fideliza)",
    priceMonthly: 29990,
    listPrice: 34980,
    badge: "Ahorra $4.990/mes",
    dotColor: "#E04F26",
    desc: "Carta QR + Club de Fidelización conectados sobre un solo catálogo central.",
    href: "/confirmar-plan?plan=qr_fideliza",
    accent: "orange",
  },
];

interface PricingPlansProps {
  theme?: "coral" | "legacy";
}

export default function PricingPlans({ theme = "legacy" }: PricingPlansProps) {
  const [billingCycle, setBillingCycle] = useState<"mensual" | "anual">("mensual");
  const { resolvePrices } = useLivePlans();

  const resolvedMarketingTiers = MARKETING_TIERS.map((tier) => {
    const live = resolvePrices(tier.id, tier.priceMonthly);
    const activePrice = billingCycle === "anual" ? live.annualMonthly : live.monthly;
    return {
      ...tier,
      priceMonthly: live.monthly,
      priceAnnual: live.annualMonthly,
      originalPriceMonthly:
        live.originalPrice ??
        (tier.originalPriceMonthly > live.monthly ? tier.originalPriceMonthly : 0),
      ctaText: `Activar ${tier.name.replace(/^Marketing\s+/i, "")} ($${activePrice.toLocaleString("es-CL")})`,
    };
  });

  const resolvedLocalPlans = LOCAL_MODULE_PLANS.map((mod) => {
    const live = resolvePrices(mod.id, mod.priceMonthly);
    return {
      ...mod,
      priceMonthly: live.monthly,
    };
  });

  if (theme === "coral") {
    return (
      <div className="space-y-14">
        {/* Billing Toggle */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#ECE8E0] border border-[#DFDAD0]">
            <button
              type="button"
              onClick={() => setBillingCycle("mensual")}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                billingCycle === "mensual"
                  ? "bg-[#181715] text-white"
                  : "text-[#635E57] hover:text-[#181715]"
              }`}
            >
              Suscripción Mensual
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("anual")}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                billingCycle === "anual"
                  ? "bg-[#181715] text-white"
                  : "text-[#635E57] hover:text-[#181715]"
              }`}
            >
              <span>Facturación Anual</span>
              <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold bg-[#1EA866]/15 text-[#1EA866]">
                -10%
              </span>
            </button>
          </div>
        </div>

        {/* Launch Price-Lock & Assisted Onboarding Strip */}
        <div className="max-w-4xl mx-auto rounded-xl border border-[#E04F26]/25 bg-[#E04F26]/5 px-4 py-3 text-center text-xs text-[#181715] leading-relaxed">
          <span className="font-mono font-bold uppercase text-[#E04F26]">Tarifa lanzamiento congelada:</span>{" "}
          activando en esta cohorte mantienes tu descuento mensual mientras tu plan siga activo. Incluye carga inicial asistida de tu catálogo en 48 hrs (10 cupos por semana).
        </div>

        {/* 3 Marketing Launch Tiers */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch max-w-6xl mx-auto">
          {resolvedMarketingTiers.map((plan) => {
            const currentPrice = billingCycle === "anual" ? plan.priceAnnual : plan.priceMonthly;
            return (
              <div
                key={plan.id}
                className={`relative rounded-2xl p-7 flex flex-col justify-between transition-colors ${
                  plan.isFeatured
                    ? "bg-[#181715] text-[#F6F4EF] border-2 border-[#181715] shadow-lg overflow-hidden"
                    : "bg-white text-[#181715] border border-[#DFDAD0] hover:border-[#181715]/30"
                }`}
              >
                <div className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-[10px] font-bold tracking-wider uppercase ${
                          plan.isFeatured ? "text-[#E04F26]" : "text-[#635E57]"
                        }`}
                      >
                        {plan.tagline}
                      </span>
                      {plan.cleanBadge && (
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${
                            plan.isFeatured
                              ? "bg-[#E04F26] text-white"
                              : "bg-[#ECE8E0] text-[#181715]"
                          }`}
                        >
                          {plan.id === "crecimiento" ? "Más elegido" : "2 marcas"}
                        </span>
                      )}
                    </div>
                    <h3
                      className={`text-2xl font-bold mt-2 ${
                        plan.isFeatured ? "text-white" : "text-[#181715]"
                      }`}
                    >
                      {plan.name}
                    </h3>
                    <p
                      className={`text-xs mt-2 leading-relaxed min-h-[36px] ${
                        plan.isFeatured ? "text-stone-300" : "text-[#635E57]"
                      }`}
                    >
                      {plan.description}
                    </p>
                  </div>

                  {/* Pricing */}
                  <div
                    className={`py-4 border-y ${
                      plan.isFeatured ? "border-white/10" : "border-[#ECE8E0]"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`font-mono text-xs line-through ${
                          plan.isFeatured ? "text-stone-400" : "text-stone-400"
                        }`}
                      >
                        ${plan.originalPriceMonthly.toLocaleString("es-CL")} / mes
                      </span>
                      <span className="rounded bg-[#1EA866]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#1EA866]">
                        Lanzamiento
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span
                        className={`font-mono text-4xl font-bold tracking-tight ${
                          plan.isFeatured ? "text-white" : "text-[#181715]"
                        }`}
                      >
                        ${currentPrice.toLocaleString("es-CL")}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          plan.isFeatured ? "text-stone-400" : "text-[#635E57]"
                        }`}
                      >
                        CLP / mes (IVA incl.)
                      </span>
                    </div>
                  </div>

                  {plan.cleanBonusText && (
                    <div
                      className={`p-3 rounded-xl text-xs font-medium leading-relaxed ${
                        plan.isFeatured
                          ? "bg-white/5 border border-white/10 text-amber-200"
                          : "bg-[#FAF9F6] border border-[#DFDAD0] text-[#181715]"
                      }`}
                    >
                      {plan.cleanBonusText}
                    </div>
                  )}

                  <ul
                    className={`space-y-2.5 text-xs ${
                      plan.isFeatured ? "text-stone-200" : "text-[#3F3B36]"
                    }`}
                  >
                    {plan.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="text-[#1EA866] font-bold mt-0.5 shrink-0">✓</span>
                        <span className="leading-snug">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div
                  className={`pt-6 mt-6 border-t space-y-2 ${
                    plan.isFeatured ? "border-white/10" : "border-[#ECE8E0]"
                  }`}
                >
                  <Link
                    href={`${plan.ctaHref}&billing=${billingCycle}`}
                    className={`w-full py-3.5 rounded-xl text-xs font-semibold flex items-center justify-center transition-colors text-center ${
                      plan.isFeatured
                        ? "bg-[#E04F26] hover:bg-[#C7401B] text-white"
                        : "bg-[#181715] hover:bg-stone-800 text-white"
                    }`}
                  >
                    <span>{plan.ctaText}</span>
                  </Link>
                  <a
                    href={plan.waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-full py-2 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors text-center ${
                      plan.isFeatured
                        ? "text-stone-300 hover:text-white"
                        : "text-[#635E57] hover:text-[#181715]"
                    }`}
                  >
                    <FaWhatsapp className="text-xs text-[#1EA866]" /> Consultar por WhatsApp
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {/* Standalone Local Modules */}
        <div className="max-w-6xl mx-auto space-y-6 pt-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#DFDAD0] pb-4">
            <div>
              <h4 className="text-xl font-bold text-[#181715]">
                ¿Solo necesitas Carta QR o Club de Fidelización?
              </h4>
            </div>
            <span className="text-xs text-[#635E57]">
              Sin contratar Marketing — Catálogo central incluido
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {resolvedLocalPlans.map((mod) => {
              const displayPrice =
                billingCycle === "anual" ? Math.round(mod.priceMonthly * 0.9) : mod.priceMonthly;
              return (
                <div
                  key={mod.id}
                  className="border-t-2 border-[#181715] pt-5 flex flex-col justify-between"
                >
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#635E57]">
                      {mod.badge}
                    </span>
                    <h5 className="text-lg font-bold text-[#181715] mt-1">{mod.name}</h5>
                    <p className="text-xs text-[#635E57] mt-1.5 leading-relaxed">{mod.desc}</p>
                    <div className="mt-4 flex items-baseline gap-1.5">
                      {mod.listPrice && (
                        <span className="font-mono text-xs line-through text-stone-400">
                          ${mod.listPrice.toLocaleString("es-CL")}
                        </span>
                      )}
                      <span className="font-mono text-3xl font-bold text-[#181715]">
                        ${displayPrice.toLocaleString("es-CL")}
                      </span>
                      <span className="text-xs text-[#635E57]">CLP/mes</span>
                    </div>
                  </div>
                  <Link
                    href={`${mod.href}&billing=${billingCycle}`}
                    className="mt-5 block w-full py-2.5 rounded-lg border border-[#181715] bg-white hover:bg-[#181715] text-[#181715] hover:text-white text-center text-xs font-semibold transition-colors"
                  >
                    Activar {mod.name}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>

        {/* VIP Done-With-You */}
        <div className="max-w-5xl mx-auto p-6 sm:p-8 rounded-2xl bg-[#1E1B18] border border-[#E59866]/30 text-[#F4ECE2] flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#F2DC4E]">
                Servicio Ejecutivo Done-With-You — Piloto Automático VIP
              </span>
              <span className="inline-flex items-center rounded bg-[#F2DC4E]/15 border border-[#F2DC4E]/35 px-2 py-0.5 font-mono text-[10px] font-bold text-[#F2DC4E]">
                Cupo limitado: máx. 5 locales/mes
              </span>
            </div>
            <h4 className="text-lg sm:text-xl font-bold text-white">
              ¿Prefieres que nuestro equipo opere las campañas junto a ti?
            </h4>
            <p className="text-xs sm:text-sm text-stone-300 max-w-xl leading-relaxed">
              Incluye el ecosistema completo (Marketing + Carta QR + Fideliza) más <strong>2 sesiones ejecutivas al mes por Zoom</strong>, ajuste mensual de pauta y atención directa por WhatsApp.
            </p>
          </div>
          <div className="shrink-0 text-center md:text-right space-y-2">
            <div>
              <span className="font-mono text-xs line-through text-stone-400 block">$349.990/mes</span>
              <span className="font-mono text-3xl font-bold text-white">$249.990</span>
              <span className="text-xs text-stone-400"> CLP/mes</span>
              <span className="block text-[11px] font-mono text-[#6EBF8B] mt-0.5">
                Ahorras $100.000/mes sobre tarifa lista
              </span>
            </div>
            <Link
              href={`/confirmar-plan?plan=piloto_automatico&billing=${billingCycle}`}
              className="inline-block px-5 py-2.5 rounded-lg bg-[#E59866] hover:bg-[#d88956] text-[#15110E] text-xs font-bold transition-colors"
            >
              Solicitar Piloto Automático
            </Link>
          </div>
        </div>

        {/* Zero Risk Guarantee */}
        <div className="max-w-4xl mx-auto border-t border-[#DFDAD0] pt-8 flex flex-col sm:flex-row items-center justify-between gap-5 text-center sm:text-left">
          <div className="space-y-1 flex-1">
            <h4 className="text-sm sm:text-base font-bold text-[#181715]">
              Garantía Cero Riesgo de 7 Días
            </h4>
            <p className="text-xs text-[#635E57] leading-relaxed">
              Si en tu primera semana sientes que la plataforma no te ahorra al menos <strong>10 horas de trabajo al mes</strong> o no quedas conforme, te devolvemos el <strong>100% de tu dinero sin preguntas</strong>. Sin contratos de amarre.
            </p>
          </div>
          <a
            href={`https://wa.me/${WA_NUMBER}?text=%C2%A1Hola!%20Quiero%20hacer%20una%20consulta%20antes%20de%20contratar%20un%20plan%20de%20SocialPilot.`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-lg bg-[#1EA866] hover:bg-[#178a53] text-white text-xs font-semibold shrink-0 transition-colors"
          >
            Consultar por WhatsApp
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {/* Toggle Facturación Mensual / Anual */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3" data-reveal>
        <div className="inline-flex items-center p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-inner">
          <button
            onClick={() => setBillingCycle("mensual")}
            className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              billingCycle === "mensual"
                ? "bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/25"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Suscripción Mensual
          </button>
          <button
            onClick={() => setBillingCycle("anual")}
            className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-1.5 ${
              billingCycle === "anual"
                ? "bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/25"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Facturación Anual{" "}
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
              -10% OFF
            </span>
          </button>
        </div>
      </div>

      {/* Grid de 3 Planes de SocialPilot Marketing */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch max-w-6xl mx-auto" data-reveal>
        {resolvedMarketingTiers.map((plan) => {
          const currentPrice = billingCycle === "anual" ? plan.priceAnnual : plan.priceMonthly;

          return (
            <div
              key={plan.id}
              className={`relative rounded-3xl p-7 sm:p-9 flex flex-col justify-between transition-all duration-300 shadow-xl ${
                plan.isFeatured
                  ? "bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-2 border-orange-500 shadow-orange-500/20 lg:-translate-y-2 text-white"
                  : "bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              {plan.badge && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 text-[11px] font-black uppercase tracking-wider px-4 py-1 rounded-full shadow-lg whitespace-nowrap">
                  {plan.badge}
                </div>
              )}

              <div className="space-y-6">
                <div>
                  <span className="text-[11px] font-mono font-bold tracking-widest uppercase text-orange-600 dark:text-orange-400">
                    {plan.tagline}
                  </span>
                  <h3 className={`text-2xl font-black mt-1 ${plan.isFeatured ? "text-white" : "text-slate-900 dark:text-white"}`}>
                    {plan.name}
                  </h3>
                  <p className={`text-xs mt-2 leading-relaxed min-h-[36px] ${plan.isFeatured ? "text-slate-300" : "text-slate-600 dark:text-slate-300"}`}>
                    {plan.description}
                  </p>
                </div>

                {/* Precio Lista vs Lanzamiento */}
                <div className={`py-4 border-y ${plan.isFeatured ? "border-slate-800/80" : "border-slate-200 dark:border-slate-800/80"}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs text-slate-400 dark:text-slate-500 line-through font-semibold">
                      ${plan.originalPriceMonthly.toLocaleString("es-CL")} / mes
                    </span>
                    <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                      Precio Lanzamiento
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className={`text-4xl sm:text-5xl font-black tracking-tight ${plan.isFeatured ? "text-white" : "text-slate-900 dark:text-white"}`}>
                      ${currentPrice.toLocaleString("es-CL")}
                    </span>
                    <span className={`text-xs font-medium ${plan.isFeatured ? "text-slate-400" : "text-slate-500 dark:text-slate-400"}`}>
                      CLP / mes · IVA incluido
                    </span>
                  </div>
                  <div className={`text-[11px] mt-1 font-medium ${plan.isFeatured ? "text-slate-400" : "text-slate-500 dark:text-slate-400"}`}>
                    {billingCycle === "anual"
                      ? "Facturado anualmente con 10% adicional incluido"
                      : "Descuento de lanzamiento por tiempo limitado · Sin amarres"}
                  </div>
                </div>

                {plan.bonusText && (
                  <div className={`p-3.5 rounded-2xl text-xs font-semibold leading-relaxed ${plan.isFeatured ? "bg-orange-500/10 border border-orange-500/30 text-orange-200" : "bg-orange-50 dark:bg-orange-500/10 border border-orange-200 dark:border-orange-500/30 text-orange-800 dark:text-orange-200"}`}>
                    {plan.bonusText}
                  </div>
                )}

                <div className="space-y-3">
                  <span className={`text-[11px] font-bold uppercase tracking-wider block ${plan.isFeatured ? "text-slate-400" : "text-slate-500 dark:text-slate-400"}`}>
                    Qué incluye tu plan:
                  </span>
                  <ul className={`space-y-2.5 text-xs ${plan.isFeatured ? "text-slate-300" : "text-slate-600 dark:text-slate-300"}`}>
                    {plan.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="text-emerald-500 dark:text-emerald-400 font-bold mt-0.5 shrink-0">
                          <FaCheck className="text-[10px]" />
                        </span>
                        <span className="leading-snug">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className={`pt-8 mt-6 border-t space-y-2.5 ${plan.isFeatured ? "border-slate-800/80" : "border-slate-200 dark:border-slate-800/80"}`}>
                <Link
                  href={`${plan.ctaHref}&billing=${billingCycle}`}
                  className={`w-full py-4 rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all shadow-xl text-center !text-white ${
                    plan.isFeatured
                      ? "bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-orange-500/30 hover:-translate-y-0.5"
                      : "bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white border border-slate-800 dark:border-slate-700"
                  }`}
                >
                  <FaRocket className="text-xs" /> {plan.ctaText}
                </Link>
                <a
                  href={plan.waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-full py-2.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all text-center ${
                    plan.isFeatured
                      ? "text-emerald-300 hover:text-white hover:bg-white/5"
                      : "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                  }`}
                >
                  <FaWhatsapp className="text-sm" /> ¿Dudas? Consultar este plan por WhatsApp
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {/* Módulos Independientes para tu Local (Carta QR y Fideliza) */}
      <div className="max-w-6xl mx-auto space-y-4" data-reveal>
        <div className="text-center">
          <span className="text-[11px] font-black uppercase tracking-widest text-orange-600 dark:text-orange-400">
            ¿Solo necesitas Carta QR o Club de Fidelización?
          </span>
          <h4 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1">
            Contrata nuestros módulos en local de forma independiente
          </h4>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {resolvedLocalPlans.map((mod) => {
            const displayPrice =
              billingCycle === "anual" ? Math.round(mod.priceMonthly * 0.9) : mod.priceMonthly;
            return (
              <div
                key={mod.id}
                className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between shadow-sm"
              >
                <div>
                  <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {mod.badge}
                  </span>
                  <h5 className="text-lg font-black text-slate-900 dark:text-white mt-2">{mod.name}</h5>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">{mod.desc}</p>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    {mod.listPrice && (
                      <span className="text-xs line-through text-slate-400 font-semibold">
                        ${mod.listPrice.toLocaleString("es-CL")}
                      </span>
                    )}
                    <span className="text-3xl font-black text-slate-900 dark:text-white">
                      ${displayPrice.toLocaleString("es-CL")}
                    </span>
                    <span className="text-xs text-slate-500">CLP/mes</span>
                  </div>
                </div>
                <Link
                  href={`${mod.href}&billing=${billingCycle}`}
                  className="mt-5 block w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-center text-xs font-black transition-all"
                >
                  Activar {mod.name} →
                </Link>
              </div>
            );
          })}
        </div>
      </div>

      {/* Servicio VIP Done-With-You aparte */}
      <div
        className="max-w-4xl mx-auto p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-indigo-950 via-slate-950 to-slate-900 border border-indigo-500/40 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl"
        data-reveal
      >
        <div className="space-y-2 text-center md:text-left">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-400">
            <FaCrown /> Servicio Ejecutivo Done-With-You · Piloto Automático VIP
          </span>
          <h4 className="text-lg sm:text-xl font-black">
            ¿Prefieres que nuestro equipo opere las campañas junto a ti?
          </h4>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
            Incluye el ecosistema completo (Marketing + Carta QR + Fideliza) más <strong>2 sesiones ejecutivas al mes por Zoom</strong>, optimización de perfil y soporte VIP 1-a-1 por WhatsApp.
          </p>
        </div>
        <div className="shrink-0 text-center md:text-right space-y-2">
          <div>
            <span className="text-xs line-through text-slate-400 block">$349.990/mes</span>
            <span className="text-3xl font-black text-white">$249.990</span>
            <span className="text-xs text-slate-400"> CLP/mes</span>
          </div>
          <Link
            href={`/confirmar-plan?plan=piloto_automatico&billing=${billingCycle}`}
            className="inline-block px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition-all"
          >
            Solicitar Piloto Automático →
          </Link>
        </div>
      </div>

      {/* Garantía Cero Riesgo de 7 Días */}
      <div
        className="max-w-3xl mx-auto p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900/90 border border-emerald-500/40 shadow-xl shadow-emerald-500/10 flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left"
        data-reveal
      >
        <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-2xl shrink-0">
          <FaShieldAlt />
        </div>
        <div className="space-y-1.5 flex-1">
          <h4 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
            Garantía Cero Riesgo de 7 Días
          </h4>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Si en tu primera semana sientes que la plataforma no te ahorra al menos <strong>10 horas de trabajo al mes</strong> o
            no quedas 100% satisfecho, te devolvemos el <strong>100% de tu dinero sin preguntas</strong>. Sin contratos de amarre.
          </p>
        </div>
        <a
          href={`https://wa.me/${WA_NUMBER}?text=%C2%A1Hola!%20Quiero%20hacer%20una%20consulta%20antes%20de%20contratar%20un%20plan%20de%20SocialPilot.`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shrink-0 transition-all shadow"
        >
          Consultar por WhatsApp
        </a>
      </div>
    </div>
  );
}
