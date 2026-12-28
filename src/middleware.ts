import { NextRequest, NextResponse } from "next/server";
import { toLegacyPanelPath } from "./lib/panel-routes";

/**
 * Rutas transversales del ecosistema que nunca deben prefijarse con /menu o /fideliza
 * cuando el usuario navega desde un subdominio hacia su cuenta, panel o landing hermana.
 */
const SHARED_APP_PREFIXES = [
  "/login",
  "/registro",
  "/onboarding",
  "/aprobar-plan",
  "/confirmar-plan",
  "/panel",
  "/automatizacion-rrss",
  "/marketing",
  "/menu",
  "/fideliza",
  "/demo-plan-mania",
  "/como-funciona",
  "/biblioteca",
  "/triptico",
  "/agendar",
  "/blog",
  "/privacidad",
  "/terminos",
  "/eliminaciondatos",
  "/en",
  "/lezcom",
  "/es",
];

function isSharedAppPath(pathname: string): boolean {
  return SHARED_APP_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isCleanPanelRequest(pathname: string): boolean {
  return pathname === "/panel" || pathname.startsWith("/panel/");
}

export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") || "").toLowerCase();
  const { pathname, search } = req.nextUrl;

  // 1. Ignore Next.js internals, API routes, and static assets
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/favicon") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // 2. Redirect legacy rrss.santisoft.cl -> tenvika.cl
  if (host.startsWith("rrss.santisoft.cl")) {
    return NextResponse.redirect(`https://tenvika.cl${pathname}${search}`, 301);
  }

  // 3. Subdomain routing: fideliza.tenvika.cl (y fideliza.socialpilot.cl) -> Landing TENVIKA Fideliza
  if (host.startsWith("fideliza.")) {
    if (pathname === "/") {
      const url = req.nextUrl.clone();
      url.pathname = "/fideliza";
      return NextResponse.rewrite(url);
    }
    if (pathname === "/panel") {
      const url = req.nextUrl.clone();
      url.pathname = "/automatizacion-rrss/panel/fidelizacion";
      return NextResponse.rewrite(url);
    }
    if (isCleanPanelRequest(pathname)) {
      const url = req.nextUrl.clone();
      url.pathname = toLegacyPanelPath(pathname);
      return NextResponse.rewrite(url);
    }
    if (!isSharedAppPath(pathname)) {
      const url = req.nextUrl.clone();
      url.pathname = `/fideliza${pathname}`;
      return NextResponse.rewrite(url);
    }
    return NextResponse.next();
  }

  // 4. Subdomain routing: menu.tenvika.cl (y menu.socialpilot.cl) -> Landing TENVIKA Carta QR + Rutas de restaurantes
  if (host.startsWith("menu.")) {
    if (pathname === "/") {
      const url = req.nextUrl.clone();
      url.pathname = "/menu";
      return NextResponse.rewrite(url);
    }
    if (pathname === "/panel") {
      const url = req.nextUrl.clone();
      url.pathname = "/automatizacion-rrss/panel/menu-qr";
      return NextResponse.rewrite(url);
    }
    if (isCleanPanelRequest(pathname)) {
      const url = req.nextUrl.clone();
      url.pathname = toLegacyPanelPath(pathname);
      return NextResponse.rewrite(url);
    }
    // Permite que menu.tenvika.cl/AGdJLwdz0QNhBPcRp1FdWWMooAb2___default resuelva a /menu/[id]
    if (!isSharedAppPath(pathname)) {
      const url = req.nextUrl.clone();
      url.pathname = `/menu${pathname}`;
      return NextResponse.rewrite(url);
    }
    return NextResponse.next();
  }

  // 5. Subdomain routing: marketing.tenvika.cl -> Landing TENVIKA Marketing
  if (host.startsWith("marketing.")) {
    if (pathname === "/") {
      const url = req.nextUrl.clone();
      url.pathname = "/marketing";
      return NextResponse.rewrite(url);
    }
    if (isCleanPanelRequest(pathname)) {
      const url = req.nextUrl.clone();
      url.pathname = toLegacyPanelPath(pathname);
      return NextResponse.rewrite(url);
    }
    return NextResponse.next();
  }

  // 6. Subdomain routing: app.tenvika.cl -> Panel Central del Cliente
  if (host.startsWith("app.")) {
    if (pathname === "/") {
      const url = req.nextUrl.clone();
      url.pathname = "/automatizacion-rrss/panel";
      return NextResponse.rewrite(url);
    }
    if (isCleanPanelRequest(pathname)) {
      const url = req.nextUrl.clone();
      url.pathname = toLegacyPanelPath(pathname);
      return NextResponse.rewrite(url);
    }
    return NextResponse.next();
  }

  // 7. Redirect www.tenvika.cl -> tenvika.cl y www.socialpilot.cl -> socialpilot.cl (301 Permanent Redirect)
  if (host === "www.tenvika.cl" || host.startsWith("www.tenvika.cl:")) {
    return NextResponse.redirect(`https://tenvika.cl${pathname}${search}`, 301);
  }
  if (host === "www.socialpilot.cl" || host.startsWith("www.socialpilot.cl:")) {
    return NextResponse.redirect(`https://socialpilot.cl${pathname}${search}`, 301);
  }

  // 8. Dominio principal (tenvika.cl / socialpilot.cl / localhost): rewrites limpios /panel y /panel/:path*
  if (isCleanPanelRequest(pathname)) {
    const url = req.nextUrl.clone();
    url.pathname = toLegacyPanelPath(pathname);
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
