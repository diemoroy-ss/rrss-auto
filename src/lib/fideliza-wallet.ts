export const GLOBAL_FIDELIZA_PHONE_KEY = "sp_fideliza_phone";
export const GLOBAL_FIDELIZA_NAME_KEY = "sp_fideliza_name";

export interface WalletLoyaltyCard {
  memberId: string;
  clubId: string;
  merchantCode?: string;
  businessName: string;
  rubro?: string;
  logoUrl?: string | null;
  primaryColor?: string;
  mode?: "visits" | "amount";
  programName: string;
  rewardTitle: string;
  targetGoal: number;
  currentStamps: number;
  stampsRemaining: number;
  progressPercent: number;
  totalVisits: number;
  rewardsEarned: number;
  rewardsRedeemed: number;
  pendingRewards: Array<{ code: string; rewardTitle: string; createdAt: string }>;
  pendingRewardsCount: number;
  hasRewardReady: boolean;
  stampIcon: string;
  cleanPhone: string;
  memberName?: string;
  lastVisitAt?: string | null;
  cardUrl: string;
}

/**
 * Extrae los dígitos útiles de un número telefónico (últimos 9 dígitos para Chile/LATAM).
 */
export function normalizeWalletPhone(input: string): string {
  const digits = String(input || "").replace(/\D/g, "");
  if (digits.length < 8) return "";
  return digits.slice(-9);
}

/**
 * Formatea un teléfono chileno de 9 dígitos para lectura rápida al dictarlo en caja.
 * Ej: "987654321" -> "+56 9 8765 4321"
 */
export function formatDisplayPhone(input: string): string {
  const digits = String(input || "").replace(/\D/g, "");
  const nine = digits.slice(-9);
  if (nine.length === 9 && nine.startsWith("9")) {
    return `+56 ${nine[0]} ${nine.slice(1, 5)} ${nine.slice(5)}`;
  }
  return input.trim();
}

/**
 * Separa las tarjetas que tienen premios listos para canjear de las tarjetas en progreso.
 */
export function partitionWalletCards(cards: WalletLoyaltyCard[]): {
  readyRewards: Array<{
    clubId: string;
    businessName: string;
    cleanPhone: string;
    code: string;
    rewardTitle: string;
    primaryColor: string;
  }>;
  totalPendingRewards: number;
} {
  const readyRewards: Array<{
    clubId: string;
    businessName: string;
    cleanPhone: string;
    code: string;
    rewardTitle: string;
    primaryColor: string;
  }> = [];

  for (const card of cards) {
    if (Array.isArray(card.pendingRewards) && card.pendingRewards.length > 0) {
      for (const rw of card.pendingRewards) {
        readyRewards.push({
          clubId: card.clubId,
          businessName: card.businessName,
          cleanPhone: card.cleanPhone,
          code: rw.code,
          rewardTitle: rw.rewardTitle || card.rewardTitle,
          primaryColor: card.primaryColor || "#1EA866",
        });
      }
    }
  }

  return {
    readyRewards,
    totalPendingRewards: readyRewards.length,
  };
}

/**
 * Persiste el teléfono (y opcionalmente el nombre) en almacenamiento local
 * para recordar al socio entre múltiples comercios de Fideliza.
 */
export function saveGlobalFidelizaIdentity(phone: string, name?: string) {
  if (typeof window === "undefined") return;
  const clean = normalizeWalletPhone(phone);
  if (clean) {
    localStorage.setItem(GLOBAL_FIDELIZA_PHONE_KEY, clean);
  }
  if (name && name.trim()) {
    localStorage.setItem(GLOBAL_FIDELIZA_NAME_KEY, name.trim());
  }
}

export function readGlobalFidelizaIdentity(): { phone: string | null; name: string | null } {
  if (typeof window === "undefined") return { phone: null, name: null };
  return {
    phone: localStorage.getItem(GLOBAL_FIDELIZA_PHONE_KEY),
    name: localStorage.getItem(GLOBAL_FIDELIZA_NAME_KEY),
  };
}

export function clearGlobalFidelizaIdentity() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(GLOBAL_FIDELIZA_PHONE_KEY);
  localStorage.removeItem(GLOBAL_FIDELIZA_NAME_KEY);
}
