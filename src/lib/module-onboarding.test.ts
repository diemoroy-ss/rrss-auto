import { describe, it, expect } from 'vitest';
import {
  resolveInitialModulesFromParams,
  getOnboardingTrack,
  getOnboardingSteps,
  getRegistrationSubtitle,
} from './module-onboarding';

describe('module-onboarding — Registro y Onboarding adaptativo por módulo', () => {
  it('asigna solo Carta QR al registrarse desde /menu (?module=qr&plan=carta_qr o free)', () => {
    expect(
      resolveInitialModulesFromParams({ moduleParam: 'qr', planParam: 'carta_qr' })
    ).toEqual({ marketing: false, qr: true, fideliza: false });

    expect(
      resolveInitialModulesFromParams({ moduleParam: 'qr', planParam: 'free' })
    ).toEqual({ marketing: false, qr: true, fideliza: false });
  });

  it('asigna solo Fideliza al registrarse desde /fideliza (?module=fideliza&plan=fideliza o free)', () => {
    expect(
      resolveInitialModulesFromParams({ moduleParam: 'fideliza', planParam: 'fideliza' })
    ).toEqual({ marketing: false, qr: false, fideliza: true });

    expect(
      resolveInitialModulesFromParams({ moduleParam: 'fideliza', planParam: 'free' })
    ).toEqual({ marketing: false, qr: false, fideliza: true });
  });

  it('asigna Combo Local para qr_fideliza y los 3 módulos para crecimiento/escala', () => {
    expect(
      resolveInitialModulesFromParams({ planParam: 'qr_fideliza' })
    ).toEqual({ marketing: false, qr: true, fideliza: true });

    expect(
      resolveInitialModulesFromParams({ moduleParam: 'qr', planParam: 'crecimiento' })
    ).toEqual({ marketing: true, qr: true, fideliza: true });

    expect(
      resolveInitialModulesFromParams({ moduleParam: 'marketing', planParam: 'escala' })
    ).toEqual({ marketing: true, qr: true, fideliza: true });
  });

  it('selecciona track corto sin redes sociales para Carta QR, Fideliza y Combo Local', () => {
    const qrTrack = getOnboardingTrack({ marketing: false, qr: true, fideliza: false });
    expect(qrTrack).toBe('qr');
    expect(getOnboardingSteps(qrTrack)).toEqual(['local_info', 'menu_theme']);
    expect(getOnboardingSteps(qrTrack)).not.toContain('platforms');
    expect(getOnboardingSteps(qrTrack)).not.toContain('tone');

    const fidTrack = getOnboardingTrack({ marketing: false, qr: false, fideliza: true });
    expect(fidTrack).toBe('fideliza');
    expect(getOnboardingSteps(fidTrack)).toEqual(['local_info', 'fideliza_setup']);
    expect(getOnboardingSteps(fidTrack)).not.toContain('platforms');

    const comboTrack = getOnboardingTrack({ marketing: false, qr: true, fideliza: true });
    expect(comboTrack).toBe('local_combo');
    expect(getOnboardingSteps(comboTrack)).toEqual(['local_info', 'menu_theme', 'fideliza_setup']);
  });

  it('mantiene el wizard completo para Marketing y genera subtítulos contextuales', () => {
    const mktTrack = getOnboardingTrack({ marketing: true, qr: false, fideliza: false });
    expect(mktTrack).toBe('marketing');
    expect(getOnboardingSteps(mktTrack)).toContain('platforms');
    expect(getOnboardingSteps(mktTrack)).toContain('tone');

    expect(getRegistrationSubtitle({ moduleParam: 'qr', planParam: 'carta_qr' })).toContain('Carta Digital QR');
    expect(getRegistrationSubtitle({ moduleParam: 'fideliza', planParam: 'fideliza' })).toContain('Club de Sellos');
  });
});
