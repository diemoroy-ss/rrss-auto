"use client";
import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { auth, db } from "../../../../lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { normalizePlanId, PLAN_CONFIGS, LOCAL_PLANS_ORDER, PlanId } from "../../../../lib/plans";
import { useProfile } from "../../../../contexts/ProfileContext";
import {
  SAAS_MODULES_CATALOG,
  SaasModuleId,
  isGeneralAdmin,
} from "../../../../lib/saas-modules";
import { FaCheck, FaWhatsapp } from "react-icons/fa";

interface PyMEPlanItem {
  id: "free" | "esencial" | "crecimiento" | "escala";
  name: string;
  scopeSummary: string;
  highlightLabel?: string;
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
}

const OFFICIAL_PYME_PLANS: PyMEPlanItem[] = [
  {
    id: "free",
    name: "Prueba 7 Días",
    scopeSummary: "Evaluación inicial sin tarjeta",
    priceMonthly: 0,
    priceAnnualMonthly: 0,
    annualSinglePrice: 0,
    description:
      "Conoce la plataforma y prueba el flujo completo de nuestros agentes durante 7 días.",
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
    scopeSummary: "Hasta 2 redes y 12 posteos al mes",
    highlightLabel: "Tarifa de lanzamiento",
    originalPriceMonthly: 59990,
    priceMonthly: 49990,
    priceAnnualMonthly: 44990,
    annualSinglePrice: 539890,
    description:
      "Presencia constante tres veces por semana en hasta dos redes sociales a elección.",
    ctaText: "Elegir Esencial ($49.990)",
    features: [
      "Hasta 2 redes a elección (Instagram, Facebook, TikTok o LinkedIn)",
      "12 publicaciones mensuales completas (1 pieza equivale a 1 posteo)",
      "Hasta 15 diseños comerciales con tu logo y colores",
      "4 guiones de Reels y secuencias de Stories listos para grabar",
      "Escudo Policía Anti-Baneos y voz propia de tu marca",
      "Soporte directo por WhatsApp de lunes a viernes",
    ],
  },
  {
    id: "crecimiento",
    name: "Marketing Crecimiento",
    scopeSummary: "Hasta 4 redes y 30 posteos al mes",
    highlightLabel: "Más elegido — ecosistema incluido",
    originalPriceMonthly: 99990,
    priceMonthly: 89990,
    priceAnnualMonthly: 80990,
    annualSinglePrice: 971890,
    isFeatured: true,
    bonusText:
      "Incluye sin costo adicional SocialPilot Carta QR y SocialPilot Fideliza sincronizados con tu Catálogo Central.",
    description:
      "Presencia diaria en cuatro redes con Radar de Nicho, anuncios y los tres módulos conectados.",
    ctaText: "Elegir Crecimiento ($89.990)",
    features: [
      "Hasta 4 redes: Instagram, Facebook, TikTok y LinkedIn",
      "30 publicaciones mensuales completas (una diaria)",
      "Hasta 45 diseños comerciales y 15 guiones de Reels al mes",
      "Estrategia Mensual, Radar de Nicho y Espía de Competencia",
      "Pack Publicidad Lista para Meta y Google Ads",
      "SocialPilot Carta QR y SocialPilot Fideliza incluidos",
      "Atención prioritaria por WhatsApp",
    ],
  },
  {
    id: "escala",
    name: "Marketing Escala",
    scopeSummary: "Todas las redes y 60 posteos al mes",
    highlightLabel: "Multi-marca y alto volumen",
    originalPriceMonthly: 159990,
    priceMonthly: 149990,
    priceAnnualMonthly: 134990,
    annualSinglePrice: 1619890,
    isFeatured: false,
    bonusText:
      "Incluye hasta 2 marcas o sucursales, módulo Blog SEO y SocialPilot Carta QR junto con Fideliza completos.",
    description:
      "Pensado para marcas de alto ritmo que publican hasta dos veces al día en todos los canales.",
    ctaText: "Elegir Escala ($149.990)",
    features: [
      "Todas las redes: Instagram, Facebook, TikTok, LinkedIn, Google Negocio, YouTube y X",
      "60 publicaciones mensuales completas y hasta 100 diseños",
      "30 Reels o videos cortos al mes con nuestros agentes",
      "Hasta 2 marcas o sucursales administradas en una misma cuenta",
      "Módulo Blog SEO, Radar de Nicho y anuncios",
      "SocialPilot Carta QR y SocialPilot Fideliza incluidos",
      "Soporte prioritario por WhatsApp",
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

function getStatusLabel(status: string, isAdmin: boolean, normalizedPlan: PlanId): {
  label: string;
  tone: string;
} {
  if (isAdmin) {
    return {
      label: "Acceso Administrador",
      tone: "bg-indigo-50 text-indigo-800 border-indigo-200",
    };
  }
  const s = (status || "").toLowerCase();
  if (s === "expired" || s === "suspended") {
    return {
      label: s === "suspended" ? "Suspendida" : "Vencida",
      tone: "bg-rose-50 text-rose-800 border-rose-200",
    };
  }
  if (s === "pending_payment") {
    return {
      label: "Pago pendiente",
      tone: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  if (s === "trial" || normalizedPlan === "free") {
    return {
      label: "En periodo de prueba",
      tone: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  return {
    label: "Suscripción activa",
    tone: "bg-emerald-50 text-emerald-800 border-emerald-200",
  };
}

export default function PlanesPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-slate-400 font-semibold text-sm">
          Cargando suscripción y planes...
        </div>
      }
    >
      <PlanesPageContent />
    </Suspense>
  );
}

function PlanesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedModule = searchParams.get("modulo") as SaasModuleId | null;
  const { activeProfile, contractedModules, planConfig } = useProfile();
  const [subInfo, setSubInfo] = useState<UserSubscriptionInfo>({
    rawPlan: "free",
    role: "user",
    email: "",
    status: "active",
    billingCycle: "monthly",
    validUntil: null,
  });
  const [isAnnual, setIsAnnual] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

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
            const rawExpiry =
              data.commercialMeta?.endDate ||
              data.planEndDate ||
              data.planExpiry ||
              data.trialEndsAt ||
              null;

            setSubInfo({
              rawPlan: data.plan || "free",
              role: data.role || "user",
              email: user.email || data.email || "",
              status:
                data.commercialMeta?.status ||
                data.subscriptionStatus ||
                (data.plan && data.plan !== "free" ? "active" : "trial"),
              billingCycle: data.commercialMeta?.billingCycle || "monthly",
              validUntil: formatDateEsCl(rawExpiry),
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
  const statusBadge = getStatusLabel(subInfo.status, isAdminUser, normalizedUserPlan);

  const allModulesActive =
    contractedModules.marketing && contractedModules.qr && contractedModules.fideliza;

  // Filtrar planes locales para mostrar únicamente los módulos que la cuenta aún NO tiene activos
  const availableLocalPlans = LOCAL_PLANS_ORDER.filter((localPlanId) => {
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
    router.push(
      `/confirmar-plan?plan=${encodeURIComponent(planId)}&billing=${
        isAnnual ? "anual" : "mensual"
      }&from=panel`
    );
  };

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 space-y-10">
      {/* Encabezado principal */}
      <div className="text-left">
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight leading-tight">
          Mi Suscripción y Planes
        </h1>
        <p className="text-slate-600 text-sm sm:text-base max-w-2xl mt-2 leading-relaxed">
          Revisa tu plan vigente, los módulos habilitados para tu cuenta y las opciones disponibles
          si deseas ampliar tu capacidad. Sin contratos de permanencia.
        </p>
      </div>

      {/* Resumen destacado del Plan Actual */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-100">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-semibold text-slate-500">Plan actual de tu cuenta</span>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border ${statusBadge.tone}`}
              >
                {statusBadge.label}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {loading ? "Cargando plan..." : currentPlanMeta.name}
            </h2>

            <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
              {currentPlanMeta.description}
            </p>
          </div>

          <div className="lg:text-right shrink-0 space-y-1">
            {currentPlanMeta.priceClp > 0 ? (
              <>
                <div className="text-2xl sm:text-3xl font-black text-slate-900">
                  ${currentPlanMeta.priceClp.toLocaleString("es-CL")}
                  <span className="text-xs font-semibold text-slate-500 ml-1.5">
                    CLP al mes, IVA incluido
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Ciclo:{" "}
                  {subInfo.billingCycle === "annual"
                    ? "Facturación anual"
                    : subInfo.billingCycle === "custom"
                    ? "Acuerdo personalizado"
                    : "Suscripción mensual"}
                </p>
              </>
            ) : (
              <div className="text-2xl font-black text-slate-900">
                $0 CLP
                <span className="text-xs font-semibold text-slate-500 ml-1.5">
                  Evaluación gratuita
                </span>
              </div>
            )}
            {subInfo.validUntil && (
              <p className="text-xs font-medium text-slate-600">
                Vigencia hasta el {subInfo.validUntil}
              </p>
            )}
          </div>
        </div>

        {/* Métricas incluidas en el plan actual */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-5">
          <div>
            <p className="text-xs text-slate-500">Posteos mensuales</p>
            <p className="text-base font-bold text-slate-900 mt-0.5">
              {currentPlanMeta.maxPostsPerMonth > 0
                ? `${currentPlanMeta.maxPostsPerMonth} al mes`
                : "Solo módulos en local"}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Redes conectadas</p>
            <p className="text-base font-bold text-slate-900 mt-0.5">
              {currentPlanMeta.maxConnectedNetworks > 0
                ? `Hasta ${currentPlanMeta.maxConnectedNetworks} redes`
                : "Sin redes activas"}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Marcas o locales</p>
            <p className="text-base font-bold text-slate-900 mt-0.5">
              Hasta {allowedBrandsCount} {allowedBrandsCount === 1 ? "marca" : "marcas"}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Módulos habilitados</p>
            <p className="text-base font-bold text-slate-900 mt-0.5">
              {activeModuleNames.length > 0 ? activeModuleNames.join(", ") : "Ninguno"}
            </p>
          </div>
        </div>
      </section>

      {message && (
        <div
          className={`p-4 rounded-xl font-semibold text-sm w-full break-words ${
            message.type === "error"
              ? "bg-rose-50 text-rose-700 border border-rose-200"
              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Estado de Módulos Contratados del Negocio */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Módulos de {activeProfile?.name || "tu negocio"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {allModulesActive
                ? "Tienes los tres módulos del ecosistema habilitados y sincronizados sobre tu Catálogo Central."
                : "Puedes combinar cada solución de forma independiente compartiendo el mismo Catálogo Central."}
            </p>
          </div>

          {!allModulesActive && (
            <a
              href="https://wa.me/56934428848?text=Hola%20SocialPilot!%20Quiero%20activar%20o%20combinar%20un%20m%C3%B3dulo%20(Marketing%2C%20Carta%20QR%20o%20Fideliza)%20en%20mi%20cuenta."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors shrink-0"
            >
              <FaWhatsapp className="text-sm" /> Solicitar activación de módulo
            </a>
          )}
        </div>

        <div className="divide-y md:divide-y-0 md:divide-x divide-slate-200 grid grid-cols-1 md:grid-cols-3 border-t border-slate-200">
          {(["marketing", "qr", "fideliza"] as SaasModuleId[]).map((modId) => {
            const mod = SAAS_MODULES_CATALOG[modId];
            const active = contractedModules[modId];
            return (
              <div
                key={modId}
                className="py-5 md:px-6 first:md:pl-0 last:md:pr-0 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="text-base font-bold text-slate-900">{mod.name}</h3>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md border shrink-0 ${
                        active
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {active ? "Activado" : "Disponible"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{mod.tagline}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  {active ? (
                    <Link
                      href={mod.primaryRoute}
                      className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 underline underline-offset-4"
                    >
                      Abrir módulo
                    </Link>
                  ) : (
                    <a
                      href={`https://wa.me/56934428848?text=${encodeURIComponent(
                        `Hola SocialPilot! Quiero agregar el módulo ${mod.name} a mi cuenta.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-orange-700 hover:text-orange-900 underline underline-offset-4"
                    >
                      Solicitar este módulo
                    </a>
                  )}
                  <a
                    href={mod.publicDemoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-slate-500 hover:text-slate-800"
                  >
                    Ver demostración
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Banner contextual si el usuario llegó desde ModuleGuard pidiendo un módulo inactivo */}
      {requestedModule &&
        SAAS_MODULES_CATALOG[requestedModule] &&
        !contractedModules[requestedModule] && (
          <div className="rounded-2xl border border-orange-300 bg-orange-50/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-slate-900">
                Activa {SAAS_MODULES_CATALOG[requestedModule].name} en tu cuenta
              </p>
              <p className="text-xs text-slate-600 mt-1">
                Puedes contratar este módulo de forma independiente o cambiar a Crecimiento o
                Escala para llevar los tres módulos conectados.
              </p>
            </div>
            {requestedModule !== "marketing" && (
              <button
                type="button"
                onClick={() =>
                  handleSubscribe(requestedModule === "qr" ? "carta_qr" : "fideliza")
                }
                className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs shrink-0 cursor-pointer"
              >
                Activar {SAAS_MODULES_CATALOG[requestedModule].shortName}
              </button>
            )}
          </div>
        )}

      {/* Planes Independientes en Local: solo se muestran los módulos que aún NO están activos */}
      {availableLocalPlans.length > 0 && (
        <section>
          <div className="mb-5">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              {availableLocalPlans.length === 1
                ? "Complementa tu cuenta con el módulo pendiente"
                : "Contrata Carta QR o Fideliza por separado o en combo"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Se conectan directamente al catálogo que ya administras en tu panel.
            </p>
          </div>

          <div
            className={`grid grid-cols-1 gap-5 ${
              availableLocalPlans.length === 1
                ? "md:grid-cols-2 lg:grid-cols-3"
                : "md:grid-cols-3"
            }`}
          >
            {availableLocalPlans.map((localPlanId) => {
              const cfg = PLAN_CONFIGS[localPlanId];
              const isCurrentLocal = normalizedUserPlan === localPlanId;
              const localPrice = isAnnual ? Math.round(cfg.priceClp * 0.9) : cfg.priceClp;
              const isHighlighted =
                (requestedModule === "qr" && localPlanId === "carta_qr") ||
                (requestedModule === "fideliza" && localPlanId === "fideliza");

              return (
                <div
                  key={localPlanId}
                  className={`rounded-2xl bg-white p-6 flex flex-col justify-between transition-colors ${
                    isHighlighted
                      ? "border-2 border-orange-500"
                      : "border border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{cfg.name}</h3>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      {cfg.description}
                    </p>
                    <div className="mt-4 pt-4 border-t border-slate-100">
                      {cfg.listPriceClp && (
                        <span className="text-xs font-semibold text-slate-400 line-through block">
                          ${cfg.listPriceClp.toLocaleString("es-CL")} al mes
                        </span>
                      )}
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-black text-slate-900">
                          ${localPrice.toLocaleString("es-CL")}
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          CLP al mes, IVA incluido
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSubscribe(localPlanId)}
                    disabled={isCurrentLocal}
                    className={`mt-5 w-full py-3 rounded-xl font-semibold text-xs transition-colors cursor-pointer ${
                      isCurrentLocal
                        ? "bg-slate-100 text-slate-500 border border-slate-200 cursor-default"
                        : "bg-slate-900 hover:bg-slate-800 text-white"
                    }`}
                  >
                    {isCurrentLocal ? "Plan actual" : `Activar ${cfg.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Comparativa de Planes de Marketing */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              Planes de SocialPilot Marketing
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Elige según la cantidad de redes conectadas y publicaciones mensuales que necesita tu
              negocio.
            </p>
          </div>

          {/* Toggle Facturación Mensual / Anual */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl w-fit border border-slate-200 shrink-0">
            <button
              type="button"
              onClick={() => setIsAnnual(false)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                !isAnnual
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Suscripción mensual
            </button>
            <button
              type="button"
              onClick={() => setIsAnnual(true)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                isAnnual
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Facturación anual (10% de ahorro)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
          {OFFICIAL_PYME_PLANS.map((plan) => {
            const isCurrent = normalizedUserPlan === plan.id;
            const currentPrice = isAnnual ? plan.priceAnnualMonthly : plan.priceMonthly;
            const formattedCurrentPrice = currentPrice.toLocaleString("es-CL");
            const formattedOriginalPrice = plan.originalPriceMonthly?.toLocaleString("es-CL");

            return (
              <div
                key={plan.id}
                className={`rounded-2xl p-6 flex flex-col justify-between bg-white transition-colors ${
                  isCurrent
                    ? "border-2 border-emerald-600"
                    : plan.isFeatured
                    ? "border-2 border-orange-500"
                    : "border border-slate-200 hover:border-slate-300"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2 min-h-[22px]">
                    <span className="text-xs font-medium text-slate-500">{plan.scopeSummary}</span>
                    {isCurrent ? (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                        Plan actual
                      </span>
                    ) : plan.isFeatured ? (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-orange-50 text-orange-800 border border-orange-200 shrink-0">
                        Más elegido
                      </span>
                    ) : null}
                  </div>

                  <h3 className="text-xl font-bold text-slate-900 tracking-tight mb-2">
                    {plan.name}
                  </h3>

                  <p className="text-xs text-slate-600 leading-relaxed mb-5 min-h-[44px]">
                    {plan.description}
                  </p>

                  {/* Bloque de Precio */}
                  <div className="mb-5 pb-5 border-b border-slate-100">
                    {plan.originalPriceMonthly && (
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-medium text-slate-400 line-through">
                          ${formattedOriginalPrice} al mes
                        </span>
                        <span className="text-[11px] font-semibold text-emerald-700">
                          Tarifa lanzamiento
                        </span>
                      </div>
                    )}

                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-black text-slate-900 tracking-tight">
                        ${formattedCurrentPrice}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {plan.id === "free" ? "CLP" : "CLP al mes"}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 mt-1">
                      {plan.id === "free"
                        ? "Sin tarjeta de crédito para comenzar."
                        : isAnnual
                        ? "IVA incluido, facturado anualmente con 10% de descuento."
                        : "IVA incluido, renovación mensual sin contratos de permanencia."}
                    </p>
                  </div>

                  {plan.bonusText && (
                    <div
                      className={`p-3.5 rounded-xl mb-5 text-xs leading-relaxed border ${
                        plan.isFeatured
                          ? "bg-amber-50/80 border-amber-200 text-amber-950"
                          : "bg-slate-50 border-slate-200 text-slate-800"
                      }`}
                    >
                      {plan.bonusText}
                    </div>
                  )}

                  <div className="mb-6">
                    <p className="text-xs font-semibold text-slate-700 mb-3">Qué incluye:</p>
                    <ul className="space-y-2.5">
                      {plan.features.map((feat, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2 text-xs text-slate-600 leading-snug"
                        >
                          <FaCheck className="text-emerald-600 text-[10px] shrink-0 mt-1" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => handleSubscribe(plan.id)}
                    disabled={isCurrent || plan.id === "free"}
                    className={`w-full py-3 px-4 rounded-xl font-semibold text-xs transition-colors cursor-pointer ${
                      isCurrent
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default"
                        : plan.id === "free"
                        ? "bg-slate-100 text-slate-500 border border-slate-200 cursor-default"
                        : plan.isFeatured
                        ? "bg-orange-600 hover:bg-orange-700 text-white"
                        : "bg-slate-900 hover:bg-slate-800 text-white"
                    }`}
                  >
                    {isCurrent ? "Tu plan actual" : plan.ctaText}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Servicio VIP Done-With-You (Piloto Automático) */}
      <section className="rounded-2xl p-6 sm:p-8 bg-slate-900 text-white border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-amber-400">
              Plan PyME Piloto Automático — acompañamiento ejecutivo
            </span>
            {normalizedUserPlan === "piloto_automatico" && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                Tu plan actual
              </span>
            )}
          </div>
          <h3 className="text-xl font-bold">
            ¿Prefieres acompañamiento ejecutivo 1 a 1 con sesiones por Zoom?
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            Incluye el ecosistema completo (Marketing Escala, Carta QR y Fideliza) junto con dos
            sesiones mensuales por Zoom para dejar tu mes programado con un estratega.
          </p>
        </div>

        <div className="shrink-0 md:text-right space-y-2.5">
          <div>
            <span className="text-xs line-through text-slate-400 block">$349.990 al mes</span>
            <span className="text-3xl font-black">$249.990</span>
            <span className="text-xs text-slate-300"> CLP al mes</span>
          </div>
          <button
            type="button"
            onClick={() => handleSubscribe("piloto_automatico")}
            disabled={normalizedUserPlan === "piloto_automatico"}
            className={`px-6 py-3 rounded-xl font-semibold text-xs transition-colors cursor-pointer ${
              normalizedUserPlan === "piloto_automatico"
                ? "bg-white/10 text-emerald-200 border border-emerald-400/30 cursor-default"
                : "bg-amber-400 hover:bg-amber-300 text-slate-950"
            }`}
          >
            {normalizedUserPlan === "piloto_automatico"
              ? "Tu plan actual"
              : "Activar Piloto Automático"}
          </button>
        </div>
      </section>

      {/* Banner Gran Agencia / Corporativo */}
      <section className="rounded-2xl p-8 sm:p-10 bg-slate-950 text-white border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-white">
              ¿Operas una agencia o necesitas más de 10 marcas?
            </h2>
            <p className="text-slate-300 mt-2 text-sm leading-relaxed">
              Armamos planes a medida para agencias y franquicias con múltiples cuentas conectadas,
              analítica unificada y volumen escalable junto a nuestros agentes.
            </p>
          </div>
          <a
            href="https://wa.me/56934428848?text=%C2%A1Hola!%20Represento%20a%20una%20agencia%20y%20me%20gustar%C3%ADa%20conocer%20los%20planes%20multi-marca%20de%20SocialPilot."
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-white text-slate-900 font-semibold rounded-xl transition-colors hover:bg-slate-100 text-xs shrink-0"
          >
            <FaWhatsapp className="text-emerald-600 text-base" />
            <span>Hablar con un especialista para agencias</span>
          </a>
        </div>
      </section>
    </div>
  );
}
