import { describe, it, expect } from "vitest";
import {
  normalizeWalletPhone,
  formatDisplayPhone,
  partitionWalletCards,
  type WalletLoyaltyCard,
} from "./fideliza-wallet";

describe("fideliza-wallet helpers", () => {
  it("normaliza teléfonos chilenos con o sin +56 y rechaza números cortos", () => {
    expect(normalizeWalletPhone("+56 9 8765 4321")).toBe("987654321");
    expect(normalizeWalletPhone("9 8765-4321")).toBe("987654321");
    expect(normalizeWalletPhone("12345")).toBe("");
  });

  it("formatea números de 9 dígitos para dictar fácil en caja", () => {
    expect(formatDisplayPhone("987654321")).toBe("+56 9 8765 4321");
    expect(formatDisplayPhone("56912345678")).toBe("+56 9 1234 5678");
  });

  it("extrae correctamente premios pendientes a través de múltiples comercios", () => {
    const cards: WalletLoyaltyCard[] = [
      {
        memberId: "m1",
        clubId: "SP-AAAA",
        businessName: "Tostaduría Central",
        programName: "Club del Café",
        rewardTitle: "Cappuccino gratis",
        targetGoal: 6,
        currentStamps: 2,
        stampsRemaining: 4,
        progressPercent: 33,
        totalVisits: 8,
        rewardsEarned: 1,
        rewardsRedeemed: 0,
        pendingRewards: [
          { code: "VIP-1234", rewardTitle: "Cappuccino gratis", createdAt: "2026-12-01T10:00:00Z" },
        ],
        pendingRewardsCount: 1,
        hasRewardReady: true,
        stampIcon: "coffee",
        cleanPhone: "987654321",
        cardUrl: "https://fideliza.socialpilot.cl/SP-AAAA?phone=987654321",
      },
      {
        memberId: "m2",
        clubId: "SP-BBBB",
        businessName: "Nomo Barber",
        programName: "Club Frecuente",
        rewardTitle: "50% en corte",
        targetGoal: 5,
        currentStamps: 3,
        stampsRemaining: 2,
        progressPercent: 60,
        totalVisits: 3,
        rewardsEarned: 0,
        rewardsRedeemed: 0,
        pendingRewards: [],
        pendingRewardsCount: 0,
        hasRewardReady: false,
        stampIcon: "star",
        cleanPhone: "987654321",
        cardUrl: "https://fideliza.socialpilot.cl/SP-BBBB?phone=987654321",
      },
    ];

    const res = partitionWalletCards(cards);
    expect(res.totalPendingRewards).toBe(1);
    expect(res.readyRewards[0]).toMatchObject({
      clubId: "SP-AAAA",
      businessName: "Tostaduría Central",
      code: "VIP-1234",
    });
  });
});
