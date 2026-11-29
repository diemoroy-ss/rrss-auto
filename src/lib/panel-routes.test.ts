import { describe, it, expect } from 'vitest';
import {
  PANEL_ROUTES,
  getPanelSubpath,
  toCleanPanelPath,
  toLegacyPanelPath,
  isPanelPath,
  isAdminPanelPath,
  getRequiredModuleForPath,
  canAccessPanelPath,
  isPanelLinkActive,
} from './panel-routes';
import { MODULE_PACKAGES } from './saas-modules';

describe('panel-routes — Rutas limpias /panel/* y permisos por módulo', () => {
  describe('Normalización y conversión entre rutas limpias y legacy', () => {
    it('extrae subpaths equivalentes desde /panel/* y /automatizacion-rrss/panel/*', () => {
      expect(getPanelSubpath('/panel')).toBe('/');
      expect(getPanelSubpath('/panel/')).toBe('/');
      expect(getPanelSubpath('/automatizacion-rrss/panel')).toBe('/');
      expect(getPanelSubpath('/panel/menu-qr')).toBe('/menu-qr');
      expect(getPanelSubpath('/automatizacion-rrss/panel/menu-qr')).toBe('/menu-qr');
      expect(getPanelSubpath('/panel/admin/pagos?tab=all')).toBe('/admin/pagos');
    });

    it('convierte rutas legacy a limpias preservando query params', () => {
      expect(toCleanPanelPath('/automatizacion-rrss/panel')).toBe('/panel');
      expect(toCleanPanelPath('/automatizacion-rrss/panel/catalogo')).toBe('/panel/catalogo');
      expect(toCleanPanelPath('/automatizacion-rrss/panel/configuracion?tab=conexiones')).toBe(
        '/panel/configuracion?tab=conexiones'
      );
      expect(toCleanPanelPath('/panel/fidelizacion')).toBe('/panel/fidelizacion');
    });

    it('convierte rutas limpias a legacy para rewrites de middleware', () => {
      expect(toLegacyPanelPath('/panel')).toBe('/automatizacion-rrss/panel');
      expect(toLegacyPanelPath('/panel/menu-qr')).toBe('/automatizacion-rrss/panel/menu-qr');
      expect(toLegacyPanelPath('/panel/planes/exito')).toBe('/automatizacion-rrss/panel/planes/exito');
      expect(toLegacyPanelPath('/menu/abc')).toBe('/menu/abc');
    });

    it('detecta correctamente si una ruta pertenece al panel', () => {
      expect(isPanelPath('/panel')).toBe(true);
      expect(isPanelPath('/panel/crear')).toBe(true);
      expect(isPanelPath('/automatizacion-rrss/panel/fidelizacion')).toBe(true);
      expect(isPanelPath('/menu/123')).toBe(false);
      expect(isPanelPath('/fideliza/caja')).toBe(false);
    });
  });

  describe('Mapeo ruta -> módulo requerido', () => {
    it('identifica rutas exclusivas de Marketing en formato limpio y legacy', () => {
      expect(getRequiredModuleForPath('/panel/crear')).toBe('marketing');
      expect(getRequiredModuleForPath('/automatizacion-rrss/panel/estrategia')).toBe('marketing');
      expect(getRequiredModuleForPath('/panel/radar')).toBe('marketing');
      expect(getRequiredModuleForPath('/panel/ads')).toBe('marketing');
      expect(getRequiredModuleForPath('/panel/poc-video')).toBe('marketing');
      expect(getRequiredModuleForPath('/panel/metricas')).toBe('marketing');
      expect(getRequiredModuleForPath('/panel/prompts')).toBe('marketing');
    });

    it('identifica rutas exclusivas de Carta QR y Fideliza', () => {
      expect(getRequiredModuleForPath('/panel/menu-qr')).toBe('qr');
      expect(getRequiredModuleForPath('/automatizacion-rrss/panel/menu-qr')).toBe('qr');
      expect(getRequiredModuleForPath('/panel/fidelizacion')).toBe('fideliza');
      expect(getRequiredModuleForPath('/automatizacion-rrss/panel/fidelizacion/miembros')).toBe(
        'fideliza'
      );
    });

    it('devuelve null para rutas transversales del panel', () => {
      expect(getRequiredModuleForPath(PANEL_ROUTES.home)).toBeNull();
      expect(getRequiredModuleForPath(PANEL_ROUTES.configuracion)).toBeNull();
      expect(getRequiredModuleForPath(PANEL_ROUTES.catalogo)).toBeNull();
      expect(getRequiredModuleForPath(PANEL_ROUTES.planes)).toBeNull();
      expect(getRequiredModuleForPath(PANEL_ROUTES.miPerfil)).toBeNull();
    });

    it('identifica rutas de administración', () => {
      expect(isAdminPanelPath('/panel/admin')).toBe(true);
      expect(isAdminPanelPath('/automatizacion-rrss/panel/admin/pagos')).toBe(true);
      expect(isAdminPanelPath('/panel/laboratorio')).toBe(true);
      expect(isAdminPanelPath('/panel/catalogo')).toBe(false);
    });
  });

  describe('canAccessPanelPath — las 7 combinaciones comerciales + Admin', () => {
    const byId = Object.fromEntries(MODULE_PACKAGES.map((p) => [p.id, p.modules]));

    it('only_qr: permite Carta QR y transversales, bloquea Marketing y Fideliza', () => {
      const m = byId.only_qr;
      expect(canAccessPanelPath('/panel', m)).toBe(true);
      expect(canAccessPanelPath('/panel/catalogo', m)).toBe(true);
      expect(canAccessPanelPath('/panel/menu-qr', m)).toBe(true);
      expect(canAccessPanelPath('/panel/crear', m)).toBe(false);
      expect(canAccessPanelPath('/automatizacion-rrss/panel/estrategia', m)).toBe(false);
      expect(canAccessPanelPath('/panel/fidelizacion', m)).toBe(false);
      expect(canAccessPanelPath('/panel/admin', m)).toBe(false);
    });

    it('only_fideliza: permite Fideliza y transversales, bloquea Marketing y Carta QR', () => {
      const m = byId.only_fideliza;
      expect(canAccessPanelPath('/panel/fidelizacion', m)).toBe(true);
      expect(canAccessPanelPath('/panel/catalogo', m)).toBe(true);
      expect(canAccessPanelPath('/panel/menu-qr', m)).toBe(false);
      expect(canAccessPanelPath('/panel/crear', m)).toBe(false);
    });

    it('only_marketing: permite Marketing y transversales, bloquea Carta QR y Fideliza', () => {
      const m = byId.only_marketing;
      expect(canAccessPanelPath('/panel/crear', m)).toBe(true);
      expect(canAccessPanelPath('/panel/radar', m)).toBe(true);
      expect(canAccessPanelPath('/panel/menu-qr', m)).toBe(false);
      expect(canAccessPanelPath('/panel/fidelizacion', m)).toBe(false);
    });

    it('qr_fideliza: permite Carta QR y Fideliza, bloquea Marketing', () => {
      const m = byId.qr_fideliza;
      expect(canAccessPanelPath('/panel/menu-qr', m)).toBe(true);
      expect(canAccessPanelPath('/panel/fidelizacion', m)).toBe(true);
      expect(canAccessPanelPath('/panel/crear', m)).toBe(false);
    });

    it('full_ecosystem: permite los 3 módulos pero bloquea rutas admin a usuarios normales', () => {
      const m = byId.full_ecosystem;
      expect(canAccessPanelPath('/panel/crear', m)).toBe(true);
      expect(canAccessPanelPath('/panel/menu-qr', m)).toBe(true);
      expect(canAccessPanelPath('/panel/fidelizacion', m)).toBe(true);
      expect(canAccessPanelPath('/panel/admin', m, false)).toBe(false);
    });

    it('Admin General tiene acceso completo a cualquier ruta', () => {
      const m = byId.only_qr;
      expect(canAccessPanelPath('/panel/crear', m, true)).toBe(true);
      expect(canAccessPanelPath('/panel/fidelizacion', m, true)).toBe(true);
      expect(canAccessPanelPath('/panel/admin', m, true)).toBe(true);
      expect(canAccessPanelPath('/panel/laboratorio', m, true)).toBe(true);
    });
  });

  describe('isPanelLinkActive — coincidencia cruzada limpia/legacy', () => {
    it('marca activo un link limpio cuando el navegador está en ruta legacy y viceversa', () => {
      expect(isPanelLinkActive('/automatizacion-rrss/panel', '/panel', true)).toBe(true);
      expect(isPanelLinkActive('/panel', '/panel', true)).toBe(true);
      expect(isPanelLinkActive('/panel/catalogo', '/panel', true)).toBe(false);
      expect(isPanelLinkActive('/automatizacion-rrss/panel/menu-qr', '/panel/menu-qr', false)).toBe(true);
      expect(isPanelLinkActive('/panel/admin/pagos', '/panel/admin', true)).toBe(false);
      expect(isPanelLinkActive('/panel/admin/pagos', '/panel/admin/pagos', false)).toBe(true);
    });
  });
});
