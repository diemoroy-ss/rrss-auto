import type { ContractedModules, SaasModuleId } from './saas-modules';
import { getModulesForPlan, normalizePlanId } from './plans';

export type OnboardingTrack = 'marketing' | 'qr' | 'fideliza' | 'local_combo';

export type OnboardingStepId =
  | 'welcome'
  | 'user_type'
  | 'industry'
  | 'goal'
  | 'platforms'
  | 'tone'
  | 'brand_details'
  | 'local_info'
  | 'menu_theme'
  | 'fideliza_setup';

/**
 * Resuelve los módulos iniciales que debe recibir una cuenta al registrarse
 * desde una landing específica (`?module=qr|fideliza|marketing` y/o `?plan=...`).
 */
export function resolveInitialModulesFromParams(params: {
  moduleParam?: string | null;
  planParam?: string | null;
}): ContractedModules {
  const rawModule = (params.moduleParam || '').toLowerCase().trim();
  const rawPlan = (params.planParam || '').toLowerCase().trim();

  // 1. Si viene un plan pagado explícito distinto de free, sus módulos incluidos mandan
  if (rawPlan && rawPlan !== 'free' && rawPlan !== 'demo' && rawPlan !== 'prueba') {
    const normalizedPlan = normalizePlanId(rawPlan);
    if (normalizedPlan !== 'free') {
      return getModulesForPlan(normalizedPlan);
    }
  }

  // 2. Si viene en prueba gratuita (o sin plan) pero con módulo de origen explícito
  if (rawModule === 'qr' || rawModule === 'menu' || rawModule === 'carta_qr') {
    return { marketing: false, qr: true, fideliza: false };
  }
  if (rawModule === 'fideliza' || rawModule === 'fidelizacion') {
    return { marketing: false, qr: false, fideliza: true };
  }
  if (rawModule === 'qr_fideliza' || rawModule === 'local') {
    return { marketing: false, qr: true, fideliza: true };
  }

  // 3. Por defecto (registro desde home principal o /marketing)
  return { marketing: true, qr: false, fideliza: false };
}

/**
 * Determina el flujo de onboarding adecuado según los módulos activos del cliente.
 */
export function getOnboardingTrack(modules: ContractedModules): OnboardingTrack {
  if (modules.marketing) return 'marketing';
  if (modules.qr && modules.fideliza) return 'local_combo';
  if (modules.qr) return 'qr';
  if (modules.fideliza) return 'fideliza';
  return 'marketing';
}

/**
 * Devuelve la lista ordenada de pasos del wizard de onboarding para cada track.
 */
export function getOnboardingSteps(track: OnboardingTrack): OnboardingStepId[] {
  switch (track) {
    case 'qr':
      return ['local_info', 'menu_theme'];
    case 'fideliza':
      return ['local_info', 'fideliza_setup'];
    case 'local_combo':
      return ['local_info', 'menu_theme', 'fideliza_setup'];
    case 'marketing':
    default:
      return [
        'welcome',
        'user_type',
        'industry',
        'goal',
        'platforms',
        'tone',
        'brand_details',
      ];
  }
}

/**
 * Devuelve un copy amigable para la pantalla de registro según el módulo/plan de entrada.
 */
export function getRegistrationSubtitle(params: {
  moduleParam?: string | null;
  planParam?: string | null;
}): string {
  const modules = resolveInitialModulesFromParams(params);
  const track = getOnboardingTrack(modules);
  const rawPlan = (params.planParam || '').toLowerCase().trim();

  if (track === 'qr') {
    return 'Configura tu Carta Digital QR y tu catálogo en menos de 2 minutos.';
  }
  if (track === 'fideliza') {
    return 'Crea tu Club de Sellos y Recompensas digitales con validación en caja.';
  }
  if (track === 'local_combo') {
    return 'Activa tu Carta QR y tu Club Fideliza conectados sobre un solo catálogo.';
  }
  if (rawPlan && rawPlan !== 'free') {
    return `Estás a un paso de activar tu plan ${normalizePlanId(rawPlan).replace(/_/g, ' ').toUpperCase()}.`;
  }
  return 'Comienza a operar tus redes con el apoyo de nuestros agentes especializados.';
}

export function normalizeModuleParam(raw?: string | null): SaasModuleId | null {
  const clean = (raw || '').toLowerCase().trim();
  if (clean === 'qr' || clean === 'menu' || clean === 'carta_qr') return 'qr';
  if (clean === 'fideliza' || clean === 'fidelizacion') return 'fideliza';
  if (clean === 'marketing') return 'marketing';
  return null;
}
