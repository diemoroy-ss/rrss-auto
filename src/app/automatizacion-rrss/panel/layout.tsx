"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { auth, db } from "../../../lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import InternalTour from "../../../components/InternalTour";
import { doc, getDoc } from "firebase/firestore";
import ProfileMenu from "../../../components/gastronomico/ProfileMenu";
import NetworkSwitcher from "../../../components/NetworkSwitcher";
import { ProfileProvider, useProfile } from "../../../contexts/ProfileContext";
import LogoMark from "../../../components/LogoMark";
import TENVIKALogo from "../../../components/TENVIKALogo";
import { checkUserTrialStatus } from "../../../lib/quota";
import { getUncontractedModulesList, isTenvikaAdmin } from "../../../lib/saas-modules";
import ManagedAccountBanner from "../../../components/panel/ManagedAccountBanner";
import {
  PANEL_ROUTES,
  isAdminPanelPath,
  isPanelLinkActive,
} from "../../../lib/panel-routes";
import ModuleGuard from "../../../components/panel/ModuleGuard";

export default function RrssPanelLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [userDoc, setUserDoc] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (!u) {
        router.replace("/login");
        return;
      }
      if (u) {
        try {
          const d = await getDoc(doc(db, "users", u.uid));
          if (d.exists()) {
            const data = d.data();
            setUserDoc(data);
            if (data?.role === "vendedor") {
              router.replace("/vendedores");
              return;
            }
          }
        } catch (error) {
          console.error("Error fetching user", error);
        } finally {
          setLoading(false);
        }
      }
    });
    return () => unsub();
  }, [router]);

  if (loading) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center font-bold text-slate-400">Cargando Panel...</div>;
  }

  if (userDoc?.isDisabled) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="text-6xl mb-6">🔒</div>
        <h1 className="text-3xl font-black text-slate-900 mb-4">Cuenta Suspendida</h1>
        <p className="text-slate-500 max-w-md font-medium mb-8">
          Tu acceso ha sido revocado por un administrador. Si crees que esto es un error, por favor contacta a soporte.
        </p>
        <ProfileMenu user={user} userDoc={userDoc} />
      </div>
    );
  }

  const userEmail = (user?.email || "").toLowerCase();
  const isAdminUser = isTenvikaAdmin(userEmail, userDoc?.role);

  return (
    <ProfileProvider>
      <ManagedAccountBanner />
      <PanelLayoutContent user={user} userDoc={userDoc} isAdminUser={isAdminUser}>
        {children}
      </PanelLayoutContent>
    </ProfileProvider>
  );
}

function PanelLayoutContent({
  children,
  user,
  userDoc,
  isAdminUser,
}: {
  children: React.ReactNode;
  user: any;
  userDoc: any;
  isAdminUser: boolean;
}) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { activeProfile, contractedModules, loadProfiles } = useProfile();

  // Close mobile nav when route changes
  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  // Verificación silenciosa de vigencia de tokens de Meta y TikTok al entrar al panel
  useEffect(() => {
    if (!user || !activeProfile?.id || !contractedModules.marketing) return;
    const hasMetaOrTt = Boolean(
      activeProfile.facebookToken_enc ||
        activeProfile.instagramToken_enc ||
        activeProfile.tiktokToken_enc
    );
    if (!hasMetaOrTt) return;

    const sessionKey = `sp_token_verified_${activeProfile.id}`;
    if (typeof window !== "undefined" && sessionStorage.getItem(sessionKey)) {
      return;
    }

    user.getIdToken().then((idToken: string) => {
      fetch("/api/social-auth/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ profileId: activeProfile.id }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (typeof window !== "undefined") {
            sessionStorage.setItem(sessionKey, "1");
          }
          if (data?.hasExpiredTokens || data?.results?.tiktok?.autoRefreshed) {
            loadProfiles();
          }
        })
        .catch(() => {});
    });
  }, [user?.uid, activeProfile?.id, contractedModules.marketing]);

  const expiredSocialNetworks: string[] = [];
  if (contractedModules.marketing && activeProfile) {
    const isMetaConnected = Boolean(activeProfile.facebookToken_enc || activeProfile.instagramToken_enc);
    const isMetaExpired =
      isMetaConnected &&
      Boolean(
        activeProfile.metaTokenExpired ||
          (typeof activeProfile.metaTokenExpiresAt === "number" &&
            activeProfile.metaTokenExpiresAt <= Date.now())
      );
    if (isMetaExpired) expiredSocialNetworks.push("Meta (Facebook / Instagram)");

    const isTtConnected = Boolean(activeProfile.tiktokToken_enc);
    const hasTtRefreshToken = Boolean(activeProfile.tiktokRefreshToken_enc);
    const isTtExpired =
      isTtConnected &&
      Boolean(
        activeProfile.tiktokTokenExpired ||
          (hasTtRefreshToken
            ? typeof activeProfile.tiktokRefreshExpiresAt === "number" &&
              activeProfile.tiktokRefreshExpiresAt <= Date.now()
            : typeof activeProfile.tiktokTokenExpiresAt === "number" &&
              activeProfile.tiktokTokenExpiresAt <= Date.now())
      );
    if (isTtExpired) expiredSocialNetworks.push("TikTok");
  }

  const adminLinks = [
    { href: PANEL_ROUTES.admin, label: "Clientes y Módulos", icon: "👥", exact: true },
    { href: `${PANEL_ROUTES.admin}/muestras`, label: "Muestras Prospectos", icon: "🎨", exact: false },
    { href: `${PANEL_ROUTES.admin}/vendedores`, label: "Equipo Vendedores", icon: "💼", exact: false },
    { href: `${PANEL_ROUTES.admin}/agenda`, label: "Agenda & Demos", icon: "📅", exact: false },
    { href: `${PANEL_ROUTES.admin}/pagos`, label: "Pagos", icon: "💰", exact: false },
    { href: `${PANEL_ROUTES.admin}/planes`, label: "Planes", icon: "💳", exact: false },
    { href: `${PANEL_ROUTES.admin}/whatsapp`, label: "WhatsApp", icon: "💬", exact: false },
    { href: `${PANEL_ROUTES.admin}/estrategias`, label: "Estrategias", icon: "🚀", exact: false },
    { href: `${PANEL_ROUTES.admin}/workflows`, label: "Workflows N8N", icon: "⚙️", exact: false },
    { href: `${PANEL_ROUTES.admin}/agentes`, label: "Agentes", icon: "🤖", exact: false },
    { href: `${PANEL_ROUTES.admin}/modelos-ia`, label: "Motores de Agentes", icon: "🧠", exact: false },
    { href: `${PANEL_ROUTES.admin}/monitoreo`, label: "Monitoreo Posts", icon: "📡", exact: false },
    { href: `${PANEL_ROUTES.admin}/logs`, label: "Logs de Sistema", icon: "📝", exact: false },
    { href: `${PANEL_ROUTES.admin}/analitica`, label: "Analítica", icon: "📈", exact: false },
    { href: `${PANEL_ROUTES.admin}/docs`, label: "Documentación", icon: "📚", exact: false },
  ];

  const activeCommercialModules: Array<{ href: string; label: string; icon: string; exact: boolean }> = [];
  if (contractedModules.qr) {
    activeCommercialModules.push({
      href: PANEL_ROUTES.menuQr,
      label: "Carta QR",
      icon: "🍽️",
      exact: false,
    });
  }
  if (contractedModules.fideliza) {
    activeCommercialModules.push({
      href: PANEL_ROUTES.fidelizacion,
      label: "Fideliza",
      icon: "🎁",
      exact: false,
    });
  }

  const navSections: Array<{
    title: string;
    items: Array<{ href: string; label: string; icon: string; exact: boolean }>;
  }> = [
    {
      title: "PANEL CENTRAL",
      items: [
        { href: PANEL_ROUTES.home, label: "Inicio", icon: "🏠", exact: true },
        { href: PANEL_ROUTES.configuracion, label: "Mi Negocio", icon: "🏢", exact: false },
        { href: PANEL_ROUTES.catalogo, label: "Productos y Promociones", icon: "🛍️", exact: false },
      ],
    },
    ...(contractedModules.marketing
      ? [
          {
            title: "MARKETING",
            items: [
              { href: PANEL_ROUTES.crear, label: "Crear Publicación", icon: "✍️", exact: false },
              { href: PANEL_ROUTES.pocVideo, label: "Generar Video / Reels", icon: "🎬", exact: false },
              { href: PANEL_ROUTES.estrategia, label: "Estrategia Mensual", icon: "🚀", exact: false },
              { href: PANEL_ROUTES.radar, label: "Radar de Nicho", icon: "📡", exact: false },
              { href: PANEL_ROUTES.ads, label: "Meta & Google Ads", icon: "🎯", exact: false },
              { href: PANEL_ROUTES.biblioteca, label: "Biblioteca Multimedia", icon: "🖼️", exact: false },
              { href: PANEL_ROUTES.publicados, label: "Posts Publicados", icon: "✅", exact: true },
              { href: PANEL_ROUTES.metricas, label: "Estadísticas", icon: "📊", exact: false },
              { href: PANEL_ROUTES.prompts, label: "Estilos Visuales", icon: "✨", exact: false },
            ],
          },
        ]
      : []),
    ...(activeCommercialModules.length > 0
      ? [
          {
            title: "MÓDULOS EN LOCAL",
            items: activeCommercialModules,
          },
        ]
      : []),
    {
      title: "SUSCRIPCIÓN Y CUENTA",
      items: [
        { href: PANEL_ROUTES.planes, label: "Mi Suscripción", icon: "💳", exact: false },
        { href: PANEL_ROUTES.miPerfil, label: "Configuración", icon: "⚙️", exact: false },
      ],
    },
  ];

  const uncontractedModules = getUncontractedModulesList(contractedModules);

  const isLinkActive = (link: { href: string; exact?: boolean }) =>
    isPanelLinkActive(pathname || PANEL_ROUTES.home, link.href, Boolean(link.exact));

  const allLinks = navSections.flatMap(s => s.items);

  const isAdminRoute = isAdminPanelPath(pathname || "");
  const activeLinks = isAdminRoute ? adminLinks : allLinks;
  const currentLink = activeLinks.find(l => isLinkActive(l));
  const trialStatus = checkUserTrialStatus(userDoc, user?.email);

  return (
    <div className="min-h-screen panel-grid-bg flex flex-col md:flex-row print:bg-white">

        {/* ========== SIDEBAR DESKTOP ========== */}
        {isAdminRoute ? (
          <aside className="w-60 bg-slate-950 text-white hidden md:flex flex-col border-r border-indigo-900/40 shadow-2xl print:hidden">
            <div className="px-5 py-5 border-b border-indigo-900/40 bg-indigo-950/40">
              <Link href={PANEL_ROUTES.admin}>
                <h2 className="text-base font-black tracking-tight text-white flex items-center gap-2.5">
                  <LogoMark size={32} />
                  <div className="flex flex-col">
                    <span className="text-indigo-300 font-extrabold text-sm leading-none">TENVIKA Admin</span>
                    <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider mt-1 flex items-center gap-1">
                      👑 Panel Admin
                    </span>
                  </div>
                </h2>
              </Link>
            </div>
            <nav className="flex-1 py-4 px-3 space-y-1.5 overflow-y-auto">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 px-3 mb-2">Gestión Global</p>
              {adminLinks.map(link => {
                const isActive = isLinkActive(link);
                return (
                  <Link key={link.href} href={link.href}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition-all font-bold text-xs ${isActive ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 font-extrabold' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
                  >
                    <span className={`text-base transition-transform ${isActive ? 'scale-110' : 'opacity-70'}`}>{link.icon}</span>
                    {link.label}
                  </Link>
                );
              })}
            </nav>
            <div className="px-3 py-4 border-t border-indigo-900/40 space-y-2 bg-slate-950">
              <Link href={PANEL_ROUTES.home} className="flex items-center justify-center gap-2 px-3 py-2.5 bg-indigo-950/60 hover:bg-indigo-900 text-indigo-300 hover:text-white text-[11px] font-bold rounded-xl transition-all border border-indigo-800/40 shadow-sm">
                <span>←</span> Volver a App Cliente
              </Link>
            </div>
          </aside>
        ) : (
          <aside className="w-64 bg-slate-900 text-white hidden md:flex flex-col border-r border-slate-800 shadow-xl shadow-slate-900/30 print:hidden">
            <div className="px-5 py-5 border-b border-slate-800 bg-slate-950/40">
              <Link href={PANEL_ROUTES.home} className="block hover:opacity-95 transition-opacity">
                <TENVIKALogo variant="dark" height={42} width={200} priority />
              </Link>
            </div>
            <nav className="flex-1 py-4 px-3 space-y-4 overflow-y-auto">
              {navSections.map(section => (
                <div key={section.title} className="space-y-1">
                  <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 px-3 mb-1.5">{section.title}</p>
                  {section.items.map(link => {
                    const isActive = isLinkActive(link);
                    return (
                      <Link key={link.href} href={link.href} prefetch={false}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all font-bold text-xs ${isActive ? 'active-nav-item' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
                      >
                        <span className={`text-base transition-transform ${isActive ? 'scale-110' : 'opacity-60'}`}>{link.icon}</span>
                        {link.label}
                      </Link>
                    );
                  })}
                </div>
              ))}
              {uncontractedModules.length > 0 && (
                <div className="pt-2 border-t border-slate-800/80 space-y-1">
                  <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 px-3 mb-1">
                    Soluciones Adicionales
                  </p>
                  {uncontractedModules.map((mod) => (
                    <Link
                      key={mod.id}
                      href={`${PANEL_ROUTES.planes}?modulo=${mod.id}`}
                      className="flex items-center justify-between px-3 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-all text-xs font-semibold"
                    >
                      <span className="truncate">{mod.shortName}</span>
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-400 border border-orange-500/30">
                        + Activar
                      </span>
                    </Link>
                  ))}
                </div>
              )}
              {isAdminUser && (
                <div className="pt-2 border-t border-slate-800 space-y-1.5">
                  <Link
                    href={PANEL_ROUTES.laboratorio}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl transition-all font-bold text-xs border ${
                      isPanelLinkActive(pathname || "", PANEL_ROUTES.laboratorio, true)
                        ? "bg-purple-900/60 text-white border-purple-500 shadow-md shadow-purple-950/40"
                        : "bg-purple-950/40 text-purple-300 hover:bg-purple-900/50 hover:text-white border-purple-800/40"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-base">🧪</span>
                      <div className="flex flex-col text-left">
                        <span className="leading-tight font-black">Laboratorio Demo</span>
                        <span className="text-[9px] text-purple-400 font-medium">Empresas de Prueba</span>
                      </div>
                    </div>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-black border border-purple-500/30">
                      ADMIN
                    </span>
                  </Link>

                  <Link href={PANEL_ROUTES.admin}
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl transition-all font-bold text-xs bg-indigo-950/50 text-indigo-400 hover:bg-indigo-900/50 hover:text-white border border-indigo-800/30"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-base">👑</span>
                      Ir a Consola Admin
                    </div>
                    <span className="text-xs">→</span>
                  </Link>
                </div>
              )}
            </nav>
            <div className="px-4 py-4 border-t border-slate-800 space-y-3">
              <Link href="/es/terminos" target="_blank"
                className="flex items-center gap-2 px-3 text-slate-500 hover:text-slate-300 text-[9px] font-bold uppercase tracking-widest transition-all"
              >
                ⚖️ Términos y Privacidad
              </Link>
              <Link href="/" className="flex items-center justify-center gap-2 px-3 py-2.5 bg-slate-800/40 hover:bg-slate-800 text-slate-500 hover:text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all border border-slate-700/30">
                <span>←</span> Salir
              </Link>
            </div>
          </aside>
        )}

        {/* ========== MAIN CONTENT ========== */}
        <main className="flex-1 overflow-y-auto w-full relative print:overflow-visible print:w-full print:border-none">

          {/* Banner de Estado de Prueba Gratuita (7 días) */}
          {trialStatus.isTrial && trialStatus.isExpired && (
            <div className="bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 text-white px-4 py-3 text-xs sm:text-sm font-bold flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg z-[80] relative border-b border-red-700">
              <div className="flex items-center gap-2.5 text-center sm:text-left">
                <span className="text-xl">🔒</span>
                <div>
                  <span className="font-black text-sm block sm:inline">Tu período de prueba de 7 días ha finalizado.</span>{" "}
                  <span className="text-rose-100 font-normal">Tu negocio y configuración siguen guardados intactos. Pasa a un plan pagado para mantener tus módulos activos.</span>
                </div>
              </div>
              <Link
                href={PANEL_ROUTES.planes}
                className="bg-white text-rose-700 hover:bg-rose-50 px-4 py-1.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all shrink-0 shadow-md hover:scale-105"
              >
                Activar Plan ➔
              </Link>
            </div>
          )}

          {trialStatus.isTrial && !trialStatus.isExpired && (
            <div
              className={`border-b px-4 py-2 text-xs font-medium flex flex-col sm:flex-row items-center justify-between gap-2 z-[70] relative ${
                trialStatus.daysRemaining <= 2
                  ? "bg-amber-950 border-amber-500/50 text-amber-100"
                  : "bg-slate-900 border-orange-500/30 text-slate-200"
              }`}
            >
              <div className="flex items-center gap-2 text-center sm:text-left">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    trialStatus.daysRemaining <= 2 ? "bg-amber-400 animate-pulse" : "bg-emerald-400"
                  }`}
                />
                <span>
                  <strong>Prueba TENVIKA:</strong> Te quedan{" "}
                  <strong>
                    {trialStatus.daysRemaining} {trialStatus.daysRemaining === 1 ? "día" : "días"}
                  </strong>
                  . Activa antes del cierre para congelar el precio de lanzamiento (-$10.000/mes) y conservar todo tu catálogo y piezas.
                </span>
              </div>
              <Link
                href={PANEL_ROUTES.planes}
                className="text-orange-400 font-bold hover:underline text-xs flex items-center gap-1 shrink-0"
              >
                Congelar Precio Lanzamiento ➔
              </Link>
            </div>
          )}

          {/* Desktop header (en flujo normal debajo de cualquier banner de prueba para que nunca se tapen) */}
          <div className="hidden md:flex items-center justify-end px-8 pt-5 pb-2 relative z-50 w-full print:hidden">
            <div className="flex items-center">
              <NetworkSwitcher />
              <div className="scale-110 ml-2 border-l pl-6 border-slate-200 flex items-center h-12">
                <ProfileMenu user={user} userDoc={userDoc} />
              </div>
            </div>
          </div>

          {/* ===== MOBILE HEADER — HAMBURGER ===== */}
          <div className="md:hidden relative z-[90] print:hidden">
            {/* Top bar */}
            <div className={`text-white border-b flex items-center justify-between px-4 py-3 shadow-lg ${isAdminRoute ? 'bg-slate-950 border-indigo-900/40' : 'bg-slate-900 border-slate-800'}`}>
              {/* Logo + current page — flex-1 with overflow hidden so it never pushes right side */}
              <Link
                href={isAdminRoute ? PANEL_ROUTES.admin : PANEL_ROUTES.home}
                className="flex items-center gap-2 flex-1 min-w-0 overflow-hidden mr-2"
              >
                <TENVIKALogo variant="dark" height={28} width={122} />
                {currentLink && (
                  <span className="text-[10px] text-slate-400 font-medium ml-2 truncate hidden sm:inline">{currentLink.icon} {currentLink.label}</span>
                )}
              </Link>

              {/* Right side: network switcher + profile + hamburger */}
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <NetworkSwitcher />
                <ProfileMenu user={user} userDoc={userDoc} />
                <button
                  onClick={() => setMobileNavOpen(o => !o)}
                  aria-label="Menú de navegación"
                  aria-expanded={mobileNavOpen}
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all flex-shrink-0 ${
                    mobileNavOpen
                      ? 'bg-indigo-600 border-indigo-500'
                      : 'bg-slate-800 border-slate-700'
                  }`}
                >
                  {mobileNavOpen ? (
                    <span className="text-white font-bold text-xl leading-none select-none">✕</span>
                  ) : (
                    <div className="flex flex-col gap-[5px] items-center">
                      <span className="block w-[16px] h-[2px] bg-white rounded-full" />
                      <span className="block w-[16px] h-[2px] bg-white rounded-full" />
                      <span className="block w-[16px] h-[2px] bg-white rounded-full" />
                    </div>
                  )}
                </button>
              </div>
            </div>

            {/* Dropdown navigation drawer */}
            {mobileNavOpen && (
              <div className={`shadow-2xl border-b ${isAdminRoute ? 'bg-slate-950 border-indigo-900/30' : 'bg-slate-900 border-slate-800'}`}>
                <div className="px-3 py-3 flex flex-col gap-3">
                  {isAdminRoute ? (
                    adminLinks.map(link => {
                      const isActive = isLinkActive(link);
                      return (
                        <Link
                          key={link.href}
                          href={link.href}
                          className={`flex items-center gap-3 px-4 py-2.5 rounded-xl font-bold text-sm transition-all ${
                            isActive
                              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                              : 'text-slate-400 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <span className="text-lg">{link.icon}</span>
                          <span className="flex-1">{link.label}</span>
                          {isActive && <span className="w-1.5 h-1.5 rounded-full bg-white/70 flex-shrink-0" />}
                        </Link>
                      );
                    })
                  ) : (
                    navSections.map(section => (
                      <div key={section.title} className="flex flex-col gap-1">
                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 px-3">{section.title}</p>
                        {section.items.map(link => {
                          const isActive = isLinkActive(link);
                          return (
                            <Link
                              key={link.href}
                              href={link.href}
                              className={`flex items-center gap-3 px-4 py-2 rounded-xl font-bold text-sm transition-all ${
                                isActive
                                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                                  : 'text-slate-400 hover:text-white hover:bg-white/5'
                              }`}
                            >
                              <span className="text-lg">{link.icon}</span>
                              <span className="flex-1">{link.label}</span>
                              {isActive && <span className="w-1.5 h-1.5 rounded-full bg-white/70 flex-shrink-0" />}
                            </Link>
                          );
                        })}
                      </div>
                    ))
                  )}

                  {!isAdminRoute && isAdminUser && (
                    <div className="flex flex-col gap-2 mt-1">
                      <Link
                        href={PANEL_ROUTES.laboratorio}
                        className="flex items-center justify-between px-4 py-3 rounded-xl font-bold text-sm bg-purple-950/80 text-purple-300 border border-purple-800/40"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-lg">🧪</span>
                          <span>Laboratorio Demo (Empresas de Prueba)</span>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold border border-purple-500/30">
                          ADMIN
                        </span>
                      </Link>
                      <Link
                        href={PANEL_ROUTES.admin}
                        className="flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm bg-indigo-950/80 text-indigo-300 border border-indigo-800/40"
                      >
                        <span className="text-lg">👑</span>
                        <span>Consola Admin</span>
                      </Link>
                    </div>
                  )}

                  {isAdminRoute && (
                    <Link
                      href={PANEL_ROUTES.home}
                      className="flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm text-slate-400 hover:text-white hover:bg-white/5 border-t border-slate-800 mt-1 pt-3"
                    >
                      <span>←</span>
                      <span>Volver a App Cliente</span>
                    </Link>
                  )}

                  <div className="border-t border-slate-800 mt-1 pt-2 pb-1">
                    <Link href="/" className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-slate-500 hover:text-white hover:bg-white/5 font-bold text-xs uppercase tracking-wider">
                      <span>←</span> Salir de la App
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Overlay to close when clicking outside the drawer */}
          {mobileNavOpen && (
            <div
              className="md:hidden fixed inset-0 z-[89] bg-black/30 backdrop-blur-sm"
              onClick={() => setMobileNavOpen(false)}
            />
          )}

          {/* Page content */}
          <div className={`p-4 sm:p-6 md:px-12 md:pb-12 pt-6 md:pt-4 mx-auto print:p-0 print:m-0 print:max-w-none ${isAdminRoute ? 'w-full max-w-none' : 'max-w-[1400px]'}`}>
            {!isAdminRoute && expiredSocialNetworks.length > 0 && (
              <div className="mb-6 rounded-2xl border-2 border-rose-300 bg-rose-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                <div className="flex items-start gap-3">
                  <span className="text-xl">⚠️</span>
                  <div>
                    <p className="text-xs sm:text-sm font-black text-rose-900">
                      Tu conexión con {expiredSocialNetworks.join(" y ")} ha expirado
                    </p>
                    <p className="text-xs text-rose-700 mt-0.5">
                      Vuelve a conectar tu cuenta para que las publicaciones automáticas sigan funcionando sin interrupciones.
                    </p>
                  </div>
                </div>
                <Link
                  href={`${PANEL_ROUTES.configuracion}?tab=conexiones`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors shrink-0"
                >
                  <span>🔄 Reconectar ahora</span>
                  <span>→</span>
                </Link>
              </div>
            )}
            <ModuleGuard isAdminUser={isAdminUser}>{children}</ModuleGuard>
          </div>
        </main>

      </div>
  );
}
