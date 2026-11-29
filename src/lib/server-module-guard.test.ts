import { describe, it, expect } from 'vitest';
import {
  evaluateUserModuleAccess,
  moduleAccessDeniedResponse,
} from './server-module-guard';

describe('server-module-guard — Autorización backend por módulo', () => {
  it('bloquea Marketing a un cliente que contrató solo Carta QR', () => {
    const res = evaluateUserModuleAccess(
      {
        email: 'dueño@pizzeria.cl',
        plan: 'carta_qr',
        contractedModules: { marketing: false, qr: true, fideliza: false },
      },
      'marketing'
    );
    expect(res.allowed).toBe(false);
    expect(res.isAdmin).toBe(false);
    expect(res.requiredModule).toBe('marketing');
  });

  it('permite Carta QR al mismo cliente y bloquea Fideliza', () => {
    const user = {
      email: 'dueño@pizzeria.cl',
      plan: 'carta_qr',
      contractedModules: { marketing: false, qr: true, fideliza: false },
    };
    expect(evaluateUserModuleAccess(user, 'qr').allowed).toBe(true);
    expect(evaluateUserModuleAccess(user, 'fideliza').allowed).toBe(false);
  });

  it('prioriza contractedModules a nivel de perfil de negocio específico', () => {
    const user = {
      email: 'holding@gastro.cl',
      contractedModules: { marketing: true, qr: false, fideliza: false },
      profiles: [
        {
          id: 'sucursal_1',
          contractedModules: { marketing: true, qr: false, fideliza: false },
        },
        {
          id: 'sucursal_2',
          contractedModules: { marketing: false, qr: true, fideliza: true },
        },
      ],
    };

    expect(evaluateUserModuleAccess(user, 'marketing', 'sucursal_1').allowed).toBe(true);
    expect(evaluateUserModuleAccess(user, 'marketing', 'sucursal_2').allowed).toBe(false);
    expect(evaluateUserModuleAccess(user, 'fideliza', 'sucursal_2').allowed).toBe(true);
  });

  it('preserva retrocompatibilidad para cuentas legacy sin contractedModules', () => {
    const legacyUser = {
      email: 'antiguo@pyme.cl',
      plan: 'esencial',
    };
    expect(evaluateUserModuleAccess(legacyUser, 'marketing').allowed).toBe(true);
    expect(evaluateUserModuleAccess(legacyUser, 'qr').allowed).toBe(false);
    expect(evaluateUserModuleAccess(legacyUser, 'fideliza').allowed).toBe(false);
  });

  it('permite siempre el acceso a Administradores Generales aunque el perfil tenga solo un módulo', () => {
    const res = evaluateUserModuleAccess(
      {
        email: 'cliente@restaurante.cl',
        contractedModules: { marketing: false, qr: true, fideliza: false },
      },
      'marketing',
      'default',
      'admin@santisoft.cl'
    );
    expect(res.allowed).toBe(true);
    expect(res.isAdmin).toBe(true);
  });

  it('genera una respuesta HTTP 403 estructurada con código MODULE_NOT_CONTRACTED', async () => {
    const response = moduleAccessDeniedResponse('marketing');
    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.code).toBe('MODULE_NOT_CONTRACTED');
    expect(body.requiredModule).toBe('marketing');
    expect(body.error).toContain('SocialPilot Marketing');
  });
});
