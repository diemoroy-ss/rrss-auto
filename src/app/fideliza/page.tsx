"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ProductEcosystemBar from "../../components/landings/ProductEcosystemBar";
import ProductEcosystemFooter from "../../components/landings/ProductEcosystemFooter";

interface LoyaltyCard {
  memberId: string;
  clubId: string;
  merchantCode?: string;
  businessName: string;
  rubro?: string;
  logoUrl?: string | null;
  programName: string;
  rewardTitle: string;
  targetGoal: number;
  currentStamps: number;
  stampsRemaining: number;
  progressPercent: number;
  totalVisits: number;
  rewardsEarned: number;
  rewardsRedeemed: number;
  pendingRewards: Array<{ code: string; rewardTitle: string; createdAt: string }>;
  pendingRewardsCount: number;
  hasRewardReady: boolean;
  stampIcon: string;
  cleanPhone: string;
  lastVisitAt?: string | null;
  cardUrl: string;
}

type ClubPresetKey = "cafeteria" | "barberia" | "restaurante";

const CLUB_PRESETS: Record<
  ClubPresetKey,
  {
    label: string;
    businessName: string;
    programName: string;
    stampWord: string;
    targetGoal: number;
    initialStamps: number;
    rewardTitle: string;
    rewardValue: string;
    ruleText: string;
  }
> = {
  cafeteria: {
    label: "Cafetería",
    businessName: "Tostaduría Central",
    programName: "Club del Café",
    stampWord: "OK",
    targetGoal: 6,
    initialStamps: 4,
    rewardTitle: "Cappuccino doble y croissant de mantequilla gratis",
    rewardValue: "Valor $6.490",
    ruleText: "1 sello por cada compra sobre $3.500",
  },
  barberia: {
    label: "Barbería",
    businessName: "Estudio Nomo Barber",
    programName: "Club Frecuente",
    stampWord: "LISTO",
    targetGoal: 5,
    initialStamps: 3,
    rewardTitle: "Corte clásico + perfilado de barba con 50% menos",
    rewardValue: "Ahorras $9.000",
    ruleText: "1 sello en cada sesión agendada",
  },
  restaurante: {
    label: "Restaurante",
    businessName: "Koi Nikkei y Ramen",
    programName: "Pasaporte Koi",
    stampWord: "VIP",
    targetGoal: 5,
    initialStamps: 4,
    rewardTitle: "Gyozas de entrada o postre de la casa gratis",
    rewardValue: "Desde Carta QR",
    ruleText: "1 sello por visita en salón o retiro",
  },
};

const FAQS_FIDELIZA = [
  {
    q: "¿Mis clientes tienen que bajar una app de App Store o Google Play?",
    a: "No. Nadie baja una app de 80 MB en medio de la fila. Tu cliente solo te dicta su número en caja (o escanea el QR del mesón) y su tarjeta de sellos se abre directo en el navegador del celular en segundos.",
  },
  {
    q: "¿Cómo evito que alguien se sume sellos solo o invente un premio?",
    a: "Ningún cliente puede agregarse puntos por su cuenta. Cada sello y cada canje se registra únicamente desde la Terminal de Caja (/fideliza/caja) con el PIN privado de tu local, dejando fecha y hora de cada movimiento.",
  },
  {
    q: "¿Puedo contratar solo Fideliza sin Marketing ni Carta QR?",
    a: "Sí. Funciona de manera completamente independiente. Si después decides sumar Carta QR o Marketing, los productos y premios que ya cargaste quedan disponibles sin volver a escribirlos.",
  },
  {
    q: "¿Cómo cobra su premio el cliente cuando llega a la meta?",
    a: "Al completar los sellos, su tarjeta muestra un código único de canje. Quien atiende en caja ingresa ese código o el teléfono del cliente, confirma con el PIN del local y el contador parte de cero para la siguiente ronda.",
  },
  {
    q: "¿Qué pasa si el cliente cambia de teléfono o borra el historial?",
    a: "Sus sellos siguen intactos. Todo queda respaldado en la nube asociado a su número de teléfono, no en un cartón arrugado ni en la memoria temporal del navegador.",
  },
];

function FidelizaLandingAndWalletContent() {
  const searchParams = useSearchParams();

  // Simulator State
  const [selectedClub, setSelectedClub] = useState<ClubPresetKey>("cafeteria");
  const [simStamps, setSimStamps] = useState<number>(CLUB_PRESETS.cafeteria.initialStamps);
  const [redeemedInSim, setRedeemedInSim] = useState<boolean>(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Real Customer Wallet State (Preserved 100%)
  const [showWalletModal, setShowWalletModal] = useState<boolean>(false);
  const [phone, setPhone] = useState("");
  const [activePhone, setActivePhone] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [cards, setCards] = useState<LoyaltyCard[]>([]);
  const [error, setError] = useState("");

  const activeClub = CLUB_PRESETS[selectedClub];
  const isGoalReached = simStamps >= activeClub.targetGoal;

  const handleSelectClub = (key: ClubPresetKey) => {
    setSelectedClub(key);
    setSimStamps(CLUB_PRESETS[key].initialStamps);
    setRedeemedInSim(false);
  };

  useEffect(() => {
    const queryPhone = searchParams.get("phone");
    const walletParam = searchParams.get("billetera");
    const storedPhone =
      typeof window !== "undefined" ? localStorage.getItem("sp_fideliza_phone") : null;

    if (queryPhone) {
      setShowWalletModal(true);
      setPhone(queryPhone);
      fetchCards(queryPhone);
    } else if (walletParam === "1") {
      setShowWalletModal(true);
      if (storedPhone) {
        setPhone(storedPhone);
        fetchCards(storedPhone);
      }
    }
  }, [searchParams]);

  const fetchCards = async (targetPhone: string) => {
    const cleanDigits = targetPhone.replace(/\D/g, "");
    if (!cleanDigits || cleanDigits.length < 8) {
      setError("Ingresa al menos 8 dígitos de tu número de teléfono.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `/api/public/fideliza/lookup?phone=${encodeURIComponent(targetPhone.trim())}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al consultar tus tarjetas");

      setCards(data.cards || []);
      setSearched(true);
      setActivePhone(data.phone || cleanDigits.slice(-9));

      if (typeof window !== "undefined") {
        localStorage.setItem("sp_fideliza_phone", targetPhone.trim());
      }
    } catch (err: any) {
      setError(err.message || "Error al conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  const handleWalletSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return;
    setShowWalletModal(true);
    fetchCards(phone.trim());
  };

  return (
    <div
      className="theme-hum min-h-screen bg-[var(--paper)] text-[var(--ink)] selection:bg-[var(--accent)] selection:text-[var(--ink)] overflow-x-clip"
      style={{ fontFamily: "var(--font-outfit), sans-serif" }}
    >
      {/* 1. Barra del ecosistema */}
      <ProductEcosystemBar
        vertical="fideliza"
        productBadge="Fideliza"
        surface="light"
        barStyle="hum"
        accentColorClass="text-[#151E28]"
        accentBgClass="bg-[#F2DC4E]"
        accentBorderClass="border-[#151E28]"
        ctaLabel="Crear mi Club"
        ctaHref="/registro?module=fideliza&plan=fideliza"
        secondaryAction={{
          label: "Ver mis sellos",
          onClick: () => setShowWalletModal(true),
        }}
        navItems={[
          { label: "Tarjeta", href: "#simulador" },
          { label: "Billetera", href: "#billetera-clientes" },
          { label: "En caja", href: "#control-caja" },
          { label: "Planes", href: "#planes" },
          { label: "Preguntas", href: "#faq" },
        ]}
      />

      <main>
        {/* 2. HERO: Tarjeta física perforada directamente sobre cartulina (sin doble caja) */}
        <section id="simulador" className="border-b-2 border-[#151E28]/12 pt-12 pb-20 lg:pt-16 lg:pb-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
              {/* Columna izquierda */}
              <div className="lg:col-span-6 space-y-6">
                <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[var(--ink)] leading-[1.07]">
                  Haz que quien entra una vez{" "}
                  <span className="bg-[var(--accent)] px-1.5 py-0.5 rounded decoration-clone box-decoration-clone">
                    vuelva todas las semanas.
                  </span>
                </h1>

                <p className="max-w-xl text-base sm:text-lg leading-relaxed text-[var(--muted)]">
                  El cartón de sellos se pierde en el bolsillo y nadie baja una app en la fila. Con Fideliza tu cliente dicta su teléfono, suma su sello en 5 segundos y cobra su premio con PIN en caja.
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
                  <Link
                    href="/registro?module=fideliza&plan=fideliza"
                    className="hum-press inline-flex items-center justify-center rounded-xl bg-[var(--accent)] hover:bg-[#F7E56C] px-6 py-3.5 text-sm font-bold text-[var(--ink)]"
                  >
                    Activar Fideliza ($19.990/mes)
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowWalletModal(true)}
                    className="hum-press inline-flex items-center justify-center rounded-xl bg-white hover:bg-[var(--well)] px-5 py-3.5 text-sm font-bold text-[var(--ink)] cursor-pointer"
                  >
                    Consultar mis sellos
                  </button>
                </div>

                <p className="text-xs font-medium text-[var(--muted)]">
                  Sin contratos. Dejas tus reglas y premios listos en 5 minutos.
                </p>

                <div className="border-t-2 border-[#151E28]/12 pt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--muted)]">
                  <span>
                    <strong className="text-[var(--ink)]">Sin apps</strong> (abre en el navegador)
                  </span>
                  <span>
                    <strong className="text-[var(--ink)]">5 segundos</strong> en caja
                  </span>
                  <span>
                    <strong className="text-[var(--ink)]">PIN privado</strong> en cada sello
                  </span>
                </div>
              </div>

              {/* Columna derecha: Ticket perforado protagonista, sin caja blanca envolvente */}
              <div className="lg:col-span-6 space-y-4">
                {/* Selector de rubro + acceso caja */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-1.5">
                    {(Object.keys(CLUB_PRESETS) as ClubPresetKey[]).map((k) => {
                      const active = selectedClub === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handleSelectClub(k)}
                          className={`rounded-lg border-2 px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--accent)]"
                              : "border-[#151E28]/20 bg-white text-[var(--ink)] hover:border-[var(--ink)]"
                          }`}
                        >
                          {CLUB_PRESETS[k].label}
                        </button>
                      );
                    })}
                  </div>
                  <Link
                    href="/fideliza/caja"
                    className="text-xs font-bold text-[#245AE5] hover:underline"
                  >
                    Ir a Terminal de Caja →
                  </Link>
                </div>

                {/* Tarjeta perforada protagonista */}
                <div className="relative rounded-2xl bg-[var(--ink)] text-[var(--paper)] border-2 border-[var(--ink)] shadow-[0_8px_0_#151E28] overflow-visible">
                  <div className="p-6 pb-7">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-[#1EA866]">
                          {activeClub.programName}
                        </div>
                        <div className="text-2xl font-extrabold text-white mt-0.5 tracking-tight">
                          {activeClub.businessName}
                        </div>
                        <div className="text-xs text-stone-300 mt-1">
                          {activeClub.ruleText}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[var(--paper)] text-[var(--ink)] border-2 border-[var(--accent)] px-3 py-1.5 text-right font-mono shrink-0">
                        <span className="text-lg font-black">{simStamps}</span>
                        <span className="text-xs font-bold text-[var(--muted)]">
                          /{activeClub.targetGoal}
                        </span>
                      </div>
                    </div>

                    {/* Espacios circulares de sellos */}
                    <div className="mt-6 grid grid-cols-6 gap-2.5">
                      {Array.from({ length: activeClub.targetGoal }).map((_, idx) => {
                        const earned = idx < simStamps;
                        return (
                          <div
                            key={idx}
                            className={`aspect-square rounded-full flex items-center justify-center text-xs font-black transition-transform duration-150 ${
                              earned
                                ? "bg-[#1EA866] text-white border-2 border-[var(--accent)]"
                                : "bg-white/8 text-white/40 border-2 border-dashed border-white/25"
                            }`}
                          >
                            {earned ? (
                              <span
                                className="font-mono text-[10px] font-black tracking-tight -rotate-12 border border-white/60 rounded px-1"
                                title="Sello timbrado"
                              >
                                {activeClub.stampWord}
                              </span>
                            ) : (
                              <span className="font-mono text-xs">{idx + 1}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Línea perforada con muescas laterales que calzan con el papel del fondo */}
                  <div className="relative flex items-center">
                    <span
                      aria-hidden="true"
                      className="absolute -left-3 h-5 w-5 rounded-full bg-[var(--paper)] border-r-2 border-[var(--ink)]"
                    />
                    <div className="w-full border-t-2 border-dashed border-white/25 mx-4" />
                    <span
                      aria-hidden="true"
                      className="absolute -right-3 h-5 w-5 rounded-full bg-[var(--paper)] border-l-2 border-[var(--ink)]"
                    />
                  </div>

                  {/* Cupón desprendible de recompensa */}
                  <div
                    className={`p-5 rounded-b-xl transition-colors ${
                      isGoalReached
                        ? "bg-[var(--accent)] text-[var(--ink)]"
                        : "bg-[#1B2633] text-[var(--paper)]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div
                          className={`font-mono text-[11px] font-bold ${
                            isGoalReached ? "text-[var(--ink)]" : "text-[var(--accent)]"
                          }`}
                        >
                          {isGoalReached
                            ? "Meta lista · Código de canje: VIP-8492"
                            : `Faltan ${activeClub.targetGoal - simStamps} ${
                                activeClub.targetGoal - simStamps === 1 ? "visita" : "visitas"
                              } para el premio`}
                        </div>
                        <div className="text-sm font-bold mt-0.5">
                          {activeClub.rewardTitle}
                        </div>
                      </div>
                      <span
                        className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-bold shrink-0 ${
                          isGoalReached
                            ? "bg-[var(--ink)] text-[var(--accent)]"
                            : "bg-white/10 text-stone-200"
                        }`}
                      >
                        {activeClub.rewardValue}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Control directo de prueba debajo del ticket */}
                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <p className="text-xs font-medium text-[var(--muted)]">
                    {redeemedInSim
                      ? "Premio entregado con PIN. La tarjeta partió un ciclo nuevo."
                      : isGoalReached
                      ? "Ahora valida el código VIP-8492 como lo haría tu cajero."
                      : "Pruébalo: marca una visita como si el cliente pagara hoy."}
                  </p>

                  <div className="shrink-0">
                    {!isGoalReached ? (
                      <button
                        type="button"
                        onClick={() => {
                          setRedeemedInSim(false);
                          setSimStamps((prev) => Math.min(activeClub.targetGoal, prev + 1));
                        }}
                        className="hum-press w-full sm:w-auto rounded-xl bg-[#1EA866] hover:bg-[#199258] px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
                      >
                        + Sumar 1 sello en caja
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setRedeemedInSim(true);
                          setSimStamps(0);
                        }}
                        className="hum-press w-full sm:w-auto rounded-xl bg-[var(--accent)] hover:bg-[#F7E56C] px-4 py-2.5 text-xs font-bold text-[var(--ink)] cursor-pointer"
                      >
                        Validar canje con PIN
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. BILLETERA PARA CLIENTES FINALES (Sobre papel kraft claro para no competir con la tarjeta oscura) */}
        <section id="billetera-clientes" className="border-b-2 border-[#151E28]/12 bg-[var(--well)] py-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-6 space-y-1.5">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--ink)] tracking-tight">
                  ¿Compraste en un local con Fideliza? Revisa tus sellos aquí.
                </h2>
                <p className="text-sm text-[var(--muted)]">
                  Escribe tu número y revisa al tiro cuántas visitas llevas o si ya tienes un premio listo para cobrar.
                </p>
              </div>

              <div className="lg:col-span-6">
                <form onSubmit={handleWalletSubmit} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Ej: +56 9 8765 4321"
                    className="flex-1 rounded-xl border-2 border-[var(--ink)] bg-white px-4 py-3 font-mono text-sm font-bold text-[var(--ink)] placeholder:text-stone-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="hum-press rounded-xl bg-[var(--accent)] hover:bg-[#F7E56C] px-5 py-3 text-xs font-extrabold text-[var(--ink)] shrink-0 cursor-pointer"
                  >
                    {loading ? "Buscando..." : "Ver mis tarjetas"}
                  </button>
                </form>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
                  <span>Sin contraseñas, directo con tu teléfono.</span>
                  <Link href="/fideliza/caja" className="font-bold text-[var(--ink)] hover:underline">
                    Acceso cajeros (/fideliza/caja)
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. CÓMO OPERA EN EL MOSTRADOR */}
        <section id="control-caja" className="border-b-2 border-[#151E28]/12 bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]">
                Pensado para la fila de la caja, no para llenar formularios.
              </h2>
              <p className="mt-3 text-base text-[var(--muted)] leading-relaxed">
                Un programa de lealtad solo sirve si tu equipo lo puede usar en hora punta sin frenar la atención y sin depender de cartones que terminan en la lavadora.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-3">
              {[
                {
                  num: "01",
                  accent: "#1EA866",
                  title: "Registro en 5 segundos",
                  desc: "Tu cliente dicta su teléfono mientras paga o escanea el QR del mostrador. Sin cuentas, sin claves y sin bajar nada.",
                },
                {
                  num: "02",
                  accent: "#E65540",
                  title: "Cada sello pide tu PIN",
                  desc: "Solo quien tiene el PIN de caja puede sumar visitas o validar premios en /fideliza/caja. Cero timbres inventados.",
                },
                {
                  num: "03",
                  accent: "#245AE5",
                  title: "Ves quién vuelve de verdad",
                  desc: "Tu panel guarda el historial real de visitas y canjes para saber qué clientes sostienen tu caja cada mes.",
                },
              ].map((item) => (
                <div key={item.num} className="border-t-2 border-[var(--ink)] pt-5">
                  <span
                    className="font-mono text-sm font-black"
                    style={{ color: item.accent }}
                  >
                    {item.num}
                  </span>
                  <h3 className="mt-2 text-lg font-extrabold text-[var(--ink)]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. REGLAS FLEXIBLES POR RUBRO */}
        <section id="casos" className="border-b-2 border-[#151E28]/12 bg-[var(--paper)] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-4">
                <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]">
                  Tú pones la meta y el premio que mejor mueve tu caja.
                </h2>
                <p className="text-sm sm:text-base text-[var(--muted)] leading-relaxed">
                  Cambias la cantidad de sellos o la recompensa cuando quieras desde tu panel. Si además usas el Catálogo Central de SocialPilot, eliges el premio directo de tus productos sin reescribir nada.
                </p>
                <div className="pt-2">
                  <Link
                    href="/registro?module=fideliza&plan=fideliza"
                    className="hum-press inline-flex items-center rounded-xl bg-[var(--ink)] px-5 py-3 text-xs font-bold text-[var(--accent)]"
                  >
                    Configurar mi club
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2">
                {[
                  {
                    rule: "6 cafés → 7° gratis",
                    accent: "#1EA866",
                    biz: "Cafeterías y panaderías",
                    text: "Asegura que quienes trabajan o viven cerca pasen por tu mesón de lunes a viernes.",
                  },
                  {
                    rule: "5 pedidos → postre de cortesía",
                    accent: "#E65540",
                    biz: "Restaurantes y pizzerías",
                    text: "Premia a quien te pide directo por WhatsApp o salón en vez de apps con 30% de comisión.",
                  },
                  {
                    rule: "5 sesiones → 50% menos",
                    accent: "#245AE5",
                    biz: "Barberías y estética",
                    text: "Mantén la agenda llena haciendo que el cliente vuelva todos los meses contigo.",
                  },
                  {
                    rule: "6 compras → bono en tienda",
                    accent: "#151E28",
                    biz: "Tiendas de barrio y pet shops",
                    text: "Recompensa la recompra mensual de alimento, insumos o productos de uso frecuente.",
                  },
                ].map((c) => (
                  <div key={c.biz} className="border-t-2 border-[var(--ink)] pt-4">
                    <span
                      className="font-mono text-xs font-black"
                      style={{ color: c.accent }}
                    >
                      {c.rule}
                    </span>
                    <h3 className="mt-1.5 text-base font-extrabold text-[var(--ink)]">
                      {c.biz}
                    </h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
                      {c.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 6. PLANES DIRECTOS (Sin banda artificial de FOMO) */}
        <section id="planes" className="border-b-2 border-[#151E28]/12 bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]">
                Un precio simple para partir hoy.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[var(--muted)]">
                Con dos clientes frecuentes que vuelvan una vez más al mes, el plan se paga solo. Sin contratos ni cobros por tarjeta emitida.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 items-stretch">
              {/* Plan Solo Fideliza */}
              <div className="rounded-2xl border-2 border-[var(--ink)] bg-[var(--paper)] p-7 flex flex-col justify-between shadow-[0_6px_0_#151E28]">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1EA866]">
                      Módulo independiente
                    </span>
                    <span className="rounded border border-[var(--ink)] bg-[var(--accent)] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[var(--ink)]">
                      Solo Fideliza
                    </span>
                  </div>
                  <h3 className="mt-2 text-2xl font-extrabold text-[var(--ink)]">
                    SocialPilot Fideliza
                  </h3>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="font-mono text-4xl font-extrabold text-[var(--ink)]">$19.990</span>
                    <span className="text-xs text-[var(--muted)] font-medium">CLP / mes (IVA incl.)</span>
                  </div>
                  <p className="mt-3 text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
                    Todo lo necesario para operar tu club de sellos sin contratar Marketing ni Carta QR.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-[var(--ink)] font-medium">
                    {[
                      "Clientes y tarjetas digitales ilimitadas",
                      "Metas, sellos y premios conectados a tu catálogo",
                      "Terminal de Caja (/fideliza/caja) protegida con PIN",
                      "Billetera web sin descargar aplicaciones",
                      "Código QR de mostrador listo para imprimir",
                    ].map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <span className="font-mono font-bold text-[#1EA866] shrink-0">✓</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  href="/registro?module=fideliza&plan=fideliza"
                  className="hum-press mt-8 block w-full rounded-xl bg-[var(--accent)] hover:bg-[#F7E56C] py-3.5 text-center text-xs font-extrabold text-[var(--ink)]"
                >
                  Contratar solo Fideliza ($19.990/mes)
                </Link>
              </div>

              {/* Plan Ecosistema Completo */}
              <div className="rounded-2xl border-2 border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)] p-7 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold text-[var(--accent)]">
                    Fideliza + Carta QR + Redes
                  </span>
                  <h3 className="mt-2 text-2xl font-extrabold text-white">
                    Marketing Crecimiento
                  </h3>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="font-mono text-sm text-stone-400 line-through">$99.990</span>
                    <span className="font-mono text-4xl font-extrabold text-[#1EA866]">$89.990</span>
                    <span className="text-xs text-stone-300">CLP / mes</span>
                  </div>
                  <p className="mt-3 text-xs sm:text-sm text-stone-300 leading-relaxed">
                    Atrae clientes nuevos con 30 publicaciones mensuales en 4 redes y llévate Carta QR y Fideliza incluidos en la misma suscripción.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-stone-200">
                    {[
                      "Todo lo incluido en SocialPilot Fideliza",
                      "SocialPilot Carta QR incluido para salón y delivery",
                      "30 publicaciones al mes en hasta 4 redes sociales",
                      "Un solo Catálogo Central compartido entre los 3 módulos",
                    ].map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <span className="font-mono font-bold text-[#1EA866] shrink-0">✓</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-8 space-y-3">
                  <Link
                    href="/registro?module=fideliza&plan=crecimiento"
                    className="block w-full rounded-xl bg-white hover:bg-stone-100 py-3.5 text-center text-xs font-extrabold text-[var(--ink)] transition-colors"
                  >
                    Activar ecosistema completo ($89.990)
                  </Link>
                  <Link
                    href="/registro?module=fideliza&plan=qr_fideliza"
                    className="block w-full text-center text-xs font-bold text-[var(--accent)] hover:underline py-1"
                  >
                    ¿Solo Carta QR + Fideliza? Combo Local $29.990/mes
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 7. FAQ EN 2 COLUMNAS (Distinto al bloque centrado genérico) */}
        <section id="faq" className="bg-[var(--paper)] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
              <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)]">
                  Dudas habituales antes de activar tu club.
                </h2>
                <p className="text-sm text-[var(--muted)] leading-relaxed">
                  Si prefieres probar cómo atiende un cajero antes de registrarte, puedes mirar directo la terminal o activar tu cuenta ahora.
                </p>
                <div className="pt-2 flex flex-col items-start gap-2.5">
                  <Link
                    href="/registro?module=fideliza&plan=fideliza"
                    className="hum-press inline-flex items-center rounded-xl bg-[var(--accent)] hover:bg-[#F7E56C] px-5 py-2.5 text-xs font-extrabold text-[var(--ink)]"
                  >
                    Crear mi club hoy
                  </Link>
                  <Link
                    href="/fideliza/caja"
                    className="text-xs font-bold text-[#245AE5] hover:underline"
                  >
                    Abrir Terminal de Caja →
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-8 border-t-2 border-[#151E28]/15">
                {FAQS_FIDELIZA.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.q} className="border-b-2 border-[#151E28]/15">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="flex w-full items-center justify-between gap-4 py-5 text-left text-sm sm:text-base font-bold text-[var(--ink)] hover:text-[#1EA866] transition-colors cursor-pointer"
                        aria-expanded={isOpen}
                      >
                        <span>{item.q}</span>
                        <span className="font-mono text-lg text-[#1EA866] shrink-0">
                          {isOpen ? "−" : "+"}
                        </span>
                      </button>
                      {isOpen && (
                        <div className="pb-5 pr-8 text-sm leading-relaxed text-[var(--muted)]">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* MODAL DE BILLETERA DIGITAL PARA CLIENTES FINALES (Preserved 100%) */}
      {showWalletModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#151E28]/80 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Billetera Digital de Clientes Fideliza"
        >
          <div className="relative w-full max-w-lg rounded-2xl border-2 border-[var(--accent)] bg-[var(--ink)] p-6 text-[var(--paper)] shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div>
                <span className="font-mono text-[11px] font-bold text-[var(--accent)]">
                  Billetera Fideliza
                </span>
                <h3 className="text-lg font-extrabold text-white">
                  Tus sellos y premios
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowWalletModal(false)}
                className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/20 transition-colors cursor-pointer"
              >
                Cerrar ✕
              </button>
            </div>

            <form onSubmit={handleWalletSubmit} className="mt-4 flex flex-col sm:flex-row gap-2">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Tu teléfono (ej: +56 9 8765 4321)"
                className="flex-1 rounded-xl border-2 border-white/20 bg-white px-3.5 py-2.5 font-mono text-sm font-bold text-[var(--ink)] placeholder:text-stone-400 focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="hum-press rounded-xl bg-[var(--accent)] hover:bg-[#F7E56C] px-4 py-2.5 text-xs font-extrabold text-[var(--ink)] cursor-pointer"
              >
                {loading ? "Buscando..." : "Buscar"}
              </button>
            </form>

            {error && (
              <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/15 p-2.5 text-xs font-semibold text-rose-200">
                {error}
              </div>
            )}

            {searched && (
              <div className="mt-4 space-y-3 max-h-[55vh] overflow-y-auto pr-1">
                {cards.length === 0 ? (
                  <div className="rounded-xl border border-white/15 bg-white/5 p-5 text-center space-y-1.5">
                    <p className="text-xs sm:text-sm font-bold text-white">
                      No encontramos tarjetas asociadas al número {activePhone}
                    </p>
                    <p className="text-xs text-stone-300">
                      Pide en tu local favorito que registren tu visita en caja o escanea el QR de su mostrador.
                    </p>
                  </div>
                ) : (
                  cards.map((card) => (
                    <div
                      key={card.memberId}
                      className="rounded-xl border border-white/15 bg-white/8 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-white">{card.businessName}</p>
                          <p className="text-xs text-[var(--accent)] font-medium">{card.programName}</p>
                        </div>
                        <span className="rounded-lg bg-[#1EA866] px-2.5 py-1 font-mono text-xs font-bold text-white">
                          {card.stampIcon} {card.currentStamps} / {card.targetGoal}
                        </span>
                      </div>

                      <div className="w-full h-2 bg-black/30 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1EA866] rounded-full"
                          style={{ width: `${card.progressPercent}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-xs text-stone-200 truncate">
                          Premio: {card.rewardTitle}
                        </span>
                        <Link
                          href={`/fideliza/${card.clubId}?phone=${card.cleanPhone}`}
                          className="rounded-lg bg-[var(--accent)] px-3 py-1 font-mono text-xs font-bold text-[var(--ink)] hover:bg-[#F7E56C] transition-colors shrink-0"
                        >
                          Ver tarjeta
                        </Link>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <ProductEcosystemFooter
        currentVertical="fideliza"
        surface="light"
        tagline="Tarjetas de sellos digitales en el navegador de tus clientes, con validación por PIN en caja y sin apps de por medio."
      />
    </div>
  );
}

export default function FidelizaPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F6F3EA] text-[#151E28] flex items-center justify-center text-sm font-bold">
          Cargando SocialPilot Fideliza...
        </div>
      }
    >
      <FidelizaLandingAndWalletContent />
    </Suspense>
  );
}
