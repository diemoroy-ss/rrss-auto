export interface FidelizacionRewardTier {
  id: string;
  goal: number;
  rewardTitle: string;
  rewardDescription?: string;
  rewardCatalogItemId?: string;
  rewardProductImage?: string;
}

export type FidelizacionConfig = {
  enabled: boolean;
  programName: string;
  mode: "visits" | "amount";
  targetGoal: number;
  amountPerPoint?: number;
  minPurchaseAmount?: number;
  rewardTitle: string;
  rewardDescription?: string;
  rewardProductId?: string;
  rewardCatalogItemId?: string;
  rewardProductImage?: string;
  rewardTiers?: FidelizacionRewardTier[];
  welcomeBonus: boolean;
  instagramBonus: boolean;
  maxOnePerDay: boolean;
  allowPinValidation: boolean;
  cashierPin: string;
  allowReceiptOcr: boolean;
  allowWhatsappApproval: boolean;
  primaryColor?: string;
  stampIcon?: string;
  merchantCode?: string;
  whatsappSenderPhone?: string;
  evolutionInstanceName?: string;
  evolutionApiKey?: string;
};

export const MAX_GOAL_VISITS = 30;
export const MAX_GOAL_AMOUNT = 100000;

export function getMaxGoalForMode(mode?: "visits" | "amount"): number {
  return mode === "amount" ? MAX_GOAL_AMOUNT : MAX_GOAL_VISITS;
}

export function clampGoalForMode(goal: number, mode?: "visits" | "amount"): number {
  const max = getMaxGoalForMode(mode);
  const parsed = Math.round(Number(goal) || 0);
  return Math.max(2, Math.min(max, parsed || 5));
}

/**
 * Calcula un código corto determinístico (ej: SP-4F9A) para identificar un local en caja y URLs.
 */
export function computeShortMerchantCode(uid: string, profileId: string = "default"): string {
  const input = `${uid}___${profileId}`;
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  }
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let code = "";
  let num = hash;
  for (let i = 0; i < 4; i++) {
    code += chars[num % chars.length];
    num = Math.floor(num / chars.length);
  }
  return `SP-${code}`;
}

export const DEFAULT_FIDELIZACION_CONFIG: FidelizacionConfig = {
  enabled: false,
  programName: "Club VIP",
  mode: "visits",
  targetGoal: 4,
  amountPerPoint: 1000,
  minPurchaseAmount: 0,
  rewardTitle: "Producto o Descuento Gratis",
  rewardDescription: "Presenta tu código al completar tus visitas en el local.",
  welcomeBonus: true,
  instagramBonus: true,
  maxOnePerDay: true,
  allowPinValidation: true,
  cashierPin: "1234",
  allowReceiptOcr: true,
  allowWhatsappApproval: true,
  primaryColor: "#FF6B00",
  stampIcon: "star",
};

export interface LoyaltyPendingReward {
  code: string;
  rewardTitle: string;
  tierGoal?: number;
  createdAt: string;
}

export interface LoyaltyMemberLike {
  id?: string;
  userId?: string;
  profileId?: string;
  name?: string;
  phone?: string;
  cleanPhone?: string;
  email?: string;
  birthday?: string;
  stamps?: number;
  currentStamps?: number;
  totalVisits?: number;
  totalSpent?: number;
  rewardsEarned?: number;
  rewardsRedeemed?: number;
  pendingRewards?: LoyaltyPendingReward[];
  unlockedTierGoalsInCycle?: number[];
  lastVisitAt?: string;
  createdAt?: string;
  lastReminderAt?: string;
}

export type CrmSegmentKey =
  | "all"
  | "near_reward"
  | "pending_reward"
  | "inactive_21d"
  | "vip";

/**
 * Resuelve el conteo actual de sellos/puntos tolerando documentos que usen `stamps` o `currentStamps`.
 */
export function resolveMemberStamps(
  member: Pick<LoyaltyMemberLike, "stamps" | "currentStamps"> | null | undefined
): number {
  return Math.max(0, Number(member?.stamps ?? member?.currentStamps ?? 0) || 0);
}

/**
 * Entrega etiquetas consistentes en español según si el club opera por visitas (sellos) o por monto (puntos).
 */
export function getLoyaltyUnitLabels(mode?: "visits" | "amount" | "points") {
  if (mode === "amount" || mode === "points") {
    return {
      singular: "punto",
      plural: "puntos",
      stampNoun: "punto",
      actionAddLabel: "Sumar Puntos",
      modeLabel: "Puntos por monto",
    };
  }
  return {
    singular: "visita",
    plural: "visitas",
    stampNoun: "sello",
    actionAddLabel: "Sumar +1 Sello",
    modeLabel: "Sellos por visita",
  };
}

/**
 * Resuelve la lista ordenada y sin duplicados de escalas de premios para un comercio.
 * Mantiene compatibilidad total con comercios que solo tienen targetGoal + rewardTitle.
 */
export function resolveRewardTiers(
  config: Partial<FidelizacionConfig> | null | undefined
): FidelizacionRewardTier[] {
  const mode = config?.mode === "amount" ? "amount" : "visits";
  const maxAllowed = getMaxGoalForMode(mode);
  const rawTiers = Array.isArray(config?.rewardTiers) ? config.rewardTiers : [];

  const validMap = new Map<number, FidelizacionRewardTier>();
  rawTiers.forEach((tier, idx) => {
    const goal = Math.round(Number(tier?.goal) || 0);
    const title = String(tier?.rewardTitle || "").trim();
    if (goal >= 1 && goal <= maxAllowed && title) {
      validMap.set(goal, {
        id: tier.id || `tier-${idx + 1}-${goal}`,
        goal,
        rewardTitle: title,
        rewardDescription: tier.rewardDescription?.trim() || "",
        rewardCatalogItemId: tier.rewardCatalogItemId || "",
        rewardProductImage: tier.rewardProductImage || "",
      });
    }
  });

  if (validMap.size > 0) {
    return Array.from(validMap.values()).sort((a, b) => a.goal - b.goal);
  }

  const fallbackGoal = Math.max(1, Math.min(maxAllowed, Math.round(Number(config?.targetGoal) || 5)));
  return [
    {
      id: "tier-default",
      goal: fallbackGoal,
      rewardTitle: String(config?.rewardTitle || "Premio Exclusivo").trim() || "Premio Exclusivo",
      rewardDescription: config?.rewardDescription || "",
      rewardCatalogItemId: config?.rewardCatalogItemId || config?.rewardProductId || "",
      rewardProductImage: config?.rewardProductImage || "",
    },
  ];
}

/**
 * Devuelve el próximo escalón de premio que el socio está por desbloquear,
 * cuántos sellos/puntos le faltan y cuál es la meta máxima del ciclo.
 */
export function getNextRewardTier(
  tiers: FidelizacionRewardTier[],
  currentStamps: number,
  unlockedTierGoalsInCycle: number[] = []
): {
  tier: FidelizacionRewardTier;
  remaining: number;
  maxGoal: number;
} {
  const safeTiers =
    tiers.length > 0
      ? [...tiers].sort((a, b) => a.goal - b.goal)
      : [{ id: "tier-default", goal: 5, rewardTitle: "Premio Exclusivo" }];
  const maxGoal = safeTiers[safeTiers.length - 1].goal;
  const stamps = Math.max(0, Number(currentStamps) || 0);
  const unlockedSet = new Set(
    (Array.isArray(unlockedTierGoalsInCycle) ? unlockedTierGoalsInCycle : []).map((n) => Number(n))
  );

  const nextTier =
    safeTiers.find((t) => stamps < t.goal && !unlockedSet.has(t.goal)) ||
    safeTiers.find((t) => stamps < t.goal) ||
    safeTiers[safeTiers.length - 1];

  return {
    tier: nextTier,
    remaining: Math.max(0, nextTier.goal - stamps),
    maxGoal,
  };
}

export interface ApplyStampsWithTiersInput {
  currentStampsValue: number;
  delta: number;
  initialRewardsEarned: number;
  initialPendingRewards: LoyaltyPendingReward[];
  initialUnlockedTierGoalsInCycle?: number[];
  tiers: FidelizacionRewardTier[];
  codeGenerator?: () => string;
  nowIso?: string;
}

export interface ApplyStampsWithTiersResult {
  currentStamps: number;
  rewardsEarned: number;
  pendingRewards: LoyaltyPendingReward[];
  unlockedTierGoalsInCycle: number[];
  newlyUnlockedRewards: LoyaltyPendingReward[];
  unlockedNewReward: boolean;
  latestRewardCode: string;
  goal: number;
}

/**
 * Motor determinístico para acreditar/ajustar sellos o puntos con 1 o múltiples escalas.
 * - Desbloquea premios intermedios sin reiniciar el ciclo.
 * - Al alcanzar la escala máxima del ciclo, desbloquea ese premio, reinicia el ciclo
 *   y arrastra cualquier excedente (ideal para modo puntos por monto).
 * - Protege contra duplicados si un cajero ajusta hacia atrás y luego vuelve a sumar.
 */
export function applyStampsWithTiers(
  input: ApplyStampsWithTiersInput
): ApplyStampsWithTiersResult {
  const {
    currentStampsValue,
    delta,
    initialRewardsEarned,
    initialPendingRewards,
    initialUnlockedTierGoalsInCycle = [],
    tiers,
    codeGenerator = () => `VIP-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
    nowIso = new Date().toISOString(),
  } = input;

  const sortedTiers =
    tiers.length > 0
      ? [...tiers].sort((a, b) => a.goal - b.goal)
      : [{ id: "tier-default", goal: 5, rewardTitle: "Premio Exclusivo" }];
  const maxGoal = Math.max(1, sortedTiers[sortedTiers.length - 1].goal);

  let currentStamps = Math.max(0, Number(currentStampsValue) || 0);
  let rewardsEarned = Math.max(0, Number(initialRewardsEarned) || 0);
  const pendingRewards: LoyaltyPendingReward[] = Array.isArray(initialPendingRewards)
    ? [...initialPendingRewards]
    : [];
  let unlockedInCycle = new Set<number>(
    (Array.isArray(initialUnlockedTierGoalsInCycle) ? initialUnlockedTierGoalsInCycle : [])
      .map((g) => Number(g))
      .filter((g) => g > 0 && g < maxGoal)
  );
  const newlyUnlockedRewards: LoyaltyPendingReward[] = [];

  if (delta < 0) {
    currentStamps = Math.max(0, currentStamps + delta);
  } else if (delta > 0) {
    let remainingDelta = delta;

    while (remainingDelta > 0) {
      const prevStamps = currentStamps;
      const neededToFinishCycle = Math.max(1, maxGoal - prevStamps);
      const step = Math.min(remainingDelta, neededToFinishCycle);
      const nextStamps = prevStamps + step;

      for (const tier of sortedTiers) {
        const crossedTier = prevStamps < tier.goal && nextStamps >= tier.goal;
        const alreadyUnlocked = unlockedInCycle.has(tier.goal);
        if (crossedTier && !alreadyUnlocked) {
          const code = codeGenerator();
          const rewardItem: LoyaltyPendingReward = {
            code,
            rewardTitle: tier.rewardTitle,
            tierGoal: tier.goal,
            createdAt: nowIso,
          };
          pendingRewards.push(rewardItem);
          newlyUnlockedRewards.push(rewardItem);
          rewardsEarned += 1;
          if (tier.goal < maxGoal) {
            unlockedInCycle.add(tier.goal);
          }
        }
      }

      remainingDelta -= step;

      if (nextStamps >= maxGoal) {
        // Ciclo completado: reiniciar contador y limpiar hitos intermedios para el nuevo ciclo
        currentStamps = 0;
        unlockedInCycle = new Set<number>();
      } else {
        currentStamps = nextStamps;
      }
    }
  }

  const latest = newlyUnlockedRewards[newlyUnlockedRewards.length - 1];

  return {
    currentStamps,
    rewardsEarned,
    pendingRewards,
    unlockedTierGoalsInCycle: Array.from(unlockedInCycle).sort((a, b) => a - b),
    newlyUnlockedRewards,
    unlockedNewReward: newlyUnlockedRewards.length > 0,
    latestRewardCode: latest?.code || "",
    goal: maxGoal,
  };
}

/**
 * Calcula cuántos sellos o puntos corresponden a una compra según la mecánica del club.
 */
export function computeStampsToAdd(
  config: { mode?: "visits" | "amount"; amountPerPoint?: number },
  purchaseAmount: number
): number {
  if (config.mode === "amount") {
    const unitClp = Math.max(100, Number(config.amountPerPoint) || 1000);
    const amount = Math.max(0, Number(purchaseAmount) || 0);
    return Math.max(1, Math.floor(amount / unitClp));
  }
  return 1;
}

/**
 * Valida consumo mínimo y presencia de monto obligatorio en clubs por monto gastado,
 * cerrando el bypass cuando se envía monto 0 o vacío.
 */
export function validatePurchaseRequirement(
  config: { mode?: "visits" | "amount"; minPurchaseAmount?: number },
  purchaseAmount: number,
  bypassMinPurchase = false
): { valid: boolean; error?: string } {
  if (bypassMinPurchase) {
    return { valid: true };
  }

  const amt = Number(purchaseAmount) || 0;
  const minAmt = Math.max(0, Number(config.minPurchaseAmount) || 0);

  if (minAmt > 0 && amt < minAmt) {
    return {
      valid: false,
      error: `El consumo mínimo para sumar es de $${minAmt.toLocaleString("es-CL")}. Ingresa el monto de la compra.`,
    };
  }

  if (config.mode === "amount" && amt <= 0) {
    return {
      valid: false,
      error: "Ingresa el monto de la compra en CLP para calcular los puntos.",
    };
  }

  return { valid: true };
}

/**
 * Verifica aislamiento multi-tenant entre el socio consultado y el comercio dueño de la ruta.
 */
export function isMemberOwnedByBusiness(
  member: { userId?: string; profileId?: string } | null | undefined,
  uid: string,
  targetProfileId: string
): boolean {
  return Boolean(
    member &&
      member.userId === uid &&
      (member.profileId || "default") === (targetProfileId || "default")
  );
}

/**
 * Valida la respuesta estructurada de OCR de boleta/voucher antes de emitir sellos.
 */
export function validateReceiptOcrPayload(
  ocrResult: {
    isReceipt?: boolean;
    isValid?: boolean;
    merchantMatches?: boolean;
    isRecentDate?: boolean;
    totalAmount?: number;
    rejectionReason?: string;
  } | null,
  minPurchaseAmount = 0
): { valid: boolean; error?: string } {
  if (!ocrResult?.isReceipt || !ocrResult?.isValid) {
    return {
      valid: false,
      error:
        ocrResult?.rejectionReason ||
        "La imagen subida no parece ser una boleta o comprobante de compra válido.",
    };
  }

  if (ocrResult.merchantMatches === false) {
    return {
      valid: false,
      error: "La boleta detectada no corresponde a este comercio.",
    };
  }

  if (ocrResult.isRecentDate === false) {
    return {
      valid: false,
      error:
        "Esta boleta tiene una fecha antigua. Solo se aceptan comprobantes recientes (últimos 7 días).",
    };
  }

  const detectedAmount = Number(ocrResult.totalAmount) || 0;
  if (minPurchaseAmount > 0 && detectedAmount < minPurchaseAmount) {
    return {
      valid: false,
      error: `La boleta detectada es por $${detectedAmount.toLocaleString("es-CL")}, y el monto mínimo para sumar es $${minPurchaseAmount.toLocaleString("es-CL")}.`,
    };
  }

  if (detectedAmount <= 0) {
    return {
      valid: false,
      error: "No pudimos leer el monto total en la boleta. Toma una foto más nítida.",
    };
  }

  return { valid: true };
}

/**
 * Clasifica a un socio en los segmentos operativos del CRM de retención.
 */
export function classifyMemberSegments(
  member: LoyaltyMemberLike,
  targetGoal: number,
  nowMs = Date.now()
) {
  const stamps = resolveMemberStamps(member);
  const goal = Math.max(1, targetGoal || 5);

  let daysSinceLastVisit: number | null = null;
  const rawDate = member.lastVisitAt || member.createdAt;
  if (rawDate) {
    const parsedMs = new Date(rawDate).getTime();
    if (!Number.isNaN(parsedMs)) {
      daysSinceLastVisit = Math.max(
        0,
        Math.floor((nowMs - parsedMs) / (1000 * 60 * 60 * 24))
      );
    }
  }

  const nearReward = stamps > 0 && goal - stamps === 1;
  const hasPendingReward =
    Array.isArray(member.pendingRewards) && member.pendingRewards.length > 0;
  const inactive21d = daysSinceLastVisit !== null && daysSinceLastVisit >= 21;
  const vip =
    (Number(member.rewardsEarned) || 0) >= 1 ||
    (Number(member.totalVisits) || 0) >= Math.max(4, goal);

  return {
    stamps,
    daysSinceLastVisit,
    nearReward,
    hasPendingReward,
    inactive21d,
    vip,
  };
}

/**
 * Redacta un recordatorio cercano para WhatsApp según el segmento y avance real del socio.
 */
export function buildSegmentReminderMessage(
  segment: CrmSegmentKey,
  member: LoyaltyMemberLike,
  businessName: string,
  config: {
    programName?: string;
    targetGoal?: number;
    rewardTitle?: string;
    rewardTiers?: FidelizacionRewardTier[];
    mode?: "visits" | "amount";
  },
  cardUrl: string
): string {
  const firstName = (member.name || "Hola").trim().split(/\s+/)[0] || "Hola";
  const stamps = resolveMemberStamps(member);
  const tiers = resolveRewardTiers(config);
  const { tier: nextTier } = getNextRewardTier(
    tiers,
    stamps,
    member.unlockedTierGoalsInCycle
  );
  const goal = nextTier.goal;
  const units = getLoyaltyUnitLabels(config.mode);
  const program = config.programName || "Club VIP";
  const reward = nextTier.rewardTitle || config.rewardTitle || "tu premio exclusivo";
  const pending = Array.isArray(member.pendingRewards) ? member.pendingRewards : [];

  if (segment === "pending_reward" || (pending.length > 0 && segment === "all")) {
    const firstReward = pending[0];
    if (firstReward) {
      return `¡Hola ${firstName}! 👋 Te recordamos desde *${businessName}* que ya tienes listo para canjear tu premio *${firstReward.rewardTitle || reward}* (código *${firstReward.code}*). Pásate por el local y muéstralo en caja.\n\n📲 Ver mi tarjeta: ${cardUrl}`;
    }
  }

  if (segment === "near_reward") {
    return `¡Hola ${firstName}! ✨ Estás a *solo 1 ${units.singular}* en *${program}* de *${businessName}* para llevarte *${reward}* (llevas ${stamps} de ${goal}). ¡Te esperamos esta semana!\n\n📲 Tu tarjeta: ${cardUrl}`;
  }

  if (segment === "inactive_21d") {
    return `¡Hola ${firstName}! Te extrañamos por *${businessName}* 😊 Acuérdate de tus *${stamps} de ${goal} ${units.plural}* acumuladas en *${program}* para ganar *${reward}*. Cuando pases por el local te sumamos la siguiente.\n\n📲 Revisa tus ${units.plural}: ${cardUrl}`;
  }

  return `¡Hola ${firstName}! Te saludamos desde *${businessName}* 👋 Tienes *${stamps} de ${goal} ${units.plural}* en *${program}* para canjear *${reward}*.\n\n📲 Ver tu tarjeta aquí: ${cardUrl}`;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Serializa el padrón de socios en CSV compatible con Excel (incluye BOM UTF-8).
 */
export function buildMembersCsv(
  members: LoyaltyMemberLike[],
  targetGoal: number
): string {
  const headers = [
    "Nombre",
    "Telefono",
    "Email",
    "Cumpleanos",
    "Sellos_Actuales",
    "Meta",
    "Visitas_Totales",
    "Premios_Pendientes",
    "Premios_Canjeados",
    "Total_Comprado_CLP",
    "Ultima_Visita",
    "Fecha_Registro",
  ];

  const goal = Math.max(1, Number(targetGoal) || 5);
  const rows = members.map((m) => {
    const stamps = resolveMemberStamps(m);
    const pendingCount = Array.isArray(m.pendingRewards) ? m.pendingRewards.length : 0;
    return [
      escapeCsvCell(m.name || ""),
      escapeCsvCell(m.phone || m.cleanPhone || ""),
      escapeCsvCell(m.email || ""),
      escapeCsvCell(m.birthday || ""),
      escapeCsvCell(stamps),
      escapeCsvCell(goal),
      escapeCsvCell(Number(m.totalVisits) || 0),
      escapeCsvCell(pendingCount),
      escapeCsvCell(Number(m.rewardsRedeemed) || 0),
      escapeCsvCell(Number(m.totalSpent) || 0),
      escapeCsvCell(m.lastVisitAt || ""),
      escapeCsvCell(m.createdAt || ""),
    ].join(",");
  });

  return `\uFEFF${headers.join(",")}\n${rows.join("\n")}`;
}
