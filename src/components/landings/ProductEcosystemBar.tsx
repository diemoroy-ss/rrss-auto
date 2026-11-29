"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import SocialPilotLogo from "../SocialPilotLogo";

export type ProductVertical = "home" | "marketing" | "menu" | "fideliza";

interface NavItem {
  label: string;
  href: string;
}

interface ProductEcosystemBarProps {
  vertical: ProductVertical;
  productBadge: string;
  accentColorClass: string;
  accentBgClass: string;
  accentBorderClass: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryAction?: {
    label: string;
    href?: string;
    onClick?: () => void;
  };
  navItems: NavItem[];
  surface?: "light" | "dark";
  barStyle?: "default" | "hum";
}

interface ProductItem {
  id: ProductVertical;
  name: string;
  shortName: string;
  tagline: string;
  color: string;
  href: string;
}

const PRODUCTS: ProductItem[] = [
  {
    id: "marketing",
    name: "SocialPilot Marketing",
    shortName: "Marketing",
    tagline: "Contenido comercial y programación de redes",
    color: "#D64520",
    href: "/marketing",
  },
  {
    id: "menu",
    name: "SocialPilot Carta QR",
    shortName: "Carta QR",
    tagline: "Menú interactivo y cambios de precio al instante",
    color: "#D96B27",
    href: "/menu",
  },
  {
    id: "fideliza",
    name: "SocialPilot Fideliza",
    shortName: "Fideliza",
    tagline: "Club de sellos digitales y retención de clientes",
    color: "#1EA866",
    href: "/fideliza",
  },
];

const HOME_ITEM: ProductItem = {
  id: "home",
  name: "SocialPilot Ecosistema",
  shortName: "Ecosistema",
  tagline: "Plataforma central y catálogo único",
  color: "#E04F26",
  href: "/",
};

export default function ProductEcosystemBar({
  vertical,
  ctaLabel,
  ctaHref,
  secondaryAction,
  navItems,
  surface = "light",
  barStyle = "default",
}: ProductEcosystemBarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const isDark = surface === "dark";
  const isHum = !isDark && barStyle === "hum";

  const currentProduct =
    vertical === "home"
      ? HOME_ITEM
      : PRODUCTS.find((p) => p.id === vertical) || PRODUCTS[0];

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDropdownOpen(false);
        setMobileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const headerClass = isDark
    ? "sticky top-0 z-50 border-b border-[#F4ECE2]/12 bg-[#15110E]/92 backdrop-blur-md"
    : isHum
    ? "sticky top-0 z-50 border-b-2 border-[#151E28]/15 bg-[#F6F3EA]/95 backdrop-blur-md"
    : "sticky top-0 z-50 border-b border-[#181715]/10 bg-[#FAF8F4]/92 backdrop-blur-md";

  const switcherBtnClass = isDark
    ? "inline-flex items-center gap-1.5 rounded-lg border border-[#F4ECE2]/15 bg-[#221B17] hover:bg-[#2C231E] px-2.5 py-1 text-xs font-semibold text-[#F4ECE2] transition-colors cursor-pointer"
    : isHum
    ? "inline-flex items-center gap-1.5 rounded-lg border-2 border-[#151E28] bg-white hover:bg-[#ECE7D8] px-2.5 py-1 text-xs font-bold text-[#151E28] transition-colors cursor-pointer"
    : "inline-flex items-center gap-1.5 rounded-lg border border-[#181715]/15 bg-[#F6F4EF] hover:bg-[#ECE8E0] px-2.5 py-1 text-xs font-semibold text-[#181715] transition-colors cursor-pointer";

  const dropdownClass = isDark
    ? "absolute left-0 mt-2 w-72 rounded-2xl border border-[#F4ECE2]/15 bg-[#1E1814] text-[#F4ECE2] p-2 shadow-2xl z-50"
    : isHum
    ? "absolute left-0 mt-2 w-72 rounded-2xl border-2 border-[#151E28] bg-white text-[#151E28] p-2 shadow-[0_6px_0_#151E28] z-50"
    : "absolute left-0 mt-2 w-72 rounded-2xl border border-[#DFDAD0] bg-white text-[#181715] p-2 shadow-xl z-50";

  const navLinkClass = isDark
    ? "text-xs font-medium text-[#B8AA9B] hover:text-[#F4ECE2] transition-colors whitespace-nowrap"
    : isHum
    ? "text-xs font-semibold text-[#55606E] hover:text-[#151E28] transition-colors whitespace-nowrap"
    : "text-xs font-medium text-[#635E57] hover:text-[#181715] transition-colors whitespace-nowrap";

  const loginLinkClass = isDark
    ? "text-xs font-semibold text-[#B8AA9B] hover:text-[#F4ECE2] transition-colors px-1 whitespace-nowrap"
    : isHum
    ? "text-xs font-bold text-[#151E28] hover:text-[#245AE5] transition-colors px-1 whitespace-nowrap"
    : "text-xs font-semibold text-[#635E57] hover:text-[#181715] transition-colors px-1 whitespace-nowrap";

  const secondaryBtnClass = isDark
    ? "rounded-lg border border-[#F4ECE2]/20 bg-[#1E1814] hover:bg-[#2A221C] px-3 py-1.5 text-xs font-semibold text-[#F4ECE2] transition-colors cursor-pointer whitespace-nowrap"
    : isHum
    ? "rounded-lg border-2 border-[#151E28] bg-white hover:bg-[#ECE7D8] px-3 py-1.5 text-xs font-bold text-[#151E28] transition-colors cursor-pointer whitespace-nowrap"
    : "rounded-lg border border-[#DFDAD0] bg-white hover:bg-[#F6F4EF] px-3 py-1.5 text-xs font-semibold text-[#181715] transition-colors cursor-pointer whitespace-nowrap";

  const primaryBtnClass = isDark
    ? "rounded-lg bg-[#D96B27] hover:bg-[#E57A35] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap"
    : isHum
    ? "rounded-lg bg-[#F2DC4E] hover:bg-[#F7E56C] text-[#151E28] border-2 border-[#151E28] shadow-[0_2px_0_#151E28] active:translate-y-[1px] active:shadow-none px-3.5 py-1.5 text-xs font-bold transition-[transform,box-shadow,background-color] whitespace-nowrap"
    : "rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap";

  const primaryBtnStyle =
    isDark || isHum ? undefined : { backgroundColor: currentProduct.color };

  return (
    <header className={headerClass}>
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Brand + Interactive Dropdown Switcher */}
        <div className="flex items-center gap-3 relative shrink-0" ref={dropdownRef}>
          <Link
            href="/"
            className="flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E04F26] rounded-lg"
            title="SocialPilot - Inicio"
          >
            <SocialPilotLogo
              height={30}
              width={140}
              variant={isDark ? "dark" : "light"}
              priority
            />
          </Link>

          {/* Interactive Module Switcher Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setDropdownOpen((prev) => !prev)}
              className={switcherBtnClass}
              aria-expanded={dropdownOpen}
              aria-label="Cambiar de módulo en el ecosistema"
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: currentProduct.color }}
              />
              <span>{currentProduct.shortName}</span>
              <svg
                className={`h-3 w-3 opacity-60 transition-transform duration-150 ${
                  dropdownOpen ? "rotate-180" : ""
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </button>

            {/* Dropdown Menu */}
            {dropdownOpen && (
              <div className={dropdownClass}>
                <div
                  className={`px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider ${
                    isDark ? "text-[#A99B8C]" : "text-stone-500"
                  }`}
                >
                  Módulos del Ecosistema
                </div>
                {PRODUCTS.map((prod) => {
                  const isCurrent = prod.id === vertical;
                  return (
                    <Link
                      key={prod.id}
                      href={prod.href}
                      onClick={() => setDropdownOpen(false)}
                      className={`w-full flex items-start gap-2.5 rounded-xl p-2.5 text-left transition-colors ${
                        isDark
                          ? isCurrent
                            ? "bg-[#2A221C] font-semibold"
                            : "hover:bg-[#2A221C]"
                          : isCurrent
                          ? "bg-stone-100 font-semibold"
                          : "hover:bg-stone-50"
                      }`}
                    >
                      <span
                        className="mt-1 h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: prod.color }}
                      />
                      <div>
                        <div
                          className={`text-xs font-bold ${
                            isDark ? "text-[#F4ECE2]" : "text-[#181715]"
                          }`}
                        >
                          {prod.name}
                        </div>
                        <div
                          className={`text-[11px] font-normal leading-snug ${
                            isDark ? "text-[#A99B8C]" : "text-stone-500"
                          }`}
                        >
                          {prod.tagline}
                        </div>
                      </div>
                    </Link>
                  );
                })}

                <div
                  className={`mt-1 pt-1.5 border-t px-2 flex items-center justify-between text-[11px] ${
                    isDark ? "border-[#F4ECE2]/10" : "border-stone-200"
                  }`}
                >
                  <Link
                    href="/"
                    onClick={() => setDropdownOpen(false)}
                    className={`font-medium ${
                      isDark
                        ? "text-[#A99B8C] hover:text-[#F4ECE2]"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    Ver Plataforma Central ↗
                  </Link>
                  <Link
                    href="/login"
                    onClick={() => setDropdownOpen(false)}
                    className={`font-semibold ${
                      isDark
                        ? "text-[#E59866] hover:text-[#F4ECE2]"
                        : "text-stone-800 hover:text-stone-950"
                    }`}
                  >
                    Ingresar al panel →
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Center: Clean Nav Links (Desktop lg+) */}
        <nav
          className="hidden lg:flex items-center gap-4 xl:gap-6"
          aria-label="Navegación del producto"
        >
          {navItems.map((item) => (
            <a key={item.href} href={item.href} className={navLinkClass}>
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right: Actions (Desktop) */}
        <div className="hidden sm:flex items-center gap-2 xl:gap-2.5 shrink-0">
          <Link href="/login" className={`${loginLinkClass} hidden xl:inline-block`}>
            Iniciar sesión
          </Link>

          {secondaryAction &&
            (secondaryAction.onClick ? (
              <button
                type="button"
                onClick={secondaryAction.onClick}
                className={secondaryBtnClass}
              >
                {secondaryAction.label}
              </button>
            ) : (
              <Link
                href={secondaryAction.href || "#"}
                className={secondaryBtnClass}
              >
                {secondaryAction.label}
              </Link>
            ))}

          <Link
            href={ctaHref}
            className={primaryBtnClass}
            style={primaryBtnStyle}
          >
            {ctaLabel}
          </Link>
        </div>

        {/* Mobile/Tablet Menu Button */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              isDark
                ? "border-[#F4ECE2]/20 bg-[#1E1814] text-[#F4ECE2] hover:bg-[#2A221C]"
                : isHum
                ? "border-2 border-[#151E28] bg-white text-[#151E28] hover:bg-[#ECE7D8]"
                : "border-[#DFDAD0] bg-white text-[#181715] hover:bg-[#F6F4EF]"
            }`}
            aria-expanded={mobileOpen}
            aria-label="Abrir menú"
          >
            {mobileOpen ? (
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            ) : (
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div
          className={`border-t px-4 pt-3 pb-6 lg:hidden shadow-xl ${
            isDark
              ? "border-[#F4ECE2]/12 bg-[#15110E] text-[#F4ECE2]"
              : isHum
              ? "border-[#151E28]/15 bg-[#F6F3EA] text-[#151E28]"
              : "border-[#DFDAD0] bg-[#FAF8F4] text-[#181715]"
          }`}
        >
          {/* Module Switcher in Mobile Drawer */}
          <div
            className={`mb-4 pb-3 border-b ${
              isDark ? "border-[#F4ECE2]/10" : "border-stone-200"
            }`}
          >
            <div
              className={`text-[10px] font-mono font-bold uppercase tracking-wider mb-2 ${
                isDark ? "text-[#A99B8C]" : "text-stone-500"
              }`}
            >
              Módulos SocialPilot
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[HOME_ITEM, ...PRODUCTS].map((prod) => {
                const active = prod.id === vertical;
                return (
                  <Link
                    key={prod.id}
                    href={prod.href}
                    onClick={() => setMobileOpen(false)}
                    className={`rounded-lg px-2.5 py-2 text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
                      isDark
                        ? active
                          ? "border-[#E59866] bg-[#27201B] text-[#F4ECE2]"
                          : "border-[#F4ECE2]/15 bg-[#1E1814] text-[#B8AA9B]"
                        : isHum
                        ? active
                          ? "border-2 border-[#151E28] bg-[#F2DC4E] text-[#151E28]"
                          : "border-2 border-[#151E28]/25 bg-white text-[#151E28]"
                        : active
                        ? "border-[#181715] bg-[#181715] text-white"
                        : "border-[#DFDAD0] bg-white text-[#635E57]"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: prod.color }}
                    />
                    <span>{prod.shortName}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Nav Items */}
          <div className="space-y-1">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isDark
                    ? "text-[#F4ECE2] hover:bg-[#27201B]"
                    : "text-[#181715] hover:bg-black/5"
                }`}
              >
                {item.label}
              </a>
            ))}
          </div>

          {/* Action CTAs in Mobile */}
          <div
            className={`mt-4 pt-4 border-t flex flex-col gap-2 ${
              isDark ? "border-[#F4ECE2]/10" : "border-stone-200"
            }`}
          >
            {secondaryAction &&
              (secondaryAction.onClick ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    secondaryAction.onClick?.();
                  }}
                  className={`w-full rounded-lg py-2.5 text-center text-xs font-semibold ${secondaryBtnClass}`}
                >
                  {secondaryAction.label}
                </button>
              ) : (
                <Link
                  href={secondaryAction.href || "#"}
                  onClick={() => setMobileOpen(false)}
                  className={`w-full rounded-lg py-2.5 text-center text-xs font-semibold ${secondaryBtnClass}`}
                >
                  {secondaryAction.label}
                </Link>
              ))}
            <Link
              href={ctaHref}
              onClick={() => setMobileOpen(false)}
              className={`w-full rounded-lg py-2.5 text-center text-xs font-semibold ${primaryBtnClass}`}
              style={primaryBtnStyle}
            >
              {ctaLabel}
            </Link>
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className={`w-full py-2 text-center text-xs font-medium ${
                isDark ? "text-[#B8AA9B]" : "text-stone-600"
              }`}
            >
              Iniciar sesión →
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
