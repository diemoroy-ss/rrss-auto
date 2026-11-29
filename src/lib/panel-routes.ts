import {
  ContractedModules,
  SaasModuleId,
  hasModuleAccess,
} from './saas-modules';

export const PANEL_BASE_PATH = '/panel';
export const LEGACY_PANEL_BASE_PATH = '/automatizacion-rrss/panel';

/**
 * Rutas limpias canónicas del Panel SocialPilot.
 * Todas las rutas bajo `/panel/*` se reescriben internamente en `src/middleware.ts`
 * hacia `/automatizacion-rrss/panel/*` manteniendo retrocompatibilidad total.
 */
export const PANEL_ROUTES = {
  home: PANEL_BASE_PATH,
  configuracion: `${PANEL_BASE_PATH}/configuracion`,
  catalogo: `${PANEL_BASE_PATH}/catalogo`,
  planes: `${PANEL_BASE_PATH}/planes`,
  planesExito: `${PANEL_BASE_PATH}/planes/exito`,
  planesError: `${PANEL_BASE_PATH}/planes/error`,
  miPerfil: `${PANEL_BASE_PATH}/mi-perfil`,
  // Marketing
  crear: `${PANEL_BASE_PATH}/crear`,
  pocVideo: `${PANEL_BASE_PATH}/poc-video`,
  estrategia: `${PANEL_BASE_PATH}/estrategia`,
  radar: `${PANEL_BASE_PATH}/radar`,
  ads: `${PANEL_BASE_PATH}/ads`,
  biblioteca: `${PANEL_BASE_PATH}/biblioteca`,
  publicados: `${PANEL_BASE_PATH}/publicados`,
  metricas: `${PANEL_BASE_PATH}/metricas`,
  prompts: `${PANEL_BASE_PATH}/prompts`,
  promptsVideo: `${PANEL_BASE_PATH}/prompts-video`,
  plantillasTexto: `${PANEL_BASE_PATH}/plantillas-texto`,
  imagenComercial: `${PANEL_BASE_PATH}/imagen-comercial`,
  blog: `${PANEL_BASE_PATH}/blog`,
  // Módulos en local
  menuQr: `${PANEL_BASE_PATH}/menu-qr`,
  fidelizacion: `${PANEL_BASE_PATH}/fidelizacion`,
  // Administración
  laboratorio: `${PANEL_BASE_PATH}/laboratorio`,
  admin: `${PANEL_BASE_PATH}/admin`,
} as const;

export const MODULE_ROUTE_PREFIXES: ReadonlyArray<{
  prefix: string;
  requiredModule: SaasModuleId;
}> = [
  // Rutas exclusivas de SocialPilot Marketing
  { prefix: '/crear', requiredModule: 'marketing' },
  { prefix: '/estrategia', requiredModule: 'marketing' },
  { prefix: '/radar', requiredModule: 'marketing' },
  { prefix: '/ads', requiredModule: 'marketing' },
  { prefix: '/poc-video', requiredModule: 'marketing' },
  { prefix: '/biblioteca', requiredModule: 'marketing' },
  { prefix: '/publicados', requiredModule: 'marketing' },
  { prefix: '/metricas', requiredModule: 'marketing' },
  { prefix: '/prompts', requiredModule: 'marketing' },
  { prefix: '/prompts-video', requiredModule: 'marketing' },
  { prefix: '/plantillas-texto', requiredModule: 'marketing' },
  { prefix: '/imagen-comercial', requiredModule: 'marketing' },
  { prefix: '/blog', requiredModule: 'marketing' },
  // Rutas exclusivas de SocialPilot Carta QR
  { prefix: '/menu-qr', requiredModule: 'qr' },
  // Rutas exclusivas de SocialPilot Fideliza
  { prefix: '/fidelizacion', requiredModule: 'fideliza' },
];

const ADMIN_ROUTE_PREFIXES = ['/admin', '/laboratorio'] as const;

function stripTrailingSlash(path: string): string {
  if (!path || path === '/') return '/';
  return path.replace(/\/+$/, '') || '/';
}

/**
 * Normaliza un pathname (`/panel/*` o `/automatizacion-rrss/panel/*`)
 * a su subruta interna relativa al panel (ej. `/menu-qr`, `/crear` o `/`).
 */
export function getPanelSubpath(pathname: string): string {
  const clean = stripTrailingSlash(pathname.split('?')[0] || '/');
  if (clean === LEGACY_PANEL_BASE_PATH) return '/';
  if (clean.startsWith(`${LEGACY_PANEL_BASE_PATH}/`)) {
    return clean.slice(LEGACY_PANEL_BASE_PATH.length) || '/';
  }
  if (clean === PANEL_BASE_PATH) return '/';
  if (clean.startsWith(`${PANEL_BASE_PATH}/`)) {
    return clean.slice(PANEL_BASE_PATH.length) || '/';
  }
  return clean;
}

/**
 * Convierte cualquier ruta legacy `/automatizacion-rrss/panel/*` a su forma limpia `/panel/*`.
 */
export function toCleanPanelPath(pathname: string): string {
  const [rawPath, query] = pathname.split('?');
  const clean = stripTrailingSlash(rawPath || '/');
  let mapped = clean;

  if (clean === LEGACY_PANEL_BASE_PATH) {
    mapped = PANEL_BASE_PATH;
  } else if (clean.startsWith(`${LEGACY_PANEL_BASE_PATH}/`)) {
    mapped = `${PANEL_BASE_PATH}${clean.slice(LEGACY_PANEL_BASE_PATH.length)}`;
  }

  return query ? `${mapped}?${query}` : mapped;
}

/**
 * Convierte una ruta limpia `/panel/*` a su ruta física interna `/automatizacion-rrss/panel/*`
 * usada por el middleware de Next.js.
 */
export function toLegacyPanelPath(pathname: string): string {
  const clean = stripTrailingSlash(pathname.split('?')[0] || '/');
  if (clean === PANEL_BASE_PATH) {
    return LEGACY_PANEL_BASE_PATH;
  }
  if (clean.startsWith(`${PANEL_BASE_PATH}/`)) {
    return `${LEGACY_PANEL_BASE_PATH}${clean.slice(PANEL_BASE_PATH.length)}`;
  }
  return clean;
}

/**
 * Verifica si un pathname corresponde al panel (ya sea bajo `/panel` o `/automatizacion-rrss/panel`).
 */
export function isPanelPath(pathname: string): boolean {
  const clean = stripTrailingSlash(pathname.split('?')[0] || '/');
  return (
    clean === PANEL_BASE_PATH ||
    clean.startsWith(`${PANEL_BASE_PATH}/`) ||
    clean === LEGACY_PANEL_BASE_PATH ||
    clean.startsWith(`${LEGACY_PANEL_BASE_PATH}/`)
  );
}

/**
 * Indica si la ruta corresponde a una sección exclusiva de Administración General.
 */
export function isAdminPanelPath(pathname: string): boolean {
  const subpath = getPanelSubpath(pathname);
  return ADMIN_ROUTE_PREFIXES.some(
    (prefix) => subpath === prefix || subpath.startsWith(`${prefix}/`)
  );
}

/**
 * Devuelve el módulo SaaS requerido para acceder a una ruta del panel,
 * o `null` si es una ruta transversal (Inicio, Mi Negocio, Catálogo, Planes, Perfil).
 */
export function getRequiredModuleForPath(pathname: string): SaasModuleId | null {
  if (!isPanelPath(pathname)) return null;
  const subpath = getPanelSubpath(pathname);
  const match = MODULE_ROUTE_PREFIXES.find(
    ({ prefix }) => subpath === prefix || subpath.startsWith(`${prefix}/`)
  );
  return match ? match.requiredModule : null;
}

/**
 * Evalúa si un usuario con determinados módulos contratados puede acceder a la ruta indicada.
 */
export function canAccessPanelPath(
  pathname: string,
  modules: ContractedModules,
  isAdmin: boolean = false
): boolean {
  if (isAdmin) return true;
  if (isAdminPanelPath(pathname)) return false;
  const required = getRequiredModuleForPath(pathname);
  if (!required) return true;
  return hasModuleAccess(modules, required);
}

/**
 * Determina si un enlace del menú lateral coincide con la ruta actual,
 * tolerando tanto URLs limpias (`/panel/*`) como legacy (`/automatizacion-rrss/panel/*`).
 */
export function isPanelLinkActive(
  currentPathname: string,
  linkHref: string,
  exact: boolean = false
): boolean {
  const currentSubpath = getPanelSubpath(currentPathname);
  const targetSubpath = getPanelSubpath(linkHref);
  if (exact) {
    return currentSubpath === targetSubpath;
  }
  if (targetSubpath === '/') {
    return currentSubpath === '/';
  }
  return (
    currentSubpath === targetSubpath ||
    currentSubpath.startsWith(`${targetSubpath}/`)
  );
}
