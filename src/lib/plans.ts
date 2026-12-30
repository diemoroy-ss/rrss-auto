import type { ContractedModules } from './saas-modules';

export type PlanId =
  | 'free'
  | 'carta_qr'
  | 'fideliza'
  | 'qr_fideliza'
  | 'esencial'
  | 'crecimiento'
  | 'escala'
  | 'piloto_automatico';

export type PlanCategory = 'trial' | 'local' | 'marketing' | 'vip';

export interface PlanFeatures {
  blogSeo: boolean;
  competitorSpy: boolean;
  adsGenerator: boolean;
  vipSupport: boolean;
}

export type SupportedPlatform =
  | 'instagram'
  | 'facebook'
  | 'linkedin'
  | 'tiktok'
  | 'googleBusiness'
  | 'youtube'
  | 'x';

export const ALL_SUPPORTED_PLATFORMS: readonly SupportedPlatform[] = [
  'instagram',
  'facebook',
  'tiktok',
  'linkedin',
  'googleBusiness',
  'youtube',
  'x',
];

export interface PlanConfig {
  id: PlanId;
  name: string;
  badge: string;
  category: PlanCategory;
  /** Precio vigente en CLP (con descuento de lanzamiento si aplica) */
  priceClp: number;
  priceFormatted: string;
  /** Precio oficial de lista en CLP (para mostrar tachado durante lanzamiento) */
  listPriceClp?: number;
  priceNormalFormatted?: string;
  /** Etiqueta de promoción de lanzamiento */
  launchPromoLabel?: string;
  /** Cantidad máxima de redes sociales conectadas simultáneamente */
  maxConnectedNetworks: number;
  /** Piezas/posteos mensuales (1 pieza publicada = 1 posteo, sin multiplicar por redes) */
  maxPostsPerMonth: number;
  maxReelsScripts: number;
  maxAiImagesPerMonth: number;
  maxBusinesses: number;
  allowedPlatforms: SupportedPlatform[];
  includedModules: ContractedModules;
  features: PlanFeatures;
  description: string;
}

export const PLAN_CONFIGS: Record<PlanId, PlanConfig> = {
  free: {
    id: 'free',
    name: 'Prueba Gratuita',
    badge: 'Demo 7 Días',
    category: 'trial',
    priceClp: 0,
    priceFormatted: '$0 CLP',
    maxConnectedNetworks: 2,
    maxPostsPerMonth: 5,
    maxReelsScripts: 2,
    maxAiImagesPerMonth: 5,
    maxBusinesses: 1,
    allowedPlatforms: ['instagram', 'facebook', 'tiktok', 'linkedin'],
    includedModules: { marketing: true, qr: false, fideliza: false },
    features: {
      blogSeo: false,
      competitorSpy: false,
      adsGenerator: false,
      vipSupport: false,
    },
    description: 'Prueba de 7 días sin tarjeta para conocer la plataforma.',
  },
  carta_qr: {
    id: 'carta_qr',
    name: 'Plan Carta Digital QR',
    badge: 'Módulo Independiente · Gastronomía',
    category: 'local',
    priceClp: 14990,
    priceFormatted: '$14.990 IVA incl./mes',
    maxConnectedNetworks: 0,
    maxPostsPerMonth: 0,
    maxReelsScripts: 0,
    maxAiImagesPerMonth: 0,
    maxBusinesses: 1,
    allowedPlatforms: [],
    includedModules: { marketing: false, qr: true, fideliza: false },
    features: {
      blogSeo: false,
      competitorSpy: false,
      adsGenerator: false,
      vipSupport: false,
    },
    description:
      'Carta digital interactiva con catálogo, fotos, precios, disponibilidad, atributos editables y QR imprimible.',
  },
  fideliza: {
    id: 'fideliza',
    name: 'Plan TENVIKA Fideliza',
    badge: 'Módulo Independiente · Club VIP',
    category: 'local',
    priceClp: 19990,
    priceFormatted: '$19.990 IVA incl./mes',
    maxConnectedNetworks: 0,
    maxPostsPerMonth: 0,
    maxReelsScripts: 0,
    maxAiImagesPerMonth: 0,
    maxBusinesses: 1,
    allowedPlatforms: [],
    includedModules: { marketing: false, qr: false, fideliza: true },
    features: {
      blogSeo: false,
      competitorSpy: false,
      adsGenerator: false,
      vipSupport: false,
    },
    description:
      'Club de sellos y puntos sin descargar apps, recompensas desde tu catálogo y Terminal de Caja con PIN antifraude.',
  },
  qr_fideliza: {
    id: 'qr_fideliza',
    name: 'Combo Local (Carta QR + Fideliza)',
    badge: 'Pack Salón & Retención',
    category: 'local',
    priceClp: 29990,
    priceFormatted: '$29.990 IVA incl./mes',
    listPriceClp: 34980,
    priceNormalFormatted: '$34.980/mes',
    launchPromoLabel: 'Ahorro Combo Local',
    maxConnectedNetworks: 0,
    maxPostsPerMonth: 0,
    maxReelsScripts: 0,
    maxAiImagesPerMonth: 0,
    maxBusinesses: 1,
    allowedPlatforms: [],
    includedModules: { marketing: false, qr: true, fideliza: true },
    features: {
      blogSeo: false,
      competitorSpy: false,
      adsGenerator: false,
      vipSupport: false,
    },
    description:
      'Carta Digital QR + Club de Fidelización conectados sobre un solo catálogo central sin duplicar productos.',
  },
  esencial: {
    id: 'esencial',
    name: 'Marketing Esencial',
    badge: '2 Redes · 12 Posteos/mes',
    category: 'marketing',
    priceClp: 49990,
    priceFormatted: '$49.990 IVA incl./mes',
    listPriceClp: 59990,
    priceNormalFormatted: '$59.990/mes',
    launchPromoLabel: 'Precio Lanzamiento (-$10.000/mes)',
    maxConnectedNetworks: 2,
    maxPostsPerMonth: 12,
    maxReelsScripts: 4,
    maxAiImagesPerMonth: 15,
    maxBusinesses: 1,
    allowedPlatforms: ['instagram', 'facebook', 'tiktok', 'linkedin'],
    includedModules: { marketing: true, qr: false, fideliza: false },
    features: {
      blogSeo: false,
      competitorSpy: false,
      adsGenerator: false,
      vipSupport: false,
    },
    description:
      'Ideal para negocios locales y profesionales: hasta 2 redes a elección y 12 publicaciones mensuales (3 por semana).',
  },
  crecimiento: {
    id: 'crecimiento',
    name: 'Marketing Crecimiento',
    badge: 'Más Elegido · 4 Redes · 30 Posteos/mes',
    category: 'marketing',
    priceClp: 89990,
    priceFormatted: '$89.990 IVA incl./mes',
    listPriceClp: 99990,
    priceNormalFormatted: '$99.990/mes',
    launchPromoLabel: 'Precio Lanzamiento (-$10.000/mes)',
    maxConnectedNetworks: 4,
    maxPostsPerMonth: 30,
    maxReelsScripts: 15,
    maxAiImagesPerMonth: 45,
    maxBusinesses: 1,
    allowedPlatforms: ['instagram', 'facebook', 'tiktok', 'linkedin'],
    includedModules: { marketing: true, qr: true, fideliza: true },
    features: {
      blogSeo: false,
      competitorSpy: true,
      adsGenerator: true,
      vipSupport: false,
    },
    description:
      'Presencia diaria (30 posteos/mes) en hasta 4 redes, Radar de Nicho, Ads y Carta QR + Fideliza incluidos.',
  },
  escala: {
    id: 'escala',
    name: 'Marketing Escala',
    badge: 'Todas las Redes · 60 Posteos/mes',
    category: 'marketing',
    priceClp: 149990,
    priceFormatted: '$149.990 IVA incl./mes',
    listPriceClp: 159990,
    priceNormalFormatted: '$159.990/mes',
    launchPromoLabel: 'Precio Lanzamiento (-$10.000/mes)',
    maxConnectedNetworks: 7,
    maxPostsPerMonth: 60,
    maxReelsScripts: 30,
    maxAiImagesPerMonth: 100,
    maxBusinesses: 2,
    allowedPlatforms: [...ALL_SUPPORTED_PLATFORMS],
    includedModules: { marketing: true, qr: true, fideliza: true },
    features: {
      blogSeo: true,
      competitorSpy: true,
      adsGenerator: true,
      vipSupport: true,
    },
    description:
      'Para marcas de alto ritmo y multi-sucursal: hasta 2 negocios, 60 posteos/mes, todas las redes, Blog SEO, Carta QR y Fideliza.',
  },
  piloto_automatico: {
    id: 'piloto_automatico',
    name: 'Piloto Automático VIP',
    badge: 'Done-With-You · Acompañamiento Ejecutivo',
    category: 'vip',
    priceClp: 249990,
    priceFormatted: '$249.990 IVA incl./mes',
    listPriceClp: 349990,
    priceNormalFormatted: '$349.990/mes',
    maxConnectedNetworks: 7,
    maxPostsPerMonth: 60,
    maxReelsScripts: 60,
    maxAiImagesPerMonth: 120,
    maxBusinesses: 3,
    allowedPlatforms: [...ALL_SUPPORTED_PLATFORMS],
    includedModules: { marketing: true, qr: true, fideliza: true },
    features: {
      blogSeo: true,
      competitorSpy: true,
      adsGenerator: true,
      vipSupport: true,
    },
    description:
      'Ecosistema completo más 2 sesiones ejecutivas mensuales por Zoom y acompañamiento VIP 1-a-1 por WhatsApp.',
  },
};

export const LOCAL_PLANS_ORDER: readonly PlanId[] = [
  'carta_qr',
  'fideliza',
  'qr_fideliza',
];

export const MARKETING_PLANS_ORDER: readonly PlanId[] = [
  'esencial',
  'crecimiento',
  'escala',
];

/**
 * Normaliza cualquier identificador de plan (incluyendo nombres legacy de Firestore y landings)
 * a uno de los PlanId oficiales.
 */
export function normalizePlanId(plan?: string | null): PlanId {
  if (!plan) return 'esencial';
  const clean = plan.toLowerCase().trim().replace(/[-\s]/g, '_');

  if (clean === 'free' || clean === 'demo' || clean === 'prueba') {
    return 'free';
  }
  if (
    clean === 'carta_qr' ||
    clean === 'menu_qr' ||
    clean === 'only_qr' ||
    clean === 'carta_digital' ||
    clean === 'qr'
  ) {
    return 'carta_qr';
  }
  if (
    clean === 'fideliza' ||
    clean === 'only_fideliza' ||
    clean === 'fidelizacion' ||
    clean === 'club_vip'
  ) {
    return 'fideliza';
  }
  if (
    clean === 'qr_fideliza' ||
    clean === 'combo_local' ||
    clean === 'local_combo' ||
    clean === 'carta_fideliza'
  ) {
    return 'qr_fideliza';
  }
  if (
    clean === 'esencial' ||
    clean === 'presencia' ||
    clean === 'starter' ||
    clean === 'only_marketing' ||
    clean === 'marketing_esencial'
  ) {
    return 'esencial';
  }
  if (
    clean === 'crecimiento' ||
    clean === 'growth' ||
    clean === 'pro' ||
    clean === 'elite' ||
    clean === 'marketing_crecimiento' ||
    clean === 'full_ecosystem'
  ) {
    return 'crecimiento';
  }
  if (
    clean === 'escala' ||
    clean === 'scale' ||
    clean === 'marketing_escala' ||
    clean === 'multicanal'
  ) {
    return 'escala';
  }
  if (
    clean === 'piloto_automatico' ||
    clean === 'business' ||
    clean === 'dwu' ||
    clean === 'agency' ||
    clean === 'enterprise' ||
    clean === 'unlimited'
  ) {
    return 'piloto_automatico';
  }

  return 'esencial';
}

/**
 * Retorna la configuración completa del plan dado un string cualquiera.
 */
export function getPlanConfig(plan?: string | null): PlanConfig {
  const normalized = normalizePlanId(plan);
  return PLAN_CONFIGS[normalized] || PLAN_CONFIGS.esencial;
}

/**
 * Retorna los módulos SaaS incluidos por defecto al contratar un plan.
 */
export function getModulesForPlan(plan?: string | null): ContractedModules {
  const config = getPlanConfig(plan);
  return { ...config.includedModules };
}

/**
 * Retorna la cantidad máxima de redes sociales conectables según el plan.
 */
export function getMaxConnectedNetworks(plan?: string | null): number {
  return getPlanConfig(plan).maxConnectedNetworks;
}

/**
 * Evalúa si el usuario aún puede conectar una red social adicional dentro del tope de su plan.
 */
export function canConnectMoreNetworks(
  currentConnectedCount: number,
  plan?: string | null,
  isAdmin: boolean = false
): boolean {
  if (isAdmin) return true;
  const max = getMaxConnectedNetworks(plan);
  return currentConnectedCount < max;
}

/**
 * Verifica si una red social específica está permitida en el plan.
 */
export function isPlatformAllowed(plan: string | null | undefined, platform: string): boolean {
  const config = getPlanConfig(plan);
  const normalizedPlatform = platform.toLowerCase().trim();
  return config.allowedPlatforms.some((p) => p.toLowerCase() === normalizedPlatform);
}

/**
 * Verifica si una feature exclusiva está habilitada en el plan.
 */
export function hasPlanFeature(plan: string | null | undefined, feature: keyof PlanFeatures): boolean {
  const config = getPlanConfig(plan);
  return Boolean(config.features[feature]);
}

export interface SubscriptionExpiryInfo {
  endDate: Date | null;
  endDateIso: string | null;
  formattedDate: string | null;
  daysRemaining: number | null;
  isExpired: boolean;
  isExpiringSoon: boolean;
  isEstimated: boolean;
}

function parseAnyDate(raw: any, asEndOfDay = false): Date | null {
  if (!raw) return null;
  try {
    let dateObj: Date | null = null;
    if (typeof raw?.toDate === 'function') {
      dateObj = raw.toDate();
    } else if (raw instanceof Date) {
      dateObj = new Date(raw.getTime());
    } else if (typeof raw === 'number') {
      dateObj = new Date(raw);
    } else if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        dateObj = new Date(`${trimmed}T${asEndOfDay ? '23:59:59' : '12:00:00'}`);
      } else {
        dateObj = new Date(trimmed);
      }
    }
    if (!dateObj || Number.isNaN(dateObj.getTime())) return null;
    if (asEndOfDay) {
      dateObj.setHours(23, 59, 59, 999);
    }
    return dateObj;
  } catch {
    return null;
  }
}

/**
 * Resuelve la fecha de término de la suscripción de un usuario y los días restantes.
 * Si no existe una fecha de término explícita, intenta estimarla desde la fecha de inicio
 * o último pago según el ciclo de facturación (30 días mensual, 365 anual, 7 prueba).
 */
export interface StrategyPostBudget {
  durationDays: 7 | 14;
  baseTargetPosts: number;
  remainingPosts: number;
  allowedPosts: number;
  canGenerate: boolean;
  isUnlimited: boolean;
}

/**
 * Calcula cuántas piezas/posts se pueden generar en una estrategia (7 o 14 días)
 * de acuerdo al plan y saldo mensual disponible.
 * Regla: 1 pieza creada = 1 post (publicarla en 2 o 4 redes sociales sigue contando como 1 solo post).
 */
export function computeStrategyPostBudget(params: {
  durationDays: 7 | 14;
  planPostsLimit: number;
  postsUsedThisMonth: number;
}): StrategyPostBudget {
  const durationDays: 7 | 14 = params.durationDays === 7 ? 7 : 14;
  const planLimit = Number(params.planPostsLimit || 0);
  const used = Math.max(0, Number(params.postsUsedThisMonth || 0));
  const isUnlimited = planLimit >= 9000;

  if (isUnlimited) {
    return {
      durationDays,
      baseTargetPosts: durationDays,
      remainingPosts: 999999,
      allowedPosts: durationDays,
      canGenerate: true,
      isUnlimited: true,
    };
  }

  const safeLimit = Math.max(0, planLimit);
  const baseTargetPosts =
    safeLimit === 0
      ? 0
      : durationDays === 7
      ? Math.max(1, Math.min(7, Math.ceil(safeLimit / 4)))
      : Math.max(1, Math.min(14, Math.ceil(safeLimit / 2)));

  const remainingPosts = Math.max(0, safeLimit - used);
  const allowedPosts = Math.min(baseTargetPosts, remainingPosts);

  return {
    durationDays,
    baseTargetPosts,
    remainingPosts,
    allowedPosts,
    canGenerate: allowedPosts > 0,
    isUnlimited: false,
  };
}

export function resolveSubscriptionExpiry(
  userData: Record<string, any> | null | undefined,
  isAdmin = false
): SubscriptionExpiryInfo {
  const empty: SubscriptionExpiryInfo = {
    endDate: null,
    endDateIso: null,
    formattedDate: null,
    daysRemaining: null,
    isExpired: false,
    isExpiringSoon: false,
    isEstimated: false,
  };

  if (!userData || isAdmin) return empty;

  const rawExplicitExpiry =
    userData.commercialMeta?.endDate ||
    userData.planEndDate ||
    userData.planExpiry ||
    userData.trialEndsAt ||
    null;

  let endDate = parseAnyDate(rawExplicitExpiry, true);
  let isEstimated = false;

  if (!endDate) {
    const rawStart =
      userData.commercialMeta?.startDate ||
      userData.planStartDate ||
      userData.lastPaymentDate ||
      userData.createdAt ||
      null;
    const startDate = parseAnyDate(rawStart, false);
    if (startDate) {
      const planId = normalizePlanId(userData.plan);
      const billingCycle = String(
        userData.commercialMeta?.billingCycle || userData.billingCycle || 'monthly'
      ).toLowerCase();
      const cycleDays =
        planId === 'free'
          ? 7
          : billingCycle === 'annual' || billingCycle === 'anual'
          ? 365
          : 30;
      endDate = new Date(startDate.getTime());
      endDate.setDate(endDate.getDate() + cycleDays);
      endDate.setHours(23, 59, 59, 999);
      isEstimated = true;
    }
  }

  if (!endDate) return empty;

  const now = new Date();
  const diffMs = endDate.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const yyyy = endDate.getFullYear();
  const mm = String(endDate.getMonth() + 1).padStart(2, '0');
  const dd = String(endDate.getDate()).padStart(2, '0');

  return {
    endDate,
    endDateIso: `${yyyy}-${mm}-${dd}`,
    formattedDate: endDate.toLocaleDateString('es-CL', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
    daysRemaining,
    isExpired: daysRemaining <= 0,
    isExpiringSoon: daysRemaining > 0 && daysRemaining <= 7,
    isEstimated,
  };
}
