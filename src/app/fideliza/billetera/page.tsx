"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import StampIcon from "../../../components/fideliza/StampIcon";
import {
  WalletLoyaltyCard,
  normalizeWalletPhone,
  formatDisplayPhone,
  partitionWalletCards,
  saveGlobalFidelizaIdentity,
  readGlobalFidelizaIdentity,
  clearGlobalFidelizaIdentity,
} from "../../../lib/fideliza-wallet";
import { getLoyaltyUnitLabels } from "../../../lib/fideliza-helpers";

function FidelizaWalletContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [phoneInput, setPhoneInput] = useState("");
  const [activePhone, setActivePhone] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [cards, setCards] = useState<WalletLoyaltyCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [error, setError] = useState("");

  const fetchWallet = async (rawPhone: string, syncUrl = false) => {
    const clean = normalizeWalletPhone(rawPhone);
    if (!clean) {
      setError("Ingresa un número válido de al menos 8 dígitos.");
      setInitialized(true);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `/api/public/fideliza/lookup?phone=${encodeURIComponent(clean)}`
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No pudimos consultar tus tarjetas.");
      }

      const foundCards: WalletLoyaltyCard[] = Array.isArray(data.cards) ? data.cards : [];
      const resolvedPhone = data.phone || clean;
      const resolvedName =
        data.customerName ||
        foundCards.find((c) => c.memberName)?.memberName ||
        readGlobalFidelizaIdentity().name ||
        "";

      setCards(foundCards);
      setActivePhone(resolvedPhone);
      setCustomerName(resolvedName);
      setPhoneInput(formatDisplayPhone(resolvedPhone));
      saveGlobalFidelizaIdentity(resolvedPhone, resolvedName);

      if (syncUrl) {
        router.replace(`/fideliza/billetera?phone=${encodeURIComponent(resolvedPhone)}`, {
          scroll: false,
        });
      }
    } catch (err: any) {
      setError(err.message || "Error de conexión. Intenta nuevamente.");
    } finally {
      setLoading(false);
      setInitialized(true);
    }
  };

  useEffect(() => {
    const queryPhone = searchParams.get("phone");
    const saved = readGlobalFidelizaIdentity();
    const target = queryPhone || saved.phone;

    if (target) {
      setPhoneInput(formatDisplayPhone(target));
      fetchWallet(target, false);
    } else {
      setInitialized(true);
    }
  }, [searchParams]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneInput.trim()) return;
    fetchWallet(phoneInput, true);
  };

  const handleSwitchPhone = () => {
    clearGlobalFidelizaIdentity();
    setActivePhone(null);
    setCustomerName("");
    setCards([]);
    setPhoneInput("");
    setError("");
    router.replace("/fideliza/billetera", { scroll: false });
  };

  const { readyRewards, totalPendingRewards } = partitionWalletCards(cards);

  return (
    <div
      className="theme-hum min-h-screen bg-[var(--paper)] text-[var(--ink)] selection:bg-[var(--accent)] selection:text-[var(--ink)] overflow-x-clip flex flex-col"
      style={{ fontFamily: "var(--font-outfit), sans-serif" }}
    >
      {/* Cabecera compacta B2C (sin links B2B ni precios) */}
      <header className="sticky top-0 z-40 border-b-2 border-[#151E28]/12 bg-[#F6F3EA]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-md items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border-2 border-[var(--ink)] bg-[var(--accent)] text-xs font-black text-[var(--ink)]">
              F
            </span>
            <span className="text-sm font-extrabold tracking-tight text-[var(--ink)]">
              Mi Billetera Fideliza
            </span>
          </div>

          {activePhone && (
            <button
              type="button"
              onClick={handleSwitchPhone}
              className="text-xs font-bold text-[var(--muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              Cambiar número
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 space-y-6">
        {/* ESTADO 1: Cargando inicial */}
        {!initialized && loading ? (
          <div className="rounded-2xl border-2 border-[var(--ink)] bg-white p-8 text-center shadow-[0_6px_0_#151E28] space-y-3">
            <div className="mx-auto h-9 w-9 rounded-full border-3 border-[var(--ink)] border-t-transparent animate-spin" />
            <p className="text-sm font-bold text-[var(--ink)]">Buscando tus tarjetas...</p>
          </div>
        ) : !activePhone ? (
          /* ESTADO 2: Ingreso con teléfono (1 solo campo) */
          <div className="space-y-6">
            <div className="space-y-2 pt-2">
              <h1 className="text-3xl font-extrabold tracking-tight text-[var(--ink)] leading-tight">
                Todas tus tarjetas de sellos en un solo lugar.
              </h1>
              <p className="text-sm text-[var(--muted)] leading-relaxed">
                Escribe tu número de WhatsApp para ver tus sellos acumulados y premios listos en todos los locales donde compras.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border-2 border-[var(--ink)] bg-white p-5 shadow-[0_6px_0_#151E28] space-y-4"
            >
              <div>
                <label
                  htmlFor="wallet-phone"
                  className="block text-xs font-bold text-[var(--ink)] mb-1.5"
                >
                  Tu número de WhatsApp
                </label>
                <input
                  id="wallet-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="Ej: +56 9 8765 4321"
                  className="w-full rounded-xl border-2 border-[#151E28]/25 focus:border-[var(--ink)] bg-[var(--paper)] px-4 py-3 font-mono text-base font-bold text-[var(--ink)] placeholder:text-stone-400 focus:outline-none"
                />
              </div>

              {error && (
                <p className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="hum-press w-full rounded-xl bg-[var(--accent)] hover:bg-[#F7E56C] py-3.5 text-sm font-extrabold text-[var(--ink)] cursor-pointer disabled:opacity-60"
              >
                {loading ? "Buscando..." : "Ver mis tarjetas"}
              </button>

              <p className="text-center text-xs text-[var(--muted)]">
                Sin contraseñas ni aplicaciones. Queda recordado en este teléfono.
              </p>
            </form>

            {/* Micro-guía clara de 3 pasos */}
            <div className="border-t-2 border-[#151E28]/12 pt-5 space-y-3">
              <p className="text-xs font-extrabold text-[var(--ink)]">
                Cómo funciona cuando compras
              </p>
              <ol className="space-y-2.5 text-xs text-[var(--muted)]">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-black text-[#1EA866] shrink-0">01</span>
                  <span>Un mismo número te sirve en todas las cafeterías, barberías y restaurantes adheridos.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-black text-[#1EA866] shrink-0">02</span>
                  <span>Al pagar, dicta tu teléfono o muestra tu QR personal en caja para sumar tu sello.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-black text-[#1EA866] shrink-0">03</span>
                  <span>Al completar la meta, tu código de premio aparece aquí listo para canjear.</span>
                </li>
              </ol>
            </div>
          </div>
        ) : (
          /* ESTADO 3: Billetera activa del socio */
          <div className="space-y-6">
            {/* Cabecera del socio */}
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[var(--muted)]">
                  {formatDisplayPhone(activePhone)}
                </p>
                <h1 className="text-2xl font-extrabold tracking-tight text-[var(--ink)] mt-0.5">
                  {customerName ? `Hola, ${customerName.split(" ")[0]}` : "Tus tarjetas"}
                </h1>
              </div>
              <span className="rounded-lg border-2 border-[var(--ink)] bg-white px-2.5 py-1 font-mono text-xs font-extrabold text-[var(--ink)] shrink-0">
                {cards.length} {cards.length === 1 ? "local" : "locales"}
              </span>
            </div>

            {error && (
              <p className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </p>
            )}

            {/* PREMIOS LISTOS PARA CANJEAR (Prioridad máxima arriba) */}
            {totalPendingRewards > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink)]">
                    Premios listos para canjear ({totalPendingRewards})
                  </h2>
                </div>

                <div className="space-y-3">
                  {readyRewards.map((rw) => (
                    <Link
                      key={`${rw.clubId}-${rw.code}`}
                      href={`/fideliza/${rw.clubId}?phone=${encodeURIComponent(rw.cleanPhone)}`}
                      className="block rounded-2xl border-2 border-[var(--ink)] bg-[var(--accent)] p-4 shadow-[0_5px_0_#151E28] hover:-translate-y-0.5 transition-transform"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[var(--ink)]/75 truncate">
                            {rw.businessName}
                          </p>
                          <p className="text-base font-extrabold text-[var(--ink)] leading-snug mt-0.5">
                            {rw.rewardTitle}
                          </p>
                        </div>
                        <span className="rounded-lg bg-[var(--ink)] px-2.5 py-1 font-mono text-xs font-black text-[var(--accent)] shrink-0">
                          {rw.code}
                        </span>
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-[#151E28]/15 flex items-center justify-between text-xs font-bold text-[var(--ink)]">
                        <span>Muéstralo en caja para cobrarlo</span>
                        <span>Abrir →</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* LISTADO DE TARJETAS POR COMERCIO */}
            {cards.length === 0 ? (
              <div className="rounded-2xl border-2 border-[var(--ink)] bg-white p-6 text-center shadow-[0_6px_0_#151E28] space-y-3">
                <h2 className="text-lg font-extrabold text-[var(--ink)]">
                  Aún no tienes tarjetas con este número
                </h2>
                <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
                  En tu próxima compra en un local con Fideliza, dicta{" "}
                  <strong className="font-mono text-[var(--ink)]">
                    {formatDisplayPhone(activePhone)}
                  </strong>{" "}
                  en caja o escanea el QR del mostrador y tu tarjeta aparecerá aquí al instante.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleSwitchPhone}
                    className="hum-press rounded-xl bg-[var(--accent)] hover:bg-[#F7E56C] px-5 py-2.5 text-xs font-extrabold text-[var(--ink)] cursor-pointer"
                  >
                    Probar con otro número
                  </button>
                </div>
              </div>
            ) : (
              <section className="space-y-3">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                  Tus comercios ({cards.length})
                </h2>

                <div className="space-y-3.5">
                  {cards.map((card) => {
                    const units = getLoyaltyUnitLabels(card.mode);
                    const hasReward = card.pendingRewardsCount > 0;
                    const brandColor = card.primaryColor || "#1EA866";

                    return (
                      <Link
                        key={card.memberId}
                        href={`/fideliza/${card.clubId}?phone=${encodeURIComponent(card.cleanPhone)}`}
                        className="block rounded-2xl border-2 border-[var(--ink)] bg-white p-4 shadow-[0_5px_0_#151E28] hover:-translate-y-0.5 transition-transform"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {card.logoUrl ? (
                              <img
                                src={card.logoUrl}
                                alt={card.businessName}
                                className="h-11 w-11 rounded-xl border border-[#151E28]/15 bg-white object-contain p-1 shrink-0"
                              />
                            ) : (
                              <div
                                className="h-11 w-11 rounded-xl flex items-center justify-center text-sm font-black text-white shrink-0"
                                style={{ backgroundColor: brandColor }}
                              >
                                {card.businessName.slice(0, 2).toUpperCase()}
                              </div>
                            )}

                            <div className="min-w-0">
                              <h3 className="text-base font-extrabold text-[var(--ink)] truncate leading-tight">
                                {card.businessName}
                              </h3>
                              <p className="text-xs text-[var(--muted)] truncate">
                                {card.programName}
                              </p>
                            </div>
                          </div>

                          <span className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ink)] px-2.5 py-1 font-mono text-xs font-black text-white shrink-0">
                            <StampIcon icon={card.stampIcon} className="text-[var(--accent)] text-xs" />
                            <span>
                              {card.currentStamps}/{card.targetGoal}
                            </span>
                          </span>
                        </div>

                        {/* Barra de progreso */}
                        <div className="mt-3.5 h-2.5 w-full rounded-full bg-[var(--well)] overflow-hidden border border-[#151E28]/15">
                          <div
                            className="h-full rounded-full transition-[width] duration-300"
                            style={{
                              width: `${Math.max(card.progressPercent, card.currentStamps > 0 ? 10 : 0)}%`,
                              backgroundColor: hasReward ? "#1EA866" : brandColor,
                            }}
                          />
                        </div>

                        {/* Pie de tarjeta */}
                        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                          <p className="text-[var(--muted)] truncate">
                            {hasReward ? (
                              <strong className="text-[#1EA866]">
                                ¡{card.pendingRewardsCount} premio listo!
                              </strong>
                            ) : card.stampsRemaining === 1 ? (
                              <>
                                Te falta <strong className="text-[var(--ink)]">1 {units.singular}</strong> para {card.rewardTitle}
                              </>
                            ) : (
                              <>
                                Faltan <strong className="text-[var(--ink)]">{card.stampsRemaining} {units.plural}</strong> · {card.rewardTitle}
                              </>
                            )}
                          </p>
                          <span className="font-bold text-[var(--ink)] shrink-0">
                            Abrir →
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Guía compacta para guardar como acceso directo */}
            <div className="rounded-2xl border-2 border-[#151E28]/15 bg-[var(--well)] p-4 space-y-1.5">
              <p className="text-xs font-extrabold text-[var(--ink)]">
                Guarda tu billetera en el celular (sin instalar apps)
              </p>
              <p className="text-xs text-[var(--muted)] leading-relaxed">
                En iPhone toca <strong>Compartir → Agregar a inicio</strong>. En Android toca{" "}
                <strong>Menú (⋮) → Agregar a pantalla principal</strong> para abrir todos tus locales en un toque.
              </p>
            </div>
          </div>
        )}
      </main>

      {/* Pie discreto sin invadir la experiencia B2C */}
      <footer className="mt-auto border-t border-[#151E28]/10 py-5 text-center">
        <div className="mx-auto max-w-md px-4 flex flex-col items-center gap-1 text-[11px] text-[var(--muted)]">
          <span>Billetera digital operada por SocialPilot Fideliza</span>
          <Link href="/fideliza" className="font-semibold text-[var(--ink)] hover:underline">
            ¿Tienes un local y quieres crear tu club? Conoce Fideliza →
          </Link>
        </div>
      </footer>
    </div>
  );
}

export default function FidelizaWalletPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F6F3EA] text-[#151E28] flex items-center justify-center text-sm font-bold">
          Cargando tu billetera...
        </div>
      }
    >
      <FidelizaWalletContent />
    </Suspense>
  );
}
