import { describe, it, expect } from 'vitest';
import {
  PLAN_CONFIGS,
  LOCAL_PLANS_ORDER,
  MARKETING_PLANS_ORDER,
  normalizePlanId,
  getPlanConfig,
  getModulesForPlan,
  getMaxConnectedNetworks,
  canConnectMoreNetworks,
  isPlatformAllowed,
  hasPlanFeature,
  computeStrategyPostBudget,
} from './plans';

describe('plans — Catálogo modular (Locales + 3 Planes Marketing con Lanzamiento + VIP)', () => {
  describe('normalizePlanId', () => {
    it('resuelve los nuevos planes locales e independientes', () => {
      expect(normalizePlanId('carta_qr')).toBe('carta_qr');
      expect(normalizePlanId('menu-qr')).toBe('carta_qr');
      expect(normalizePlanId('only_qr')).toBe('carta_qr');
      expect(normalizePlanId('fideliza')).toBe('fideliza');
      expect(normalizePlanId('only_fideliza')).toBe('fideliza');
      expect(normalizePlanId('qr_fideliza')).toBe('qr_fideliza');
      expect(normalizePlanId('combo_local')).toBe('qr_fideliza');
    });

    it('resuelve los 3 planes de Marketing y aliases legacy', () => {
      expect(normalizePlanId('esencial')).toBe('esencial');
      expect(normalizePlanId('presencia')).toBe('esencial');
      expect(normalizePlanId('starter')).toBe('esencial');
      expect(normalizePlanId('crecimiento')).toBe('crecimiento');
      expect(normalizePlanId('pro')).toBe('crecimiento');
      expect(normalizePlanId('growth')).toBe('crecimiento');
      expect(normalizePlanId('escala')).toBe('escala');
      expect(normalizePlanId('scale')).toBe('escala');
      expect(normalizePlanId('piloto-automatico')).toBe('piloto_automatico');
      expect(normalizePlanId('business')).toBe('piloto_automatico');
      expect(normalizePlanId('free')).toBe('free');
    });
  });

  describe('Precios de lista vs precios de lanzamiento y límites por plan', () => {
    it('configura los 3 planes de Marketing con lista $59.990/$99.990/$159.990 y lanzamiento $49.990/$89.990/$149.990', () => {
      expect(MARKETING_PLANS_ORDER).toEqual(['esencial', 'crecimiento', 'escala']);

      expect(PLAN_CONFIGS.esencial.listPriceClp).toBe(59990);
      expect(PLAN_CONFIGS.esencial.priceClp).toBe(49990);
      expect(PLAN_CONFIGS.esencial.maxConnectedNetworks).toBe(2);
      expect(PLAN_CONFIGS.esencial.maxPostsPerMonth).toBe(12);

      expect(PLAN_CONFIGS.crecimiento.listPriceClp).toBe(99990);
      expect(PLAN_CONFIGS.crecimiento.priceClp).toBe(89990);
      expect(PLAN_CONFIGS.crecimiento.maxConnectedNetworks).toBe(4);
      expect(PLAN_CONFIGS.crecimiento.maxPostsPerMonth).toBe(30);

      expect(PLAN_CONFIGS.escala.listPriceClp).toBe(159990);
      expect(PLAN_CONFIGS.escala.priceClp).toBe(149990);
      expect(PLAN_CONFIGS.escala.maxConnectedNetworks).toBe(7);
      expect(PLAN_CONFIGS.escala.maxPostsPerMonth).toBe(60);
    });

    it('configura los planes locales con precios independientes y sin módulos de Marketing', () => {
      expect(LOCAL_PLANS_ORDER).toEqual(['carta_qr', 'fideliza', 'qr_fideliza']);

      expect(PLAN_CONFIGS.carta_qr.priceClp).toBe(14990);
      expect(getModulesForPlan('carta_qr')).toEqual({ marketing: false, qr: true, fideliza: false });

      expect(PLAN_CONFIGS.fideliza.priceClp).toBe(19990);
      expect(getModulesForPlan('fideliza')).toEqual({ marketing: false, qr: false, fideliza: true });

      expect(PLAN_CONFIGS.qr_fideliza.priceClp).toBe(29990);
      expect(getModulesForPlan('qr_fideliza')).toEqual({ marketing: false, qr: true, fideliza: true });
    });

    it('asigna módulos correctos a los 3 planes de Marketing', () => {
      expect(getModulesForPlan('esencial')).toEqual({ marketing: true, qr: false, fideliza: false });
      expect(getModulesForPlan('crecimiento')).toEqual({ marketing: true, qr: true, fideliza: true });
      expect(getModulesForPlan('escala')).toEqual({ marketing: true, qr: true, fideliza: true });
    });
  });

  describe('Tope de redes conectadas y features por plan', () => {
    it('valida el máximo de redes conectadas por plan y permite siempre a admins', () => {
      expect(getMaxConnectedNetworks('carta_qr')).toBe(0);
      expect(getMaxConnectedNetworks('esencial')).toBe(2);
      expect(getMaxConnectedNetworks('crecimiento')).toBe(4);
      expect(getMaxConnectedNetworks('escala')).toBe(7);

      expect(canConnectMoreNetworks(1, 'esencial')).toBe(true);
      expect(canConnectMoreNetworks(2, 'esencial')).toBe(false);
      expect(canConnectMoreNetworks(2, 'crecimiento')).toBe(true);
      expect(canConnectMoreNetworks(4, 'crecimiento')).toBe(false);
      expect(canConnectMoreNetworks(5, 'escala')).toBe(true);
      expect(canConnectMoreNetworks(5, 'esencial', true)).toBe(true);
    });

    it('permite elegir entre las principales redes en Esencial y desbloquea todas en Escala', () => {
      expect(isPlatformAllowed('esencial', 'instagram')).toBe(true);
      expect(isPlatformAllowed('esencial', 'linkedin')).toBe(true);
      expect(isPlatformAllowed('esencial', 'youtube')).toBe(false);
      expect(isPlatformAllowed('escala', 'youtube')).toBe(true);
      expect(isPlatformAllowed('escala', 'googleBusiness')).toBe(true);
      expect(isPlatformAllowed('carta_qr', 'instagram')).toBe(false);
    });

    it('diferencia features avanzadas entre Esencial, Crecimiento y Escala', () => {
      expect(hasPlanFeature('esencial', 'competitorSpy')).toBe(false);
      expect(hasPlanFeature('crecimiento', 'competitorSpy')).toBe(true);
      expect(hasPlanFeature('crecimiento', 'blogSeo')).toBe(false);
      expect(hasPlanFeature('escala', 'blogSeo')).toBe(true);
      expect(getPlanConfig('presencia').id).toBe('esencial');
    });
  });

  describe('computeStrategyPostBudget', () => {
    it('calculates 7-day and 14-day post counts proportionally to plan limit (1 piece = 1 post)', () => {
      const es7 = computeStrategyPostBudget({ durationDays: 7, planPostsLimit: 12, postsUsedThisMonth: 0 });
      expect(es7.allowedPosts).toBe(3);
      expect(es7.canGenerate).toBe(true);

      const es14 = computeStrategyPostBudget({ durationDays: 14, planPostsLimit: 12, postsUsedThisMonth: 0 });
      expect(es14.allowedPosts).toBe(6);

      const cr14 = computeStrategyPostBudget({ durationDays: 14, planPostsLimit: 24, postsUsedThisMonth: 0 });
      expect(cr14.allowedPosts).toBe(12);
    });

    it('caps allowed posts by remaining monthly quota and blocks when exhausted', () => {
      const partial = computeStrategyPostBudget({ durationDays: 14, planPostsLimit: 12, postsUsedThisMonth: 10 });
      expect(partial.remainingPosts).toBe(2);
      expect(partial.allowedPosts).toBe(2);
      expect(partial.canGenerate).toBe(true);

      const exhausted = computeStrategyPostBudget({ durationDays: 7, planPostsLimit: 12, postsUsedThisMonth: 12 });
      expect(exhausted.remainingPosts).toBe(0);
      expect(exhausted.allowedPosts).toBe(0);
      expect(exhausted.canGenerate).toBe(false);
    });
  });
});
