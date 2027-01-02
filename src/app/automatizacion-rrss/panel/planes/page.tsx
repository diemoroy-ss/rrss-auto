"use client";
import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { auth, db } from "../../../../lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { normalizePlanId, PLAN_CONFIGS, LOCAL_PLANS_ORDER, PlanId, resolveSubscriptionExpiry, SubscriptionExpiryInfo } from "../../../../lib/plans";
import { useProfile } from "../../../../contexts/ProfileContext";
import { useLivePlans } from "../../../../hooks/useLivePlans";
import {
  SAAS_MODULES_CATALOG,
  SaasModuleId,
  isGeneralAdmin,
} from "../../../../lib/saas-modules";
import { FaWhatsapp, FaStar, FaCrown } from "react-icons/fa";
import DelegatedServiceSection from "../../../../components/DelegatedServiceSection";

interface PyMEPlanItem {
  id: "free" | "esencial" | "crecimiento" | "escala";
  name: string;
  tagline: string;
  badge?: string;
  originalPriceMonthly?: number;
  priceMonthly: number;
  priceAnnualMonthly: number;
  annualSinglePrice: number;
  description: string;
  isFeatured?: boolean;
  bonusText?: string;
  ctaText: string;
  features: string[];
}

interface UserSubscriptionInfo {
  rawPlan: string;
  role: string;
  email: string;
  status: string;
  billingCycle: string;
  validUntil: string | null;
  expiry: SubscriptionExpiryInfo | null;
}

const OFFICIAL_PYME_PLANS: PyMEPlanItem[] = [
  {
    id: "free",
    name: "Prueba 7 Días",
    tagline: "DEMO SIN TARJETA",
    priceMonthly: 0,
    priceAnnualMonthly: 0,
    annualSinglePrice: 0,
    description: "Conoce la plataforma y prueba el flujo de nuestros agentes durante 7 días.",
    ctaText: "Prueba Gratuita",
    features: [
      "5 publicaciones de prueba por 7 días",
      "5 diseños con nuestros agentes",
      "Hasta 2 redes sociales conectadas",
      "Acceso al Catálogo Central de productos",
    ],
  },
  {
    id: "esencial",
    name: "Marketing Esencial",
    tagline: "2 REDES · 12 POSTEOS/MES",
    badge: "PRECIO LANZAMIENTO (-$10.000)",
    originalPriceMonthly: 59990,
    priceMonthly: 49990,
    priceAnnualMonthly: 44990,
    annualSinglePrice: 539890,
    description: "Presencia activa (3 veces por semana) en hasta 2 redes sociales a elección.",
    ctaText: "Elegir Esencial ($49.990)",
    features: [
      "Hasta 2 redes a elección (IG, FB, TikTok o LinkedIn)",
      "12 publicaciones mensuales completas (1 pieza = 1 posteo)",
      "Hasta 15 diseños comerciales con tu logo y colores",
      "4 Guiones de Reels + Stories listos para grabar",
      "Escudo Policía Anti-Baneos + Voz de Marca",
      "Soporte directo por WhatsApp de lunes a viernes",
    ],
  },
  {
    id: "crecimiento",
    name: "Marketing Crecimiento",
    tagline: "4 REDES · 30 POSTEOS/MES",
    badge: "🔥 MÁS ELEGIDO · ECOSISTEMA INCLUIDO",
    originalPriceMonthly: 99990,
    priceMonthly: 89990,
    priceAnnualMonthly: 80990,
    annualSinglePrice: 971890,
    isFeatured: true,
    bonusText: "🎁 INCLUYE GRATIS TENVIKA Carta QR + TENVIKA Fideliza sincronizados con tu Catálogo Central.",
    description: "Presencia diaria (30 posteos/mes) en 4 redes con Radar de Nicho, Ads y los 3 módulos conectados.",
    ctaText: "Elegir Crecimiento ($89.990)",
    features: [
      "Hasta 4 redes: Instagram, Facebook, TikTok y LinkedIn",
      "30 publicaciones mensuales completas (1 diaria)",
      "Hasta 45 diseños comerciales + 15 Reels / videos cortos",
      "Estrategia Mensual + Radar de Nicho + Espía de Competencia",
      "Pack Publicidad Lista (Meta & Google Ads)",
      "TENVIKA Carta QR + TENVIKA Fideliza incluidos",
      "Atención prioritaria por WhatsApp",
    ],
  },
  {
    id: "escala",
    name: "Marketing Escala",
    tagline: "TODAS LAS REDES · 60 POSTEOS/MES",
    badge: "⚡ MULTI-MARCA & ALTO VOLUMEN",
    originalPriceMonthly: 159990,
    priceMonthly: 149990,
    priceAnnualMonthly: 134990,
    annualSinglePrice: 1619890,
    isFeatured: false,
    bonusText: "🏢 HASTA 2 MARCAS / SUCURSALES + Blog SEO + Carta QR y Fideliza completos incluidos.",
    description: "Para marcas de alto volumen que publican hasta 2 veces al día en todos los canales.",
    ctaText: "Elegir Escala ($149.990)",
    features: [
      "Todas las redes (IG, FB, TikTok, LinkedIn, Google Negocio, YouTube, X)",
      "60 publicaciones mensuales completas + hasta 100 diseños",
      "30 Reels / videos cortos al mes con nuestros agentes",
      "Hasta 2 marcas o sucursales en una misma cuenta",
      "Módulo Blog SEO + Radar de Nicho + Ads",
      "TENVIKA Carta QR + TENVIKA Fideliza incluidos",
      "Soporte VIP prioritario por WhatsApp",
    ],
  },
];

function formatDateEsCl(raw: any): string | null {
  if (!raw) return null;
  try {
    let dateObj: Date | null = null;
    if (typeof raw?.toDate === "function") {
      dateObj = raw.toDate();
    } else if (typeof raw === "number") {
      dateObj = new Date(raw);
    } else if (typeof raw === "string") {
      const parsed = new Date(raw);
      if (!Number.isNaN(parsed.getTime())) dateObj = parsed;
    }
    if (!dateObj || Number.isNaN(dateObj.getTime())) return null;
    return dateObj.toLocaleDateString("es-CL", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return null;
  }
}

function getStatusBadge(status: string, isAdmin: boolean, normalizedPlan: PlanId) {
  if (isAdmin) {
    return {
      label: "Acceso Administrador",
      cls: "bg-indigo-100 text-indigo-800 border-indigo-200",
    };
  }
  const s = (status || "").toLowerCase();
  if (s === "expired" || s === "suspended") {
    return {
      label: s === "suspended" ? "Suspendida" : "Vencida",
      cls: "bg-rose-100 text-rose-800 border-rose-200",
    };
  }
  if (s === "pending_payment") {
    return {
      label: "Pago Pendiente",
      cls: "bg-amber-100 text-amber-800 border-amber-200",
    };
  }
  if (s === "trial" || normalizedPlan === "free") {
    return {
      label: "En Prueba",
      cls: "bg-amber-100 text-amber-800 border-amber-200",
    };
  }
  return {
    label: "Suscripción Activa",
    cls: "bg-emerald-100 text-emerald-800 border-emerald-200",
  };
}

export default function PlanesPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-slate-400 font-bold text-sm">Cargando planes...</div>}>
      <PlanesPageContent />
    </Suspense>
  );
}

function PlanesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedModule = searchParams.get("modulo") as SaasModuleId | null;
  const { activeProfile, contractedModules, planConfig } = useProfile();
  const { resolvePrices } = useLivePlans();
  const [subInfo, setSubInfo] = useState<UserSubscriptionInfo>({
    rawPlan: "free",
    role: "user",
    email: "",
    status: "active",
    billingCycle: "monthly",
    validUntil: null,
    expiry: null,
  });
  const [isAnnual, setIsAnnual] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const d = await getDoc(doc(db, "users", user.uid));
          if (d.exists()) {
            const data = d.data();
            const userEmail = user.email || data.email || "";
            const userRole = data.role || "user";
            const expiryInfo = resolveSubscriptionExpiry(data, isGeneralAdmin(userEmail, userRole));

            setSubInfo({
              rawPlan: data.plan || "free",
              role: userRole,
              email: userEmail,
              status:
                data.commercialMeta?.status ||
                data.subscriptionStatus ||
                (data.plan && data.plan !== "free" ? "active" : "trial"),
              billingCycle: data.commercialMeta?.billingCycle || data.billingCycle || "monthly",
              validUntil: expiryInfo.formattedDate,
              expiry: expiryInfo,
            });
          }
        } catch (e) {
          console.error("Error fetching user plan:", e);
        }
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const normalizedUserPlan = normalizePlanId(subInfo.rawPlan);
  const currentPlanMeta = PLAN_CONFIGS[normalizedUserPlan] || PLAN_CONFIGS.free;
  const isAdminUser = isGeneralAdmin(subInfo.email, subInfo.role);
  const statusBadge = getStatusBadge(subInfo.status, isAdminUser, normalizedUserPlan);

  const allModulesActive =
    contractedModules.marketing && contractedModules.qr && contractedModules.fideliza;

  // Si el usuario está en Prueba Gratuita (free), mostrar TODOS los planes locales para que pueda contratar el que está probando.
  // Si ya tiene un plan pago, mostrar solo los módulos locales que aún no tiene activos.
  const isFreeTrial = normalizedUserPlan === "free";
  const availableLocalPlans = LOCAL_PLANS_ORDER.filter((localPlanId) => {
    if (isFreeTrial) return true;
    if (localPlanId === "carta_qr") return !contractedModules.qr;
    if (localPlanId === "fideliza") return !contractedModules.fideliza;
    if (localPlanId === "qr_fideliza") return !contractedModules.qr && !contractedModules.fideliza;
    return true;
  });

  const activeModuleNames = (["marketing", "qr", "fideliza"] as SaasModuleId[])
    .filter((id) => contractedModules[id])
    .map((id) => SAAS_MODULES_CATALOG[id].shortName);

  const allowedBrandsCount = Math.max(
    Number(planConfig?.maxAccounts || 0),
    currentPlanMeta.maxBusinesses
  );

  const handleSubscribe = async (planId: string) => {
    if (planId === "free") return;
    router.push(`/confirmar-plan?plan=${encodeURIComponent(planId)}&billing=${isAnnual ? 'anual' : 'mensual'}&from=panel`);
  };

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6">
      {/* Encabezado */}
      <div className="text-left mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-100 border border-orange-200 text-orange-800 text-xs font-black uppercase tracking-wider mb-4">
          <FaStar className="text-orange-500 text-[10px]" />
          <span>Planes Oficiales PyME</span>
        </div>

        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 mb-4 tracking-tight leading-tight">
          Tu Plan de <span className="bg-gradient-to-r from-orange-600 via-amber-600 to-orange-500 bg-clip-text text-transparent">Automatización con Agentes</span>
        </h1>
        <p className="text-slate-600 text-base sm:text-lg max-w-2xl font-medium mb-8">
          Elige el nivel de aceleración que necesita tu marca. Sin contratos de permanencia, cancelas cuando quieras.
        </p>

        {/* Toggle Facturación Mensual / Anual */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-2xl w-fit border border-slate-200 shadow-inner">
            <button
              type="button"
              onClick={() => setIsAnnual(false)}
              className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                !isAnnual
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Suscripción Mensual
            </button>
            <button
              type="button"
              onClick={() => setIsAnnual(true)}
              className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center gap-2 cursor-pointer ${
                isAnnual
                  ? "bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/20"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <span>Facturación Anual</span>
              <span
                className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                  isAnnual
                    ? "bg-white/20 text-white border border-white/30"
                    : "bg-emerald-100 text-emerald-700 border border-emerald-200"
                }`}
              >
                -10% OFF
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Resumen de Tu Plan Actual (visible de inmediato al entrar) */}
      <div className="mb-8 rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 border border-indigo-500/30 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-white/10">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-400">
                <FaCrown /> Tu Plan Actual
              </span>
              <span
                className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${statusBadge.cls}`}
              >
                {statusBadge.label}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              {loading ? "Cargando tu plan..." : currentPlanMeta.name}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              {currentPlanMeta.description}
            </p>
          </div>

          <div className="lg:text-right shrink-0 space-y-1">
            {currentPlanMeta.priceClp > 0 ? (
              <>
                <div className="flex items-baseline lg:justify-end gap-1.5">
                  <span className="text-3xl sm:text-4xl font-black text-white">
                    ${currentPlanMeta.priceClp.toLocaleString("es-CL")}
                  </span>
                  <span className="text-xs font-bold text-slate-300">CLP / mes · IVA incl.</span>
                </div>
                <p className="text-xs text-slate-400 font-medium">
                  Ciclo:{" "}
                  {subInfo.billingCycle === "annual"
                    ? "Facturación Anual"
                    : subInfo.billingCycle === "custom"
                    ? "Plan Personalizado"
                    : "Suscripción Mensual"}
                </p>
              </>
            ) : (
              <div className="flex items-baseline lg:justify-end gap-1.5">
                <span className="text-3xl font-black text-white">$0</span>
                <span className="text-xs font-bold text-slate-300">CLP · Prueba Gratuita</span>
              </div>
            )}
            {subInfo.expiry?.formattedDate && (
              <div className="mt-2 flex flex-col lg:items-end gap-1.5">
                <p className="text-xs font-semibold text-slate-300">
                  Fecha de término: <span className="text-white font-black">{subInfo.expiry.formattedDate}</span>
                </p>
                {subInfo.expiry.daysRemaining !== null && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black border ${
                      subInfo.expiry.isExpired
                        ? "bg-rose-500/20 text-rose-200 border-rose-400/40"
                        : subInfo.expiry.isExpiringSoon
                        ? "bg-amber-500/20 text-amber-200 border-amber-400/40"
                        : "bg-emerald-500/15 text-emerald-200 border-emerald-400/30"
                    }`}
                  >
                    {subInfo.expiry.isExpired
                      ? "⛔ Plan vencido · Renueva para continuar"
                      : subInfo.expiry.isExpiringSoon
                      ? `⚠️ Te quedan ${subInfo.expiry.daysRemaining} ${subInfo.expiry.daysRemaining === 1 ? "día" : "días"} de suscripción`
                      : `⏳ Te quedan ${subInfo.expiry.daysRemaining} días en tu ciclo actual`}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-5">
          <div className="bg-white/5 rounded-2xl p-3.5 border border-white/10">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
              Posteos Mensuales
            </span>
            <span className="text-sm sm:text-base font-black text-white mt-0.5 block">
              {currentPlanMeta.maxPostsPerMonth > 0
                ? `${currentPlanMeta.maxPostsPerMonth} / mes`
                : "Solo módulos local"}
            </span>
          </div>
          <div className="bg-white/5 rounded-2xl p-3.5 border border-white/10">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
              Redes Conectadas
            </span>
            <span className="text-sm sm:text-base font-black text-white mt-0.5 block">
              {currentPlanMeta.maxConnectedNetworks > 0
                ? `Hasta ${currentPlanMeta.maxConnectedNetworks} redes`
                : "Sin redes activas"}
            </span>
          </div>
          <div className="bg-white/5 rounded-2xl p-3.5 border border-white/10">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
              Marcas / Locales
            </span>
            <span className="text-sm sm:text-base font-black text-white mt-0.5 block">
              Hasta {allowedBrandsCount} {allowedBrandsCount === 1 ? "marca" : "marcas"}
            </span>
          </div>
          <div className="bg-white/5 rounded-2xl p-3.5 border border-white/10">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
              Módulos Activos
            </span>
            <span className="text-sm sm:text-base font-black text-emerald-300 mt-0.5 block">
              {activeModuleNames.length > 0 ? activeModuleNames.join(" · ") : "Ninguno"}
            </span>
          </div>
        </div>
      </div>

      {message && (
        <div
          className={`mb-8 p-4 rounded-xl font-bold flex items-start gap-3 animate-in fade-in slide-in-from-top-4 w-full break-words overflow-hidden ${
            message.type === 'error'
              ? 'bg-rose-50 text-rose-600 border border-rose-100'
              : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
          }`}
        >
          <span className="shrink-0 mt-0.5">{message.type === 'error' ? '⚠️' : '✅'}</span>
          <span className="break-words w-full">{message.text}</span>
        </div>
      )}

      {/* Estado de Módulos Contratados del Negocio */}
      <div className="mb-10 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-orange-600">
              Ecosistema Modular TENVIKA
            </span>
            <h2 className="text-xl font-black text-slate-900 mt-0.5">
              Productos contratados para {activeProfile?.name || "tu negocio"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {allModulesActive
                ? "Tienes los 3 módulos del ecosistema activos y sincronizados sobre el mismo Catálogo Central."
                : "Puedes contratar o combinar cada solución de forma independiente compartiendo el mismo Catálogo Central."}
            </p>
          </div>
          {!allModulesActive && (
            <a
              href="https://wa.me/56934428848?text=Hola%20TENVIKA!%20Quiero%20activar%20o%20combinar%20un%20m%C3%B3dulo%20(Marketing%2C%20Carta%20QR%20o%20Fideliza)%20en%20mi%20cuenta."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs px-4 py-2.5 rounded-xl transition-all shrink-0"
            >
              <FaWhatsapp className="text-sm" /> Solicitar activación de módulo
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(["marketing", "qr", "fideliza"] as SaasModuleId[]).map((modId) => {
            const mod = SAAS_MODULES_CATALOG[modId];
            const active = contractedModules[modId];
            return (
              <div
                key={modId}
                className={`p-5 rounded-2xl border-2 flex flex-col justify-between ${
                  active
                    ? "border-emerald-400/80 bg-emerald-50/20"
                    : "border-slate-200 bg-slate-50/60"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                      {mod.badge}
                    </span>
                    <span
                      className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                        active
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {active ? "ACTIVADO" : "DISPONIBLE"}
                    </span>
                  </div>
                  <h3 className="text-base font-black text-slate-900">{mod.name}</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{mod.tagline}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between">
                  {active ? (
                    <Link
                      href={mod.primaryRoute}
                      className="text-xs font-black text-emerald-700 hover:underline"
                    >
                      Ir al módulo →
                    </Link>
                  ) : (
                    <a
                      href={`https://wa.me/56934428848?text=${encodeURIComponent(
                        `Hola TENVIKA! Quiero agregar el módulo ${mod.name} a mi cuenta.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-black text-orange-600 hover:underline"
                    >
                      Solicitar este módulo →
                    </a>
                  )}
                  <a
                    href={mod.publicDemoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-semibold text-slate-400 hover:text-slate-700"
                  >
                    Ver demo ↗
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Banner contextual si el usuario llegó desde ModuleGuard */}
      {requestedModule && SAAS_MODULES_CATALOG[requestedModule] && !contractedModules[requestedModule] && (
        <div className="mb-8 rounded-2xl border-2 border-orange-300 bg-orange-50/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-orange-700">
              Activación solicitada
            </span>
            <p className="text-sm font-black text-slate-900 mt-0.5">
              Activa {SAAS_MODULES_CATALOG[requestedModule].name} en tu cuenta
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Puedes contratarlo de forma independiente más abajo o elegir Crecimiento / Escala para llevar los 3 módulos conectados.
            </p>
          </div>
          {requestedModule !== "marketing" && (
            <button
              type="button"
              onClick={() => handleSubscribe(requestedModule === "qr" ? "carta_qr" : "fideliza")}
              className="px-5 py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-black text-xs uppercase tracking-wider shrink-0 cursor-pointer"
            >
              Activar solo {SAAS_MODULES_CATALOG[requestedModule].shortName} →
            </button>
          )}
        </div>
      )}

      {/* Planes Independientes en Local (solo se muestran si falta activar Carta QR o Fideliza) */}
      {availableLocalPlans.length > 0 && (
        <div className="mb-12">
          <div className="mb-4">
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-700">
              Módulos Independientes en Local
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
              {availableLocalPlans.length === 1
                ? "Activa el módulo adicional disponible para tu local"
                : "Contrata Carta QR o Fideliza por separado (o en combo)"}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {availableLocalPlans.map((localPlanId) => {
              const cfg = PLAN_CONFIGS[localPlanId];
              const isCurrentLocal = normalizedUserPlan === localPlanId;
              const liveLocal = resolvePrices(localPlanId, cfg.priceClp);
              const localPrice = isAnnual ? liveLocal.annualMonthly : liveLocal.monthly;
              const isHighlighted =
                (requestedModule === "qr" && localPlanId === "carta_qr") ||
                (requestedModule === "fideliza" && localPlanId === "fideliza");

              return (
                <div
                  key={localPlanId}
                  className={`rounded-3xl bg-white p-6 flex flex-col justify-between shadow-sm transition-all ${
                    isHighlighted
                      ? "border-2 border-orange-500 ring-2 ring-orange-500/15"
                      : "border border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div>
                    <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-700">
                      {cfg.badge}
                    </span>
                    <h3 className="text-lg font-black text-slate-900 mt-2">{cfg.name}</h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{cfg.description}</p>
                    <div className="mt-4 pt-4 border-t border-slate-100">
                      {cfg.listPriceClp && (
                        <span className="text-xs font-bold text-slate-400 line-through block">
                          ${cfg.listPriceClp.toLocaleString("es-CL")} / mes
                        </span>
                      )}
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-black text-slate-900">
                          ${localPrice.toLocaleString("es-CL")}
                        </span>
                        <span className="text-xs font-bold text-slate-500">CLP/mes</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSubscribe(localPlanId)}
                    disabled={isCurrentLocal}
                    className={`mt-5 w-full py-3 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer ${
                      isCurrentLocal
                        ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-default"
                        : "bg-slate-900 hover:bg-slate-800 text-white"
                    }`}
                  >
                    {isCurrentLocal ? "✓ Plan Actual" : `Activar ${cfg.name} →`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Grid de Planes de Marketing (Prueba + 3 Tiers con Lanzamiento) */}
      <div className="mb-4">
        <span className="text-[11px] font-black uppercase tracking-wider text-orange-600">
          TENVIKA Marketing · Precio Lanzamiento (-$10.000/mes)
        </span>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
          Elige tu plan según redes conectadas y posteos mensuales
        </h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch">
        {OFFICIAL_PYME_PLANS.map((plan) => {
          const isCurrent = normalizedUserPlan === plan.id;
          const livePlan = resolvePrices(plan.id, plan.priceMonthly, plan.annualSinglePrice);
          const currentPrice = isAnnual ? livePlan.annualMonthly : livePlan.monthly;
          const formattedCurrentPrice = currentPrice.toLocaleString('es-CL');
          const resolvedOriginalPrice = livePlan.originalPrice ?? (plan.originalPriceMonthly && plan.originalPriceMonthly > livePlan.monthly ? plan.originalPriceMonthly : undefined);
          const formattedOriginalPrice = resolvedOriginalPrice?.toLocaleString('es-CL');

          return (
            <div
              key={plan.id}
              className={`relative rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition-all duration-300 bg-white shadow-md ${
                isCurrent
                  ? "border-2 border-emerald-500 shadow-xl shadow-emerald-500/10 ring-2 ring-emerald-500/10"
                  : plan.isFeatured
                  ? "border-2 border-orange-500 shadow-xl shadow-orange-500/10 ring-2 ring-orange-500/10 xl:-translate-y-2"
                  : plan.id === "escala"
                  ? "border-2 border-indigo-500 shadow-xl shadow-indigo-500/10"
                  : "border border-slate-200 hover:border-slate-300"
              }`}
            >
              {/* Badge Destacado Superior */}
              {plan.badge && (
                <div
                  className={`absolute -top-3.5 left-1/2 -translate-x-1/2 text-white text-[10px] font-black uppercase tracking-wider px-3.5 py-1 rounded-full shadow-lg whitespace-nowrap z-10 ${
                    isCurrent
                      ? "bg-gradient-to-r from-emerald-600 to-teal-600 shadow-emerald-500/30"
                      : plan.isFeatured
                      ? "bg-gradient-to-r from-orange-500 to-amber-500 shadow-orange-500/30"
                      : "bg-gradient-to-r from-indigo-600 to-purple-600 shadow-indigo-600/30"
                  }`}
                >
                  {isCurrent ? "✓ TU PLAN ACTUAL" : plan.badge}
                </div>
              )}

              <div>
                {/* Tagline / Subtítulo */}
                <div className="mb-2">
                  <span className="text-[10px] font-mono font-bold tracking-widest uppercase text-slate-400">
                    {plan.tagline}
                  </span>
                </div>

                {/* Nombre del Plan */}
                <h3 className="text-xl font-black text-slate-900 tracking-tight mb-2">
                  {plan.name}
                </h3>

                {/* Descripción */}
                <p className="text-xs text-slate-500 leading-relaxed mb-5 min-h-[48px]">
                  {plan.description}
                </p>

                {/* Bloque de Precio */}
                <div className="mb-6 pb-5 border-b border-slate-100">
                  {/* Precio tachado original */}
                  {plan.id !== "free" && resolvedOriginalPrice && (
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-slate-400 line-through">
                        ${formattedOriginalPrice} / mes
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-700">
                        PRECIO LANZAMIENTO
                      </span>
                    </div>
                  )}

                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                      ${formattedCurrentPrice}
                    </span>
                    <span className="text-xs font-bold text-slate-500">
                      {plan.id === "free" ? "/siempre" : "CLP / mes · IVA incluido"}
                    </span>
                  </div>

                  <p className="text-[10px] font-medium text-slate-400 mt-1">
                    {plan.id === "free"
                      ? "Sin tarjeta de crédito requerida"
                      : isAnnual
                      ? "Cobro anual con 10% de ahorro incluido"
                      : "Suscripción mes a mes · Cero contratos de permanencia"}
                  </p>
                </div>

                {/* Caja de Bono Destacado (si existe) */}
                {plan.bonusText && (
                  <div
                    className={`p-3.5 rounded-2xl mb-6 text-xs leading-relaxed border ${
                      plan.isFeatured
                        ? "bg-amber-50/80 border-amber-200 text-amber-950 font-medium"
                        : "bg-indigo-50/80 border-indigo-200 text-indigo-950 font-medium"
                    }`}
                  >
                    {plan.bonusText}
                  </div>
                )}

                {/* Lista de Features */}
                <div className="mb-8">
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-3">
                    QUÉ INCLUYE TU PLAN:
                  </p>
                  <ul className="space-y-3">
                    {plan.features.map((feat, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs text-slate-700 font-medium leading-snug">
                        <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[9px] shrink-0 mt-0.5 font-black">
                          ✓
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Botón CTA */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => handleSubscribe(plan.id)}
                  disabled={isCurrent || plan.id === "free"}
                  className={`w-full py-4 px-4 rounded-2xl font-black text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer ${
                    isCurrent
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default shadow-none"
                      : plan.id === "free"
                      ? "bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200 cursor-default"
                      : plan.isFeatured
                      ? "bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-orange-500/25 active:scale-98"
                      : plan.id === "escala"
                      ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/20 active:scale-98"
                      : "bg-slate-900 hover:bg-slate-800 text-white shadow-slate-900/10 active:scale-98"
                  }`}
                >
                  {isCurrent
                    ? "✓ Plan Actual"
                    : plan.id === "free"
                    ? plan.ctaText
                    : `Elegir ${plan.name.replace(/^Marketing\s+/i, "")} ($${formattedCurrentPrice})`}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Servicio VIP Done-With-You (Piloto Automático aparte) */}
      <div className="mt-10 rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-indigo-950 via-slate-950 to-slate-900 text-white border border-indigo-500/40 shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-1.5 text-center md:text-left">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-400">
            <FaCrown /> Servicio VIP Done-With-You · Piloto Automático
          </span>
          <h3 className="text-xl font-black">¿Prefieres acompañamiento ejecutivo 1-a-1 con sesiones por Zoom?</h3>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
            Incluye el ecosistema completo (Marketing Escala + Carta QR + Fideliza) más 2 sesiones mensuales por Zoom para dejar todo tu mes programado junto a un estratega.
          </p>
        </div>
        <div className="shrink-0 text-center md:text-right space-y-2">
          <div>
            <span className="text-xs line-through text-slate-400 block">$349.990/mes</span>
            <span className="text-3xl font-black">$249.990</span>
            <span className="text-xs text-slate-400"> CLP/mes</span>
          </div>
          <button
            type="button"
            onClick={() => handleSubscribe("piloto_automatico")}
            disabled={normalizedUserPlan === "piloto_automatico"}
            className="px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
          >
            {normalizedUserPlan === "piloto_automatico" ? "✓ Plan Actual" : "Activar Piloto Automático →"}
          </button>
        </div>
      </div>

      {/* Servicio Delegado (Gestión de redes / Gestión + publicidad) */}
      <DelegatedServiceSection className="mt-12" />

      {/* Banner Gran Agencia / Corporativo */}
      <div className="mt-16 rounded-3xl p-8 sm:p-12 bg-slate-900 text-white relative overflow-hidden shadow-2xl border border-slate-800">
        <div className="absolute top-0 right-0 w-96 h-96 bg-orange-500/10 blur-[120px] -mr-32 -mt-32 rounded-full pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-600/10 blur-[90px] -ml-20 -mb-20 rounded-full pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center text-center max-w-2xl mx-auto">
          <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center text-2xl mb-6 border border-white/10 backdrop-blur-sm shadow-inner">
            🏢
          </div>
          <h2 className="text-2xl sm:text-3xl font-black mb-4 tracking-tight text-white drop-shadow-sm">
            ¿Eres una Gran Agencia o necesitas más de 10 marcas?
          </h2>
          <p className="text-slate-300 mb-8 text-sm sm:text-base font-medium leading-relaxed">
            Diseñamos planes a medida para agencias y franquicias. Múltiples cuentas conectadas, analítica unificada, reportes de marca blanca y volumen escalable con nuestros agentes.
          </p>
          <a
            href="https://wa.me/56934428848?text=%C2%A1Hola!%20Represento%20a%20una%20agencia%20y%20me%20gustar%C3%ADa%20conocer%20los%20planes%20multi-marca%20de%20Santisoft."
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-8 py-4 bg-white text-slate-900 font-black rounded-2xl transition-all shadow-xl hover:bg-slate-100 hover:scale-[1.02] uppercase tracking-wider text-xs cursor-pointer"
          >
            <FaWhatsapp className="text-emerald-600 text-base" />
            <span>Hablar con un Especialista para Agencias</span>
          </a>
        </div>
      </div>
    </div>
  );
}
