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
    stampIcon: string;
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
    programName: "Club Amantes del Café",
    stampIcon: "☕",
    stampWord: "OK",
    targetGoal: 6,
    initialStamps: 4,
    rewardTitle: "Cappuccino Doble + Croissant de Mantequilla de Regalo",
    rewardValue: "Valor premio: $6.490",
    ruleText: "1 sello por cada compra sobre $3.500",
  },
  barberia: {
    label: "Barbería",
    businessName: "Estudio Nomo Barber",
    programName: "Club Clientes Frecuentes",
    stampIcon: "✂️",
    stampWord: "LISTO",
    targetGoal: 5,
    initialStamps: 3,
    rewardTitle: "Corte Clásico + Perfilado de Barba con 50% de Descuento",
    rewardValue: "Ahorro cliente: $9.000",
    ruleText: "1 sello por cada sesión agendada",
  },
  restaurante: {
    label: "Restaurante",
    businessName: "Koi Nikkei y Ramen",
    programName: "Pasaporte Koi VIP",
    stampIcon: "🍜",
    stampWord: "VIP",
    targetGoal: 5,
    initialStamps: 4,
    rewardTitle: "Entrada de Gyozas o Postre de la Casa de Cortesía",
    rewardValue: "Vinculado a Carta QR",
    ruleText: "1 sello por cada visita en salón o retiro",
  },
};

const FAQS_FIDELIZA = [
  {
    q: "¿Mis clientes tienen que descargar alguna aplicación en App Store o Google Play?",
    a: "No. Esa es la razón principal por la que Fideliza funciona en la fila de la caja: el cliente solo entrega su número de teléfono (o escanea el QR del mostrador) y ve su tarjeta de sellos directo en el navegador de su teléfono en 3 segundos.",
  },
  {
    q: "¿Cómo evito que alguien se sume sellos por su cuenta o invente un premio?",
    a: "Ningún cliente puede autoasignarse puntos. Cada sello o canje se registra únicamente desde la Terminal de Caja (/fideliza/caja) protegida con el PIN privado de tu local, dejando registro exacto de fecha, hora y movimiento.",
  },
  {
    q: "¿Puedo contratar SocialPilot Fideliza sin contratar Marketing ni Carta QR?",
    a: "Sí. Puedes contratar Fideliza de forma totalmente independiente para tu negocio. Y si más adelante decides activar Carta QR o Marketing, tus productos y promociones ya registrados servirán para tus premios sin volver a escribirlos.",
  },
  {
    q: "¿Cómo cobra su premio el cliente cuando completa la meta?",
    a: "Al alcanzar la meta (por ejemplo, 6 de 6 sellos), el sistema desbloquea la recompensa en la tarjeta del cliente y emite un código único de canje. Tu cajero ingresa ese código o el número de teléfono en la Terminal de Caja, valida con su PIN y el contador se reinicia para un nuevo ciclo de visitas.",
  },
  {
    q: "¿Qué pasa si el cliente cambia de teléfono o borra el historial del navegador?",
    a: "No pierde sus puntos. Sus sellos e historial quedan respaldados en la nube asociados a su número de teléfono, no en un cartón físico que se desgasta ni en una cookie temporal.",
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
      setError("Por favor ingresa al menos 8 dígitos de tu número de teléfono.");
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
      className="theme-hum min-h-screen bg-[#F6F3EA] text-[#151E28] selection:bg-[#F2DC4E] selection:text-[#151E28] overflow-x-clip"
      style={{ fontFamily: "var(--font-outfit), sans-serif" }}
    >
      {/* 1. Unified Barra Switcher (Hum Card-Stock Variant) */}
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
          { label: "Tarjeta de Sellos", href: "#simulador" },
          { label: "Billetera", href: "#billetera-clientes" },
          { label: "Control en Caja", href: "#control-caja" },
          { label: "Planes", href: "#planes" },
          { label: "Preguntas", href: "#faq" },
        ]}
      />

      <main>
        {/* 2. HERO: Tactile Card-Stock + Perforated Physical Punch-Card Pass */}
        <section id="simulador" className="border-b-2 border-[#151E28]/12 pt-12 pb-20 lg:pt-16 lg:pb-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
              {/* Left (6 cols): Warm Neighborhood Proposition */}
              <div className="lg:col-span-6 space-y-6">
                <div className="flex items-center gap-3">
                  <span className="h-1 w-6 rounded-full bg-[#1EA866]" aria-hidden="true" />
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#55606E]">
                    SocialPilot Fideliza · Tarjetas digitales de sellos
                  </span>
                </div>

                <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#151E28] leading-[1.08]">
                  Convierte una visita casual en tu{" "}
                  <mark className="bg-[#F2DC4E] text-[#151E28] px-2 py-0.5 rounded-md inline-block">
                    cliente de todas las semanas.
                  </mark>
                </h1>

                <p className="max-w-xl text-base sm:text-lg leading-relaxed text-[#55606E]">
                  Reemplaza el cartón que siempre se pierde por una tarjeta de sellos que se abre en 5 segundos con el teléfono de tu cliente. Cero aplicaciones que descargar y control antifraude con PIN en caja.
                </p>

                {/* Tactile 3D Press Buttons */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
                  <Link
                    href="/registro?module=fideliza&plan=fideliza"
                    className="hum-press inline-flex items-center justify-center gap-2 rounded-xl bg-[#F2DC4E] hover:bg-[#F7E56C] px-6 py-3.5 text-sm font-bold text-[#151E28]"
                  >
                    <span>Activar Fideliza · $19.990/mes →</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowWalletModal(true)}
                    className="hum-press inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-[#ECE7D8] px-5 py-3.5 text-sm font-bold text-[#151E28] cursor-pointer"
                  >
                    <span>Consultar mis sellos</span>
                  </button>
                </div>
                <p className="text-xs font-medium text-[#55606E]">
                  Sin contratos · Configuras tu club en 5 minutos · Carga inicial de premios asistida
                </p>

                {/* Compact Stamp-Style Proof Badges */}
                <div className="flex flex-wrap gap-2.5 pt-2">
                  {[
                    { k: "0 Apps", d: "Solo navegador móvil" },
                    { k: "5 seg en caja", d: "Con el teléfono" },
                    { k: "Validación PIN", d: "Cero timbres falsos" },
                  ].map((b) => (
                    <div
                      key={b.k}
                      className="rounded-lg border-[1.5px] border-[#151E28] bg-white px-3 py-1.5 flex items-center gap-2"
                    >
                      <span className="font-mono text-xs font-extrabold text-[#151E28]">{b.k}</span>
                      <span className="text-[11px] text-[#55606E]">{b.d}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right (6 cols): Signature Physical Perforated Punch-Card Simulator */}
              <div className="lg:col-span-6">
                <div className="rounded-2xl border-2 border-[#151E28] bg-white p-5 sm:p-6 shadow-[0_6px_0_#151E28]">
                  {/* Top Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#151E28]/10">
                    <span className="font-mono text-[11px] font-extrabold uppercase tracking-wider text-[#151E28]">
                      Simulador de Tarjeta Física Digital
                    </span>
                    <Link
                      href="/fideliza/caja"
                      className="font-mono text-xs font-bold text-[#245AE5] hover:underline"
                    >
                      Terminal de Caja real ↗
                    </Link>
                  </div>

                  {/* Business Preset Switcher */}
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {(Object.keys(CLUB_PRESETS) as ClubPresetKey[]).map((k) => {
                      const active = selectedClub === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handleSelectClub(k)}
                          className={`rounded-lg border-2 px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? "border-[#151E28] bg-[#151E28] text-[#F2DC4E]"
                              : "border-[#151E28]/20 bg-[#F6F3EA] text-[#151E28] hover:border-[#151E28]"
                          }`}
                        >
                          {CLUB_PRESETS[k].label}
                        </button>
                      );
                    })}
                  </div>

                  {/* SIGNATURE TICKET PASS WITH SIDE NOTCHES + DASHED PERFORATION */}
                  <div className="relative mt-5 rounded-2xl bg-[#151E28] text-[#F6F3EA] border-2 border-[#151E28] overflow-visible">
                    {/* Upper Stamp Grid Area */}
                    <div className="p-5 pb-6">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1EA866]">
                            {activeClub.programName}
                          </div>
                          <div className="text-xl font-extrabold text-white mt-0.5">
                            {activeClub.businessName}
                          </div>
                          <div className="text-xs text-stone-300 mt-0.5">
                            {activeClub.ruleText}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[#F6F3EA] text-[#151E28] border-2 border-[#F2DC4E] px-3 py-1.5 text-right font-mono shrink-0">
                          <span className="text-base font-black">{simStamps}</span>
                          <span className="text-xs font-bold text-[#55606E]">
                            {" "}
                            / {activeClub.targetGoal}
                          </span>
                        </div>
                      </div>

                      {/* Circular Perforated Stamp Wells */}
                      <div className="mt-5 grid grid-cols-6 gap-2 sm:gap-2.5">
                        {Array.from({ length: activeClub.targetGoal }).map((_, idx) => {
                          const earned = idx < simStamps;
                          return (
                            <div
                              key={idx}
                              className={`aspect-square rounded-full flex flex-col items-center justify-center text-xs font-black transition-transform duration-150 ${
                                earned
                                  ? "bg-[#1EA866] text-white border-2 border-[#F2DC4E] shadow-xs"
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

                    {/* Dashed Tear-off Perforation Line with Semicircular Ticket Notches */}
                    <div className="relative flex items-center">
                      <span
                        aria-hidden="true"
                        className="absolute -left-3 h-5 w-5 rounded-full bg-white border-r-2 border-[#151E28]"
                      />
                      <div className="w-full border-t-2 border-dashed border-white/25 mx-4" />
                      <span
                        aria-hidden="true"
                        className="absolute -right-3 h-5 w-5 rounded-full bg-white border-l-2 border-[#151E28]"
                      />
                    </div>

                    {/* Tear-off Reward Coupon Stub */}
                    <div
                      className={`p-4 px-5 rounded-b-xl transition-colors ${
                        isGoalReached ? "bg-[#F2DC4E] text-[#151E28]" : "bg-[#1B2633] text-[#F6F3EA]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div
                            className={`font-mono text-[10px] font-extrabold uppercase tracking-wider ${
                              isGoalReached ? "text-[#151E28]" : "text-[#F2DC4E]"
                            }`}
                          >
                            {isGoalReached
                              ? "Meta completada · Código listo: VIP-8492"
                              : `Faltan ${activeClub.targetGoal - simStamps} visitas para desbloquear`}
                          </div>
                          <div className="text-xs sm:text-sm font-bold mt-0.5">
                            {activeClub.rewardTitle}
                          </div>
                        </div>
                        <span
                          className={`rounded-md px-2.5 py-1 font-mono text-[10px] font-bold shrink-0 ${
                            isGoalReached
                              ? "bg-[#151E28] text-[#F2DC4E]"
                              : "bg-white/10 text-stone-200"
                          }`}
                        >
                          {activeClub.rewardValue}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Cashier Terminal Action Controls (Tactile 3D Press) */}
                  <div className="mt-4 rounded-xl border-2 border-[#151E28]/15 bg-[#F6F3EA] p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <div>
                      <div className="font-mono text-[10px] font-bold uppercase text-[#55606E]">
                        Acción en caja
                      </div>
                      <div className="text-xs font-bold text-[#151E28]">
                        {redeemedInSim
                          ? "✓ Premio validado con PIN · Nuevo ciclo listo"
                          : isGoalReached
                          ? "Valida el código VIP-8492 con el PIN de tu cajero"
                          : "Prueba marcar una visita como si el cliente pagara hoy"}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!isGoalReached ? (
                        <button
                          type="button"
                          onClick={() => {
                            setRedeemedInSim(false);
                            setSimStamps((prev) => Math.min(activeClub.targetGoal, prev + 1));
                          }}
                          className="hum-press rounded-xl bg-[#1EA866] hover:bg-[#199258] px-4 py-2 font-mono text-xs font-bold text-white cursor-pointer"
                        >
                          + Sumar 1 Sello en Caja
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setRedeemedInSim(true);
                            setSimStamps(0);
                          }}
                          className="hum-press rounded-xl bg-[#F2DC4E] hover:bg-[#F7E56C] px-4 py-2 font-mono text-xs font-bold text-[#151E28] cursor-pointer"
                        >
                          Validar Canje con PIN
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. UTILITY BAND: End-Customer Phone Lookup (100% Preserved Logic) */}
        <section id="billetera-clientes" className="border-b-2 border-[#151E28] bg-[#151E28] py-12 text-[#F6F3EA]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-6 space-y-1.5">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#F2DC4E]">
                  ¿Compraste en un local adherido?
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                  Revisa tus tarjetas y sellos acumulados aquí.
                </h2>
                <p className="text-xs sm:text-sm text-stone-300">
                  Ingresa tu número de teléfono para ver tus visitas y códigos de premio activos en cualquier comercio de la red.
                </p>
              </div>

              <div className="lg:col-span-6">
                <form
                  onSubmit={handleWalletSubmit}
                  className="flex flex-col sm:flex-row gap-2.5 rounded-2xl bg-white/8 p-2.5 border border-white/15"
                >
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Ej: +56 9 8765 4321"
                    className="flex-1 rounded-xl bg-white px-4 py-3 font-mono text-sm font-bold text-[#151E28] placeholder:text-stone-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="hum-press rounded-xl bg-[#F2DC4E] hover:bg-[#F7E56C] px-5 py-3 font-mono text-xs font-extrabold uppercase tracking-wider text-[#151E28] shrink-0 cursor-pointer"
                  >
                    {loading ? "Buscando..." : "Ver mis Tarjetas →"}
                  </button>
                </form>
                <div className="mt-2.5 flex items-center justify-between text-xs text-stone-400 px-1">
                  <span>Sin contraseñas · Acceso directo con tu número</span>
                  <Link href="/fideliza/caja" className="font-bold text-[#F2DC4E] hover:underline">
                    Terminal Cajero ↗
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. COUNTER CONTROL & FRAUD PREVENTION */}
        <section id="control-caja" className="border-b-2 border-[#151E28]/12 bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1EA866]">
                Hecho para el mostrador real
              </div>
              <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#151E28]">
                Cero cartones perdidos. Cero aplicaciones que nadie baja. Cero timbres falsos.
              </h2>
              <p className="mt-3 text-base text-[#55606E] leading-relaxed">
                Los programas clásicos fracasan porque los cartones se olvidan en casa o porque nadie quiere descargar una app de 80 MB en medio de la fila.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                {
                  num: "01",
                  accent: "#1EA866",
                  title: "Registro en 5 segundos en la fila",
                  desc: "Tu cliente dicta su teléfono en caja o escanea el QR del mostrador. Sin claves ni formularios eternos.",
                },
                {
                  num: "02",
                  accent: "#E65540",
                  title: "Validación protegida con PIN",
                  desc: "Cada sello sumado y cada premio entregado exige el PIN privado de tu comercio en la Terminal de Caja.",
                },
                {
                  num: "03",
                  accent: "#245AE5",
                  title: "Historial de clientes frecuentes",
                  desc: "Identifica quiénes vuelven todas las semanas, cuántos sellos acumulan y qué premios se han canjeado.",
                },
              ].map((card) => (
                <div
                  key={card.num}
                  className="rounded-2xl border-2 border-[#151E28] bg-[#F6F3EA] p-6 shadow-[0_4px_0_#151E28]"
                >
                  <span
                    className="inline-block rounded-md px-2.5 py-0.5 font-mono text-xs font-bold text-white"
                    style={{ backgroundColor: card.accent }}
                  >
                    PASO {card.num}
                  </span>
                  <h3 className="mt-4 text-lg font-extrabold text-[#151E28]">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-[#55606E] leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. REAL NEIGHBORHOOD RETAIL USE CASES (Tactile Typographic Tickets, Zero Floating Emojis) */}
        <section id="casos" className="border-b-2 border-[#151E28]/12 bg-[#ECE7D8] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-4">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#245AE5]">
                  Reglas claras · Premios que cuidan tu margen
                </div>
                <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#151E28]">
                  Tú decides cuántas visitas piden y qué recompensa motiva más.
                </h2>
                <p className="text-sm sm:text-base text-[#55606E] leading-relaxed">
                  Configura el sello, la meta de visitas y las reglas desde tu panel cuando quieras. Si usas el Catálogo Central de SocialPilot, vinculas tus productos reales como recompensa directa.
                </p>
                <div className="pt-2">
                  <Link
                    href="/registro?module=fideliza&plan=fideliza"
                    className="hum-press inline-flex items-center gap-2 rounded-xl bg-[#151E28] px-5 py-3 text-xs font-bold text-[#F2DC4E]"
                  >
                    <span>Configurar las reglas de mi club →</span>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[
                  {
                    rule: "6 CAFÉS → 7° GRATIS",
                    accent: "#1EA866",
                    biz: "Cafeterías y Panaderías",
                    text: "Fideliza a quienes trabajan o viven cerca de tu local para que vuelvan de lunes a viernes por su café.",
                  },
                  {
                    rule: "5 PEDIDOS → POSTRE GRATIS",
                    accent: "#E65540",
                    biz: "Restaurantes y Pizzerías",
                    text: "Motiva a que te pidan directo a ti en lugar de irse a aplicaciones de reparto con 30% de comisión.",
                  },
                  {
                    rule: "5 VISITAS → 50% OFF",
                    accent: "#245AE5",
                    biz: "Barberías y Estética",
                    text: "Asegura que el cliente agende su corte o tratamiento contigo todos los meses.",
                  },
                  {
                    rule: "6 COMPRAS → BONO VIP",
                    accent: "#F2DC4E",
                    biz: "Tiendas y Pet Shops",
                    text: "Premia la recompra periódica de alimento, accesorios o productos de uso frecuente.",
                    darkTextOnBadge: true,
                  },
                ].map((c) => (
                  <div
                    key={c.biz}
                    className="rounded-2xl border-2 border-[#151E28] bg-white p-5 flex flex-col justify-between"
                  >
                    <div>
                      <span
                        className={`inline-block rounded-md px-2.5 py-1 font-mono text-[10px] font-black tracking-wider border border-[#151E28] ${
                          c.darkTextOnBadge ? "text-[#151E28]" : "text-white"
                        }`}
                        style={{ backgroundColor: c.accent }}
                      >
                        {c.rule}
                      </span>
                      <h3 className="mt-3 text-base font-extrabold text-[#151E28]">
                        {c.biz}
                      </h3>
                      <p className="mt-1.5 text-xs text-[#55606E] leading-relaxed">
                        {c.text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 6. PLANES CLAROS */}
        <section id="planes" className="border-b-2 border-[#151E28]/12 bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1EA866]">
                Inversión directa
              </div>
              <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#151E28]">
                Activa tu sistema de fidelización hoy.
              </h2>
              <p className="mt-2 text-sm text-[#55606E]">
                Con dos clientes frecuentes que vuelvan una vez más al mes, el plan se paga solo.
              </p>
            </div>

            {/* Loss-Aversion Ticket Block */}
            <div className="mt-8 rounded-2xl border-2 border-[#151E28] bg-[#ECE7D8] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              <div className="md:col-span-7 space-y-1.5">
                <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#E65540]">
                  El costo silencioso de esperar
                </span>
                <h3 className="text-lg font-extrabold text-[#151E28] leading-snug">
                  Cada boleta sin sello digital es un cliente que no sabes cómo hacer volver el próximo martes.
                </h3>
                <p className="text-xs text-[#55606E] leading-relaxed">
                  Si hoy atiendes 30 personas al día sin capturarlas en tu club, esta semana se van <strong>210 clientes</strong> a los que tendrás que volver a pagar publicidad para atraer de nuevo.
                </p>
              </div>
              <div className="md:col-span-5 rounded-xl border-2 border-[#151E28] bg-white p-4 space-y-2 shadow-[0_3px_0_#151E28]">
                <div className="flex items-baseline justify-between border-b border-[#151E28]/10 pb-2">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#55606E]">Clientes sin retorno</span>
                  <span className="font-mono text-sm font-extrabold text-[#E65540]">210 / semana</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#55606E]">Solo Fideliza</span>
                  <span className="font-mono text-sm font-extrabold text-[#1EA866]">$19.990 / mes</span>
                </div>
                <p className="text-[11px] text-[#55606E] leading-snug pt-1">
                  O activa <strong>Marketing Crecimiento</strong> con tarifa de lanzamiento congelada y llévate Fideliza + Carta QR incluidos sin costo extra.
                </p>
              </div>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 items-stretch">
              {/* Plan Solo Fideliza */}
              <div className="rounded-2xl border-2 border-[#151E28] bg-[#F6F3EA] p-7 flex flex-col justify-between shadow-[0_6px_0_#151E28] relative">
                <div className="absolute -top-3.5 left-6 rounded-md border-2 border-[#151E28] bg-[#F2DC4E] px-3 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#151E28]">
                  Módulo Independiente · Club VIP
                </div>
                <div>
                  <span className="font-mono text-xs font-bold uppercase text-[#1EA866]">
                    SocialPilot Fideliza + Catálogo Central
                  </span>
                  <h3 className="mt-2 text-2xl font-extrabold text-[#151E28]">
                    Plan SocialPilot Fideliza
                  </h3>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="font-mono text-4xl font-extrabold text-[#151E28]">$19.990</span>
                    <span className="text-xs text-[#55606E] font-medium">CLP / mes · IVA incl.</span>
                  </div>
                  <p className="mt-3 text-xs text-[#55606E] leading-relaxed">
                    Contrata Fideliza de forma independiente sin Marketing ni Carta QR. Tarjetas ilimitadas, Terminal de Caja con PIN y control de canjes.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs text-[#151E28] font-medium">
                    <li>✓ <strong>Clientes y tarjetas de fidelización ilimitadas</strong></li>
                    <li>✓ Metas, sellos y premios vinculados a tu catálogo</li>
                    <li>✓ Terminal de Caja (/fideliza/caja) con PIN antifraude</li>
                    <li>✓ Billetera digital sin descargar apps</li>
                    <li>✓ Código QR de mostrador listo para imprimir</li>
                  </ul>
                </div>
                <Link
                  href="/registro?module=fideliza&plan=fideliza"
                  className="hum-press mt-8 block w-full rounded-xl bg-[#F2DC4E] hover:bg-[#F7E56C] py-3.5 text-center text-xs font-extrabold text-[#151E28]"
                >
                  Contratar solo Fideliza ($19.990/mes) →
                </Link>
              </div>

              {/* Plan Ecosistema Completo */}
              <div className="rounded-2xl border-2 border-[#151E28] bg-[#151E28] text-[#F6F3EA] p-7 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-xs font-bold uppercase text-[#F2DC4E]">
                    Fideliza + Carta QR + Redes Sociales
                  </span>
                  <h3 className="mt-2 text-2xl font-extrabold text-white">
                    Marketing Crecimiento
                  </h3>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="font-mono text-sm text-stone-400 line-through">$99.990</span>
                    <span className="font-mono text-4xl font-extrabold text-[#1EA866]">$89.990</span>
                    <span className="text-xs text-stone-300">CLP / mes · Tarifa congelada</span>
                  </div>
                  <p className="mt-3 text-xs text-stone-300 leading-relaxed">
                    Atrae clientes todos los días con 30 publicaciones mensuales en 4 redes y retén cada visita con Carta QR y Fideliza incluidos gratis.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs text-stone-200">
                    <li>✓ <strong>Todo lo incluido en SocialPilot Fideliza</strong></li>
                    <li>✓ <strong>SocialPilot Carta QR incluido</strong> para salón y delivery</li>
                    <li>✓ <strong>Marketing Crecimiento:</strong> 30 posteos/mes en hasta 4 redes</li>
                    <li>✓ Un solo Catálogo Central conectado entre los 3 módulos</li>
                  </ul>
                </div>
                <div className="mt-8 space-y-2.5">
                  <Link
                    href="/registro?module=fideliza&plan=crecimiento"
                    className="block w-full rounded-xl bg-white hover:bg-stone-100 py-3.5 text-center text-xs font-extrabold text-[#151E28] transition-colors"
                  >
                    Activar Ecosistema Completo ($89.990) →
                  </Link>
                  <Link
                    href="/registro?module=fideliza&plan=qr_fideliza"
                    className="block w-full text-center text-xs font-bold text-[#F2DC4E] hover:underline py-1"
                  >
                    ¿Solo Carta QR + Fideliza? Combo Local $29.990/mes →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 7. PREGUNTAS FRECUENTES */}
        <section id="faq" className="bg-[#F6F3EA] py-20 lg:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="text-center">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#55606E]">
                Preguntas frecuentes
              </div>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#151E28]">
                Todo claro sobre SocialPilot Fideliza
              </h2>
            </div>

            <div className="mt-10 space-y-3">
              {FAQS_FIDELIZA.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-xl border-2 border-[#151E28] bg-white overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-[#151E28] hover:bg-[#F6F3EA] transition-colors cursor-pointer"
                      aria-expanded={isOpen}
                    >
                      <span>{item.q}</span>
                      <span className="font-mono text-lg text-[#1EA866] shrink-0">
                        {isOpen ? "−" : "+"}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="border-t-2 border-[#151E28]/10 px-5 py-4 text-xs sm:text-sm leading-relaxed text-[#55606E]">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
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
          <div className="relative w-full max-w-lg rounded-2xl border-2 border-[#F2DC4E] bg-[#151E28] p-6 text-[#F6F3EA] shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#F2DC4E]">
                  Billetera Digital SocialPilot Fideliza
                </span>
                <h3 className="text-lg font-extrabold text-white">
                  Tus Sellos y Recompensas
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowWalletModal(false)}
                className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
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
                className="flex-1 rounded-xl border-2 border-white/20 bg-white px-3.5 py-2.5 font-mono text-sm font-bold text-[#151E28] placeholder:text-stone-400 focus:border-[#F2DC4E] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="hum-press rounded-xl bg-[#F2DC4E] hover:bg-[#F7E56C] px-4 py-2.5 font-mono text-xs font-extrabold uppercase text-[#151E28] cursor-pointer"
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
                          <p className="text-xs text-[#F2DC4E] font-medium">{card.programName}</p>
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
                          🎁 {card.rewardTitle}
                        </span>
                        <Link
                          href={`/fideliza/${card.clubId}?phone=${card.cleanPhone}`}
                          className="rounded-lg bg-[#F2DC4E] px-3 py-1 font-mono text-xs font-bold text-[#151E28] hover:bg-[#F7E56C] shrink-0"
                        >
                          Ver Tarjeta →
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
        tagline="SocialPilot Fideliza transforma visitas casuales en clientes frecuentes con tarjetas digitales sin fricción y control de caja seguro."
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
