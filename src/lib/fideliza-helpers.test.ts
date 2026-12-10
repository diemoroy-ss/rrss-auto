import { describe, it, expect } from 'vitest';
import {
  resolveMemberStamps,
  getLoyaltyUnitLabels,
  computeStampsToAdd,
  validatePurchaseRequirement,
  isMemberOwnedByBusiness,
  validateReceiptOcrPayload,
  classifyMemberSegments,
  buildSegmentReminderMessage,
  buildMembersCsv,
  clampGoalForMode,
  resolveRewardTiers,
  getNextRewardTier,
  applyStampsWithTiers,
} from './fideliza-helpers';

describe('fideliza-helpers', () => {
  describe('resolveMemberStamps', () => {
    it('lee stamps o currentStamps y cae a 0 si faltan ambos', () => {
      expect(resolveMemberStamps({ stamps: 4 })).toBe(4);
      expect(resolveMemberStamps({ currentStamps: 3 })).toBe(3);
      expect(resolveMemberStamps({ stamps: 2, currentStamps: 5 })).toBe(2);
      expect(resolveMemberStamps({})).toBe(0);
      expect(resolveMemberStamps(null)).toBe(0);
    });
  });

  describe('getLoyaltyUnitLabels', () => {
    it('retorna etiquetas de visitas/sellos vs monto/puntos', () => {
      expect(getLoyaltyUnitLabels('visits')).toMatchObject({
        singular: 'visita',
        plural: 'visitas',
        stampNoun: 'sello',
        actionAddLabel: 'Sumar +1 Sello',
      });
      expect(getLoyaltyUnitLabels('amount')).toMatchObject({
        singular: 'punto',
        plural: 'puntos',
        stampNoun: 'punto',
        actionAddLabel: 'Sumar Puntos',
      });
    });
  });

  describe('computeStampsToAdd', () => {
    it('calcula 1 en visits y división exacta en amount', () => {
      expect(computeStampsToAdd({ mode: 'visits' }, 15000)).toBe(1);
      expect(computeStampsToAdd({ mode: 'amount', amountPerPoint: 2000 }, 7500)).toBe(3);
      expect(computeStampsToAdd({ mode: 'amount', amountPerPoint: 2000 }, 500)).toBe(1);
    });
  });

  describe('validatePurchaseRequirement', () => {
    it('bloquea monto 0 o vacío cuando existe minPurchaseAmount (cierra bypass)', () => {
      const resZero = validatePurchaseRequirement({ mode: 'visits', minPurchaseAmount: 5000 }, 0);
      expect(resZero.valid).toBe(false);
      expect(resZero.error).toContain('$5.000');

      const resLow = validatePurchaseRequirement({ mode: 'visits', minPurchaseAmount: 5000 }, 3500);
      expect(resLow.valid).toBe(false);

      const resOk = validatePurchaseRequirement({ mode: 'visits', minPurchaseAmount: 5000 }, 5000);
      expect(resOk.valid).toBe(true);
    });

    it('exige monto mayor a 0 cuando el modo es por monto gastado', () => {
      const resAmountZero = validatePurchaseRequirement({ mode: 'amount', minPurchaseAmount: 0 }, 0);
      expect(resAmountZero.valid).toBe(false);

      const resBypass = validatePurchaseRequirement({ mode: 'amount', minPurchaseAmount: 5000 }, 0, true);
      expect(resBypass.valid).toBe(true);
    });
  });

  describe('isMemberOwnedByBusiness', () => {
    it('verifica coincidencia exacta de userId y profileId', () => {
      expect(isMemberOwnedByBusiness({ userId: 'u1', profileId: 'p1' }, 'u1', 'p1')).toBe(true);
      expect(isMemberOwnedByBusiness({ userId: 'u1' }, 'u1', 'default')).toBe(true);
      expect(isMemberOwnedByBusiness({ userId: 'u2', profileId: 'p1' }, 'u1', 'p1')).toBe(false);
      expect(isMemberOwnedByBusiness({ userId: 'u1', profileId: 'p2' }, 'u1', 'p1')).toBe(false);
    });
  });

  describe('validateReceiptOcrPayload', () => {
    it('rechaza comercio distinto, boleta antigua, monto insuficiente y monto 0', () => {
      expect(
        validateReceiptOcrPayload({ isReceipt: true, isValid: true, merchantMatches: false, totalAmount: 10000 })
      ).toEqual({
        valid: false,
        error: 'La boleta detectada no corresponde a este comercio.',
      });

      expect(
        validateReceiptOcrPayload({ isReceipt: true, isValid: true, merchantMatches: true, isRecentDate: false, totalAmount: 10000 })
      ).toEqual({
        valid: false,
        error: 'Esta boleta tiene una fecha antigua. Solo se aceptan comprobantes recientes (últimos 7 días).',
      });

      const belowMin = validateReceiptOcrPayload(
        { isReceipt: true, isValid: true, merchantMatches: true, isRecentDate: true, totalAmount: 2500 },
        5000
      );
      expect(belowMin.valid).toBe(false);
      expect(belowMin.error).toContain('$2.500');

      const zeroAmount = validateReceiptOcrPayload(
        { isReceipt: true, isValid: true, merchantMatches: true, isRecentDate: true, totalAmount: 0 },
        0
      );
      expect(zeroAmount.valid).toBe(false);

      expect(
        validateReceiptOcrPayload({ isReceipt: true, isValid: true, merchantMatches: true, isRecentDate: true, totalAmount: 8500 }, 5000)
      ).toEqual({ valid: true });
    });
  });

  describe('classifyMemberSegments, buildSegmentReminderMessage & buildMembersCsv', () => {
    const now = new Date('2026-11-22T15:00:00Z').getTime();

    it('clasifica correctamente near_reward, pending_reward, inactive_21d y vip', () => {
      const mNear = classifyMemberSegments(
        { stamps: 4, totalVisits: 4, lastVisitAt: '2026-11-20T12:00:00Z' },
        5,
        now
      );
      expect(mNear.nearReward).toBe(true);
      expect(mNear.inactive21d).toBe(false);

      const mInactivePendingVip = classifyMemberSegments(
        {
          stamps: 1,
          totalVisits: 6,
          rewardsEarned: 1,
          pendingRewards: [{ code: 'VIP-A1B2', rewardTitle: 'Café', createdAt: '2026-10-01' }],
          lastVisitAt: '2026-10-20T12:00:00Z',
        },
        5,
        now
      );
      expect(mInactivePendingVip.hasPendingReward).toBe(true);
      expect(mInactivePendingVip.inactive21d).toBe(true);
      expect(mInactivePendingVip.vip).toBe(true);
    });

    it('genera recordatorios con nombre, progreso, código de premio y CSV con BOM', () => {
      const msgNear = buildSegmentReminderMessage(
        'near_reward',
        { name: 'Camila Soto', stamps: 4 },
        'Café Austral',
        { programName: 'Club Café', targetGoal: 5, rewardTitle: 'Capuccino', mode: 'visits' },
        'https://fideliza.socialpilot.cl/SP-1234'
      );
      expect(msgNear).toContain('Camila');
      expect(msgNear).toContain('solo 1 visita');
      expect(msgNear).toContain('4 de 5');

      const msgPending = buildSegmentReminderMessage(
        'pending_reward',
        {
          name: 'Diego',
          stamps: 0,
          pendingRewards: [{ code: 'VIP-9999', rewardTitle: 'Hamburguesa', createdAt: '2026-11-01' }],
        },
        'Manía',
        { targetGoal: 5, rewardTitle: 'Hamburguesa' },
        'https://fideliza.socialpilot.cl/SP-1234'
      );
      expect(msgPending).toContain('VIP-9999');

      const csv = buildMembersCsv(
        [{ name: 'Camila "Cami"', phone: '+56912345678', stamps: 3, birthday: '15/08', totalSpent: 15000 }],
        5
      );
      expect(csv.startsWith('\uFEFFNombre,Telefono')).toBe(true);
      expect(csv).toContain('"Camila ""Cami"""');
      expect(csv).toContain('"15/08"');
    });
  });

  describe('escalas de premios y metas por monto', () => {
    it('permite metas mayores a 30 en modo monto pero limita visitas a 30', () => {
      expect(clampGoalForMode(120, 'visits')).toBe(30);
      expect(clampGoalForMode(120, 'amount')).toBe(120);
      expect(clampGoalForMode(500, 'amount')).toBe(500);
    });

    it('resuelve escalas ordenadas y cae a meta única si no hay rewardTiers', () => {
      const legacy = resolveRewardTiers({ mode: 'visits', targetGoal: 6, rewardTitle: 'Café' });
      expect(legacy).toHaveLength(1);
      expect(legacy[0]).toMatchObject({ goal: 6, rewardTitle: 'Café' });

      const multi = resolveRewardTiers({
        mode: 'visits',
        rewardTiers: [
          { id: 't2', goal: 6, rewardTitle: 'Torta' },
          { id: 't1', goal: 3, rewardTitle: 'Café' },
        ],
      });
      expect(multi.map((t) => t.goal)).toEqual([3, 6]);
      expect(multi.map((t) => t.rewardTitle)).toEqual(['Café', 'Torta']);
    });

    it('desbloquea escalas intermedias sin perder sellos, reinicia al final y protege duplicados tras ajuste negativo', () => {
      const tiers = [
        { id: 't1', goal: 3, rewardTitle: 'Café gratis' },
        { id: 't2', goal: 6, rewardTitle: 'Torta + Café' },
      ];
      let seq = 1;
      const gen = () => `VIP-000${seq++}`;

      // 2 -> 3: desbloquea Café, mantiene 3/6
      const step1 = applyStampsWithTiers({
        currentStampsValue: 2,
        delta: 1,
        initialRewardsEarned: 0,
        initialPendingRewards: [],
        tiers,
        codeGenerator: gen,
      });
      expect(step1.currentStamps).toBe(3);
      expect(step1.newlyUnlockedRewards.map((r) => r.rewardTitle)).toEqual(['Café gratis']);
      expect(step1.unlockedTierGoalsInCycle).toEqual([3]);
      expect(getNextRewardTier(tiers, step1.currentStamps, step1.unlockedTierGoalsInCycle)).toMatchObject({
        remaining: 3,
        maxGoal: 6,
      });

      // Ajuste negativo -1 (3 -> 2) y luego +1 (2 -> 3): no debe volver a entregar Café
      const rollback = applyStampsWithTiers({
        currentStampsValue: step1.currentStamps,
        delta: -1,
        initialRewardsEarned: step1.rewardsEarned,
        initialPendingRewards: step1.pendingRewards,
        initialUnlockedTierGoalsInCycle: step1.unlockedTierGoalsInCycle,
        tiers,
        codeGenerator: gen,
      });
      expect(rollback.currentStamps).toBe(2);
      const reAdd = applyStampsWithTiers({
        currentStampsValue: rollback.currentStamps,
        delta: 1,
        initialRewardsEarned: rollback.rewardsEarned,
        initialPendingRewards: rollback.pendingRewards,
        initialUnlockedTierGoalsInCycle: rollback.unlockedTierGoalsInCycle,
        tiers,
        codeGenerator: gen,
      });
      expect(reAdd.currentStamps).toBe(3);
      expect(reAdd.newlyUnlockedRewards).toHaveLength(0);

      // Llegar a 6: desbloquea Torta + Café y reinicia ciclo a 0 con hits limpios
      const stepFinal = applyStampsWithTiers({
        currentStampsValue: 5,
        delta: 1,
        initialRewardsEarned: reAdd.rewardsEarned,
        initialPendingRewards: reAdd.pendingRewards,
        initialUnlockedTierGoalsInCycle: reAdd.unlockedTierGoalsInCycle,
        tiers,
        codeGenerator: gen,
      });
      expect(stepFinal.currentStamps).toBe(0);
      expect(stepFinal.unlockedTierGoalsInCycle).toEqual([]);
      expect(stepFinal.newlyUnlockedRewards.map((r) => r.rewardTitle)).toEqual(['Torta + Café']);
      expect(stepFinal.pendingRewards).toHaveLength(2);
    });

    it('soporta compras grandes en modo puntos cruzando varias escalas y arrastrando saldo', () => {
      const tiers = [
        { id: 'p1', goal: 50, rewardTitle: 'Café gratis' },
        { id: 'p2', goal: 150, rewardTitle: 'Almuerzo completo' },
      ];
      let seq = 1;
      const res = applyStampsWithTiers({
        currentStampsValue: 0,
        delta: 180,
        initialRewardsEarned: 0,
        initialPendingRewards: [],
        tiers,
        codeGenerator: () => `VIP-P${seq++}`,
      });

      expect(res.newlyUnlockedRewards.map((r) => r.rewardTitle)).toEqual([
        'Café gratis',
        'Almuerzo completo',
      ]);
      expect(res.currentStamps).toBe(30);
      expect(res.unlockedTierGoalsInCycle).toEqual([]);
    });
  });
});
