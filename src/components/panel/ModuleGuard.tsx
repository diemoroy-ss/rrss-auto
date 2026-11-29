"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useProfile } from "../../contexts/ProfileContext";
import {
  SAAS_MODULES_CATALOG,
  getPrimaryModuleRoute,
  getActiveModulesList,
} from "../../lib/saas-modules";
import {
  PANEL_ROUTES,
  canAccessPanelPath,
  getRequiredModuleForPath,
  isAdminPanelPath,
} from "../../lib/panel-routes";

interface ModuleGuardProps {
  children: React.ReactNode;
  isAdminUser?: boolean;
}

/**
 * Protege todas las rutas del panel según los módulos contratados del negocio.
 * Si el usuario entra por URL directa a un módulo fuera de su plan, muestra un aviso claro
 * con exactamente 2 salidas: ir a Planes para activarlo o volver a su módulo principal.
 */
export default function ModuleGuard({
  children,
  isAdminUser = false,
}: ModuleGuardProps) {
  const pathname = usePathname() || PANEL_ROUTES.home;
  const { contractedModules, loading } = useProfile();

  if (loading) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-400 font-bold text-sm">
          <span className="w-5 h-5 border-2 border-slate-300 border-t-orange-500 rounded-full animate-spin" />
          Verificando permisos de tu plan...
        </div>
      </div>
    );
  }

  if (canAccessPanelPath(pathname, contractedModules, isAdminUser)) {
    return <>{children}</>;
  }

  const primaryRoute = getPrimaryModuleRoute(contractedModules);
  const activeModules = getActiveModulesList(contractedModules);
  const primaryLabel =
    activeModules.length > 0 ? activeModules[0].shortName : "Panel Principal";

  // Caso 1: Ruta de Consola Admin o Laboratorio Demo (sin permisos de administrador)
  if (isAdminPanelPath(pathname)) {
    return (
      <div className="max-w-xl mx-auto my-12 bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 shadow-sm text-center">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 text-3xl flex items-center justify-center mx-auto mb-5">
          🔒
        </div>
        <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-slate-100 text-slate-600 mb-3">
          Acceso Restringido
        </span>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">
          Esta sección es solo para administradores
        </h1>
        <p className="text-sm text-slate-600 mt-3 leading-relaxed">
          Tu cuenta no tiene permisos de administración para ingresar a esta ruta.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href={primaryRoute}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs uppercase tracking-wider transition-all"
          >
            Volver a {primaryLabel} →
          </Link>
        </div>
      </div>
    );
  }

  // Caso 2: Ruta de un módulo comercial no incluido en el plan actual
  const requiredModule = getRequiredModuleForPath(pathname);
  const moduleMeta = requiredModule ? SAAS_MODULES_CATALOG[requiredModule] : null;
  const moduleIcon =
    requiredModule === "qr" ? "🍽️" : requiredModule === "fideliza" ? "🎁" : "📣";

  return (
    <div className="max-w-2xl mx-auto my-8 sm:my-12 bg-white rounded-3xl border border-slate-200 p-7 sm:p-10 shadow-sm">
      <div className="flex flex-col items-center text-center">
        <div className="w-16 h-16 rounded-2xl bg-orange-50 border border-orange-200 text-3xl flex items-center justify-center mb-5">
          {moduleIcon}
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200 mb-3">
          Módulo fuera de tu plan actual
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          {moduleMeta
            ? `${moduleMeta.name} no está dentro de tu plan`
            : "Esta sección no está dentro de tu plan"}
        </h1>
        <p className="text-sm text-slate-600 mt-3 max-w-lg leading-relaxed">
          El sitio al que intentaste ingresar pertenece a un módulo que hoy no tienes
          activado en tu cuenta. Puedes sumarlo desde la sección de planes o volver
          directo a tu espacio de trabajo activo.
        </p>
      </div>

      {moduleMeta && (
        <div className="mt-6 rounded-2xl bg-slate-50 border border-slate-200/80 p-5">
          <p className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2.5">
            Qué desbloqueas al activar {moduleMeta.shortName}
          </p>
          <ul className="space-y-2 text-xs text-slate-700 font-medium">
            {moduleMeta.features.slice(0, 3).map((feat) => (
              <li key={feat} className="flex items-start gap-2">
                <span className="text-orange-500 font-black mt-0.5">✓</span>
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 2 salidas claras: Planes o Módulo Principal */}
      <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
        <Link
          href={
            requiredModule
              ? `${PANEL_ROUTES.planes}?modulo=${requiredModule}`
              : PANEL_ROUTES.planes
          }
          className="w-full sm:w-auto text-center px-6 py-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-black text-xs uppercase tracking-wider shadow-sm transition-all"
        >
          Ver Planes y Activar {moduleMeta?.shortName || "Módulo"} →
        </Link>
        <Link
          href={primaryRoute}
          className="w-full sm:w-auto text-center px-6 py-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-black text-xs uppercase tracking-wider transition-all"
        >
          Volver a {primaryLabel}
        </Link>
      </div>
    </div>
  );
}
