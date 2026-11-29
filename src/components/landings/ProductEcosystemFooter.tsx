import Link from "next/link";
import SocialPilotLogo from "../SocialPilotLogo";
import type { ProductVertical } from "./ProductEcosystemBar";

interface ProductEcosystemFooterProps {
  currentVertical: ProductVertical;
  tagline: string;
  surface?: "light" | "dark";
}

export default function ProductEcosystemFooter({
  currentVertical,
  tagline,
  surface = "light",
}: ProductEcosystemFooterProps) {
  const isDark = surface === "dark";

  const footerClass = isDark
    ? "border-t border-[#F4ECE2]/10 bg-[#100D0B] text-[#A99B8C]"
    : "border-t border-[#DFDAD0] bg-[#ECE8E0] text-[#635E57]";

  const headingClass = isDark
    ? "font-mono text-xs font-bold uppercase tracking-wider text-[#F4ECE2]"
    : "font-mono text-xs font-bold uppercase tracking-wider text-[#181715]";

  const linkClass = isDark
    ? "text-[#A99B8C] hover:text-[#F4ECE2] transition-colors"
    : "text-[#635E57] hover:text-[#181715] transition-colors";

  const activeLinkClass = isDark
    ? "font-bold text-[#F4ECE2]"
    : "font-bold text-[#181715]";

  return (
    <footer className={footerClass}>
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Col 1: Brand & Mission */}
          <div className="md:col-span-5 space-y-4">
            <Link href="/" className="inline-block">
              <SocialPilotLogo
                height={34}
                width={155}
                variant={isDark ? "dark" : "light"}
              />
            </Link>
            <p
              className={`max-w-sm text-sm leading-relaxed ${
                isDark ? "text-[#A99B8C]" : "text-[#635E57]"
              }`}
            >
              {tagline}
            </p>
            <div
              className={`inline-flex items-center gap-2 rounded-md border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${
                isDark
                  ? "border-[#F4ECE2]/15 bg-[#1E1814] text-[#F4ECE2]"
                  : "border-[#DFDAD0] bg-white text-[#181715]"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-[#1EA866]" />
              <span>Una sola cuenta · Catálogo central compartido</span>
            </div>
          </div>

          {/* Col 2: Ecosistema */}
          <div className="md:col-span-3 space-y-3">
            <h4 className={headingClass}>Productos Independientes</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link
                  href="/marketing"
                  className={`inline-flex items-center gap-2 transition-colors ${
                    currentVertical === "marketing" ? activeLinkClass : linkClass
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#D64520]" />
                  <span>SocialPilot Marketing</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/menu"
                  className={`inline-flex items-center gap-2 transition-colors ${
                    currentVertical === "menu" ? activeLinkClass : linkClass
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#D96B27]" />
                  <span>SocialPilot Carta QR</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/fideliza"
                  className={`inline-flex items-center gap-2 transition-colors ${
                    currentVertical === "fideliza" ? activeLinkClass : linkClass
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1EA866]" />
                  <span>SocialPilot Fideliza</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/"
                  className={`inline-flex items-center gap-2 transition-colors ${
                    currentVertical === "home" ? activeLinkClass : linkClass
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#E04F26]" />
                  <span>Ver plataforma completa →</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Accesos Directos */}
          <div className="md:col-span-2 space-y-3">
            <h4 className={headingClass}>Plataforma</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/login" className={linkClass}>
                  Iniciar sesión
                </Link>
              </li>
              <li>
                <Link href="/registro" className={linkClass}>
                  Crear cuenta gratis
                </Link>
              </li>
              <li>
                <Link
                  href="/menu/AGdJLwdz0QNhBPcRp1FdWWMooAb2___default"
                  className={linkClass}
                >
                  Carta QR en vivo
                </Link>
              </li>
              <li>
                <Link href="/fideliza/caja" className={linkClass}>
                  Terminal de Caja
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Legal & Soporte */}
          <div className="md:col-span-2 space-y-3">
            <h4 className={headingClass}>Respaldo y Legal</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/lezcom" className={linkClass}>
                  Lezcom SpA (Empresa)
                </Link>
              </li>
              <li>
                <a
                  href="https://wa.me/56934428848?text=Hola!%20Quiero%20consultar%20sobre%20los%20productos%20de%20SocialPilot."
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                >
                  Soporte WhatsApp ↗
                </a>
              </li>
              <li>
                <Link href="/es/privacidad" className={linkClass}>
                  Privacidad
                </Link>
              </li>
              <li>
                <Link href="/es/terminos" className={linkClass}>
                  Términos de uso
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div
          className={`mt-10 flex flex-col items-center justify-between gap-4 border-t pt-6 text-xs sm:flex-row ${
            isDark
              ? "border-[#F4ECE2]/10 text-[#8F8173]"
              : "border-[#DFDAD0] text-[#635E57]"
          }`}
        >
          <p>
            © {new Date().getFullYear()} Lezcom SpA · SocialPilot by Santisoft. Todos los
            derechos reservados.
          </p>
          <p className="font-mono text-[11px]">
            SocialPilot es un producto SaaS desarrollado y operado por Lezcom SpA.
          </p>
        </div>
      </div>
    </footer>
  );
}
