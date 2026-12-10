"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import QRCode from "qrcode";
import {
  FaGift,
  FaCamera,
  FaKey,
  FaQrcode,
  FaInstagram,
  FaWhatsapp,
  FaHistory,
  FaUtensils,
  FaTicketAlt,
  FaSignOutAlt,
  FaSpinner,
} from "react-icons/fa";

import StampIcon from "../../../components/fideliza/StampIcon";
import {
  resolveMemberStamps,
  getLoyaltyUnitLabels,
  resolveRewardTiers,
  getNextRewardTier,
} from "../../../lib/fideliza-helpers";
import {
  normalizeWalletPhone,
  formatDisplayPhone,
  saveGlobalFidelizaIdentity,
  readGlobalFidelizaIdentity,
} from "../../../lib/fideliza-wallet";

type AuthStep = "phone" | "quick_join" | "register";

function PublicFidelizaClientContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const loyaltyId = params?.id as string;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clubEnabled, setClubEnabled] = useState(true);
  const [business, setBusiness] = useState<any>(null);
  const [config, setConfig] = useState<any>(null);
  const [member, setMember] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [otherClubsCount, setOtherClubsCount] = useState<number>(0);

  // Flujo inteligente de ingreso en 2 pasos (teléfono primero -> 1 toque o nombre)
  const [authStep, setAuthStep] = useState<AuthStep>("phone");
  const [phoneInput, setPhoneInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [birthdayInput, setBirthdayInput] = useState("");
  const [showOptionalFields, setShowOptionalFields] = useState(false);
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // Modales de operación en caja
  const [activeModal, setActiveModal] = useState<"none" | "pin" | "my_qr" | "redeem">("none");
  const [showRedeemPinForm, setShowRedeemPinForm] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [purchaseAmountInput, setPurchaseAmountInput] = useState("");
  const [selectedRewardCode, setSelectedRewardCode] = useState("");
  const [selectedRewardTitle, setSelectedRewardTitle] = useState("");
  const [validating, setValidating] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    title: string;
    text: string;
  } | null>(null);
  const [memberQrUrl, setMemberQrUrl] = useState("");

  // Cargar datos del club + detectar identidad recordada (local o global)
  useEffect(() => {
    if (!loyaltyId) return;
    const urlPhone = searchParams.get("phone");
    const clubSavedPhone =
      typeof window !== "undefined" ? localStorage.getItem(`sp_fideliza_phone_${loyaltyId}`) : null;
    const globalIdentity = readGlobalFidelizaIdentity();

    const candidatePhone = urlPhone || clubSavedPhone || globalIdentity.phone || "";
    initClub(candidatePhone, globalIdentity.name || "");
  }, [loyaltyId]);

  useEffect(() => {
    if (member?.cleanPhone && loyaltyId) {
      const origin = typeof window !== "undefined" ? window.location.origin : "https://socialpilot.cl";
      const cashierScanUrl = `${origin}/fideliza/caja?id=${encodeURIComponent(loyaltyId)}&phone=${member.cleanPhone}`;
      QRCode.toDataURL(cashierScanUrl, { width: 400, margin: 2 }).then(setMemberQrUrl).catch(() => {});
    }
  }, [member?.cleanPhone, loyaltyId]);

  // Consultar cuántas tarjetas totales tiene este teléfono en Fideliza (no bloqueante)
  const refreshWalletCount = async (cleanPhone: string) => {
    const clean = normalizeWalletPhone(cleanPhone);
    if (!clean) return { count: 0, customerName: "" };
    try {
      const res = await fetch(`/api/public/fideliza/lookup?phone=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (res.ok) {
        const count = Number(data.totalCards ?? data.cards?.length ?? 0);
        setOtherClubsCount(count);
        return { count, customerName: String(data.customerName || "") };
      }
    } catch {
      // Silencioso: no interrumpe la carga de la tarjeta
    }
    return { count: 0, customerName: "" };
  };

  const initClub = async (candidatePhone: string, rememberedName: string) => {
    setLoading(true);
    setError(null);
    try {
      const clean = normalizeWalletPhone(candidatePhone);
      const query = clean ? `?phone=${encodeURIComponent(clean)}` : "";
      const res = await fetch(`/api/public/fideliza/${loyaltyId}${query}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo cargar el club de beneficios.");
      }

      setClubEnabled(data.enabled !== false);
      setBusiness(data.business);
      setConfig(data.config);

      if (data.member) {
        setMember(data.member);
        setTransactions(data.transactions || []);
        const memberPhone = data.member.cleanPhone || clean;
        if (memberPhone) {
          saveGlobalFidelizaIdentity(memberPhone, data.member.name);
          if (typeof window !== "undefined") {
            localStorage.setItem(`sp_fideliza_phone_${loyaltyId}`, memberPhone);
          }
          refreshWalletCount(memberPhone);
        }
      } else if (clean) {
        // El usuario ya usó Fideliza antes (o vino con ?phone=), pero aún no es socio de ESTE local
        setPhoneInput(formatDisplayPhone(clean));
        const walletInfo = await refreshWalletCount(clean);
        const knownName = walletInfo.customerName || rememberedName;
        if (knownName) {
          setNameInput(knownName);
          setAuthStep("quick_join");
        } else {
          setAuthStep("register");
        }
      } else {
        setAuthStep("phone");
      }
    } catch (err: any) {
      setError(err.message || "Error de conexión.");
    } finally {
      setLoading(false);
    }
  };

  const loadClubData = async (phoneToFetch?: string) => {
    try {
      const clean = phoneToFetch ? normalizeWalletPhone(phoneToFetch) : "";
      const query = clean ? `?phone=${encodeURIComponent(clean)}` : "";
      const res = await fetch(`/api/public/fideliza/${loyaltyId}${query}`);
      const data = await res.json();
      if (!res.ok) return;
      setClubEnabled(data.enabled !== false);
      setBusiness(data.business);
      setConfig(data.config);
      if (data.member) {
        setMember(data.member);
        setTransactions(data.transactions || []);
      }
    } catch {
      // ignore refresh error
    }
  };

  // Paso 1: Verificar si el teléfono ya existe en este local o en otros locales de Fideliza
  const handlePhoneContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeWalletPhone(phoneInput);
    if (!clean) {
      setFeedback({
        type: "error",
        title: "Número incompleto",
        text: "Ingresa al menos 8 dígitos de tu WhatsApp.",
      });
      return;
    }

    setSubmittingAuth(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/public/fideliza/${loyaltyId}?phone=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No pudimos validar tu número.");

      if (data.member) {
        // Socio existente: entra directo sin pedir nombre ni datos extra
        setMember(data.member);
        setTransactions(data.transactions || []);
        saveGlobalFidelizaIdentity(clean, data.member.name);
        if (typeof window !== "undefined") {
          localStorage.setItem(`sp_fideliza_phone_${loyaltyId}`, clean);
        }
        refreshWalletCount(clean);
        return;
      }

      // Nuevo en este local: revisar si ya tiene tarjeta en otro comercio Fideliza
      const walletInfo = await refreshWalletCount(clean);
      const savedName = walletInfo.customerName || readGlobalFidelizaIdentity().name || "";
      setPhoneInput(formatDisplayPhone(clean));

      if (savedName) {
        setNameInput(savedName);
        setAuthStep("quick_join");
      } else {
        setAuthStep("register");
      }
    } catch (err: any) {
      setFeedback({ type: "error", title: "Atención", text: err.message });
    } finally {
      setSubmittingAuth(false);
    }
  };

  // Paso 2 (o 1-toque desde quick_join): Activar tarjeta en este comercio
  const handleCompleteRegistration = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = normalizeWalletPhone(phoneInput);
    if (!clean || !nameInput.trim()) return;

    setSubmittingAuth(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/public/fideliza/${loyaltyId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register_or_login",
          name: nameInput.trim(),
          phone: phoneInput.trim(),
          email: emailInput.trim(),
          birthday: birthdayInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo activar tu tarjeta.");

      const memberPhone = data.member?.cleanPhone || clean;
      setMember(data.member);
      saveGlobalFidelizaIdentity(memberPhone, data.member?.name || nameInput.trim());
      if (typeof window !== "undefined") {
        localStorage.setItem(`sp_fideliza_phone_${loyaltyId}`, memberPhone);
      }

      if (data.isNew && config?.welcomeBonus) {
        setFeedback({
          type: "success",
          title: "¡Tarjeta activada!",
          text: `Sumamos tu 1er ${getLoyaltyUnitLabels(config?.mode).stampNoun} de bienvenida.`,
        });
      }

      await loadClubData(memberPhone);
      refreshWalletCount(memberPhone);
    } catch (err: any) {
      setFeedback({ type: "error", title: "Atención", text: err.message });
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleValidatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim() || !member) return;
    setValidating(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/public/fideliza/${loyaltyId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "validate_pin",
          memberId: member.id,
          pin: pinInput,
          purchaseAmount: Number(purchaseAmountInput) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo validar.");

      setMember(data.member);
      setPinInput("");
      setPurchaseAmountInput("");
      setActiveModal("none");

      if (data.unlockedNewReward) {
        setFeedback({
          type: "success",
          title: "¡Desbloqueaste tu premio!",
          text: `Completaste la meta. Tu código de canje es ${data.latestRewardCode}.`,
        });
      } else {
        setFeedback({
          type: "success",
          title: "Sello acreditado",
          text: "Tu visita quedó registrada en tu tarjeta.",
        });
      }
      await loadClubData(member.cleanPhone);
    } catch (err: any) {
      setFeedback({ type: "error", title: "No se pudo validar", text: err.message });
    } finally {
      setValidating(false);
    }
  };

  const compressImageToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const maxDim = 1100;
          let w = img.width;
          let h = img.height;
          if (w > h && w > maxDim) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else if (h > maxDim) {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        img.onerror = reject;
        img.src = ev.target?.result as string;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !member) return;
    setValidating(true);
    setFeedback(null);
    try {
      const base64 = await compressImageToBase64(file);
      const res = await fetch(`/api/public/fideliza/${loyaltyId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "validate_receipt",
          memberId: member.id,
          imageBase64: base64,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al verificar la boleta.");

      setMember(data.member);
      setActiveModal("none");
      setFeedback({
        type: "success",
        title: data.unlockedNewReward ? "¡Premio desbloqueado!" : "Boleta validada",
        text: data.unlockedNewReward
          ? `Ganaste: ${config?.rewardTitle}. Código: ${data.latestRewardCode}`
          : "Nuestros agentes verificaron tu comprobante y sumaron tu visita.",
      });
      await loadClubData(member.cleanPhone);
    } catch (err: any) {
      setFeedback({ type: "error", title: "Boleta no válida", text: err.message });
    } finally {
      setValidating(false);
      e.target.value = "";
    }
  };

  const handleInstagramBonus = async () => {
    if (!member) return;
    if (business?.instagramUsername) {
      const handle = business.instagramUsername
        .replace(/^@/, "")
        .replace(/https?:\/\/(www\.)?instagram\.com\//i, "")
        .replace(/\/$/, "");
      window.open(`https://instagram.com/${handle}`, "_blank");
    }
    setValidating(true);
    try {
      const res = await fetch(`/api/public/fideliza/${loyaltyId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "claim_instagram_bonus",
          memberId: member.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMember(data.member);
      setFeedback({
        type: "success",
        title: "Sello extra sumado",
        text: "Gracias por seguirnos en Instagram. Sumamos +1 a tu tarjeta.",
      });
      await loadClubData(member.cleanPhone);
    } catch (err: any) {
      setFeedback({ type: "error", title: "Aviso", text: err.message });
    } finally {
      setValidating(false);
    }
  };

  const handleRedeemReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim() || !selectedRewardCode || !member) return;
    setValidating(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/public/fideliza/${loyaltyId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cashier_redeem_reward",
          memberId: member.id,
          pin: pinInput,
          rewardCode: selectedRewardCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo canjear.");

      setMember(data.member);
      setPinInput("");
      setShowRedeemPinForm(false);
      setActiveModal("none");
      setFeedback({
        type: "success",
        title: "¡Premio canjeado!",
        text: `Disfruta tu ${selectedRewardTitle || config?.rewardTitle}. Gracias por volver.`,
      });
      await loadClubData(member.cleanPhone);
    } catch (err: any) {
      setFeedback({ type: "error", title: "No se pudo canjear", text: err.message });
    } finally {
      setValidating(false);
    }
  };

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(`sp_fideliza_phone_${loyaltyId}`);
    }
    setMember(null);
    setTransactions([]);
    setPhoneInput("");
    setNameInput("");
    setAuthStep("phone");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#11161D] flex flex-col items-center justify-center p-6 text-white">
        <div className="w-10 h-10 border-3 border-[#F2DC4E] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-bold text-stone-300">Cargando tu tarjeta...</p>
      </div>
    );
  }

  if (error || !business || !config) {
    return (
      <div className="min-h-screen bg-[#11161D] flex flex-col items-center justify-center p-6 text-center text-white space-y-3">
        <h1 className="text-xl font-extrabold">Club no disponible</h1>
        <p className="text-sm text-stone-400 max-w-xs">{error || "No encontramos este comercio."}</p>
        <Link
          href="/fideliza/billetera"
          className="rounded-xl bg-[#F2DC4E] px-5 py-2.5 text-xs font-extrabold text-[#151E28]"
        >
          Ir a mi billetera
        </Link>
      </div>
    );
  }

  const brandColor = config.primaryColor || "#FF6B00";
  const rewardTiers = resolveRewardTiers(config);
  const currentStamps = resolveMemberStamps(member);
  const unlockedTierGoals: number[] = Array.isArray(member?.unlockedTierGoalsInCycle)
    ? member.unlockedTierGoalsInCycle.map((n: any) => Number(n))
    : [];
  const { tier: nextTier, remaining, maxGoal } = getNextRewardTier(
    rewardTiers,
    currentStamps,
    unlockedTierGoals
  );
  const goal = maxGoal;
  const tierGoalSet = new Set(rewardTiers.map((t) => t.goal));
  const units = getLoyaltyUnitLabels(config.mode);
  const progressPct = Math.min(100, Math.round((currentStamps / Math.max(1, maxGoal)) * 100));
  const walletPhoneParam =
    member?.cleanPhone || normalizeWalletPhone(phoneInput) || readGlobalFidelizaIdentity().phone || "";
  const walletHref = walletPhoneParam
    ? `/fideliza/billetera?phone=${encodeURIComponent(walletPhoneParam)}`
    : "/fideliza/billetera";

  return (
    <div
      className="min-h-screen bg-[#11161D] text-[#F6F3EA] pb-16 selection:bg-[#F2DC4E] selection:text-[#151E28] overflow-x-clip"
      style={{ fontFamily: "var(--font-outfit), sans-serif" }}
    >
      {/* Barra superior B2C -> siempre lleva a la Billetera del cliente, nunca a ventas B2B */}
      <div className="bg-[#151E28]/95 border-b border-white/10 px-4 py-3 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-md mx-auto flex items-center justify-between text-xs">
          <Link
            href={walletHref}
            className="text-stone-200 hover:text-[#F2DC4E] font-bold flex items-center gap-1.5 transition-colors"
          >
            <span>←</span>
            <span>
              Mis tarjetas{otherClubsCount > 1 ? ` (${otherClubsCount})` : ""}
            </span>
          </Link>
          <Link
            href={walletHref}
            className="font-mono text-[11px] font-bold text-[#F2DC4E] hover:underline"
          >
            Billetera Fideliza
          </Link>
        </div>
      </div>

      {/* Cabecera de marca del comercio */}
      <div
        className="relative pt-7 pb-14 px-5 border-b border-white/10"
        style={{
          background: `radial-gradient(circle at 50% 0%, ${brandColor}30 0%, #11161D 78%)`,
        }}
      >
        <div className="max-w-md mx-auto flex flex-col items-center text-center">
          {business.logoUrl ? (
            <img
              src={business.logoUrl}
              alt={business.name}
              className="w-18 h-18 rounded-2xl object-contain bg-white p-2 shadow-lg border border-white/20 mb-3"
            />
          ) : (
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-black shadow-lg mb-3 text-white"
              style={{ backgroundColor: brandColor }}
            >
              {business.name.slice(0, 2).toUpperCase()}
            </div>
          )}

          <span className="text-xs font-bold text-[#F2DC4E] mb-1">
            {config.programName || "Club VIP"}
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">{business.name}</h1>
          {business.rubro && (
            <p className="text-xs text-stone-400 mt-0.5 max-w-xs">{business.rubro}</p>
          )}

          {business.menuDigitalEnabled && (
            <Link
              href={`/menu/${business.menuId || loyaltyId}`}
              className="mt-3.5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white border border-white/15 transition-colors"
            >
              <FaUtensils className="text-[#F2DC4E]" />
              <span>Ver Carta Digital</span>
            </Link>
          )}
        </div>
      </div>

      {/* Contenedor principal */}
      <div className="max-w-md mx-auto px-4 -mt-8 space-y-5 relative z-10">
        {/* Alerta / Feedback */}
        {feedback && (
          <div
            className={`p-4 rounded-2xl border flex items-start justify-between gap-3 shadow-xl ${
              feedback.type === "success"
                ? "bg-[#123325] border-[#1EA866]/50 text-emerald-50"
                : "bg-[#3A161D] border-rose-500/50 text-rose-50"
            }`}
          >
            <div>
              <p className="text-xs font-extrabold">{feedback.title}</p>
              <p className="text-xs mt-0.5 text-stone-200 leading-relaxed">{feedback.text}</p>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-white/60 hover:text-white text-sm font-bold px-1 cursor-pointer"
              aria-label="Cerrar aviso"
            >
              ✕
            </button>
          </div>
        )}

        {/* VISTA 1: CLUB PAUSADO O INGRESO INTELIGENTE */}
        {!clubEnabled && !member ? (
          <div className="bg-[#18212C] border border-amber-500/30 rounded-2xl p-6 shadow-xl space-y-4 text-center">
            <h2 className="text-lg font-extrabold text-white">Club pausado temporalmente</h2>
            <p className="text-xs text-stone-300 leading-relaxed">
              {business.name} pausó temporalmente las nuevas inscripciones. Si ya eres socio, tus sellos siguen guardados en tu billetera.
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              {business.menuDigitalEnabled && (
                <Link
                  href={`/menu/${business.menuId || loyaltyId}`}
                  className="w-full py-3 rounded-xl bg-[#F2DC4E] hover:bg-[#F7E56C] text-[#151E28] font-extrabold text-xs transition-colors"
                >
                  Ver Carta Digital →
                </Link>
              )}
              <Link
                href={walletHref}
                className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-stone-200 font-bold text-xs transition-colors"
              >
                Ir a mi Billetera
              </Link>
            </div>
          </div>
        ) : !member ? (
          <div className="bg-[#18212C] border border-white/12 rounded-2xl p-6 shadow-2xl space-y-5">
            {/* Resumen claro de la recompensa o escalas */}
            <div className="text-center space-y-2 border-b border-white/10 pb-4">
              <div
                className="inline-flex items-center justify-center w-11 h-11 rounded-xl text-white text-lg mb-1"
                style={{ backgroundColor: brandColor }}
              >
                <FaGift />
              </div>
              {rewardTiers.length === 1 ? (
                <>
                  <h2 className="text-lg font-extrabold text-white">
                    Junta {goal} {units.plural} y gana
                  </h2>
                  <p className="text-sm font-bold text-[#F2DC4E]">{rewardTiers[0].rewardTitle}</p>
                </>
              ) : (
                <>
                  <h2 className="text-lg font-extrabold text-white">
                    Suma {units.plural} y desbloquea premios
                  </h2>
                  <div className="mt-2 space-y-1.5 text-left">
                    {rewardTiers.map((tier) => (
                      <div
                        key={tier.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#11161D] border border-white/10 px-3 py-2 text-xs"
                      >
                        <span className="font-bold text-white truncate">{tier.rewardTitle}</span>
                        <span className="font-mono font-bold text-[#F2DC4E] shrink-0">
                          {tier.goal} {tier.goal === 1 ? units.singular : units.plural}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {config.mode === "amount" && (
                <p className="text-xs text-stone-400">
                  1 punto por cada ${(Number(config.amountPerPoint) || 1000).toLocaleString("es-CL")} de compra.
                </p>
              )}
              {config.welcomeBonus && (
                <p className="text-xs font-bold text-[#6EBF8B] pt-1">
                  Te regalamos tu 1er {units.stampNoun} al activar tu tarjeta hoy.
                </p>
              )}
            </div>

            {/* PASO A: Solo WhatsApp (permite entrar en 1 paso si ya es socio) */}
            {authStep === "phone" && (
              <form onSubmit={handlePhoneContinue} className="space-y-4">
                <div>
                  <label
                    htmlFor="member-phone"
                    className="block text-xs font-bold text-stone-300 mb-1.5"
                  >
                    Tu número de WhatsApp
                  </label>
                  <input
                    id="member-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    placeholder="+56 9 1234 5678"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="w-full bg-[#11161D] border border-white/20 focus:border-[#F2DC4E] rounded-xl px-4 py-3.5 font-mono text-base font-bold text-white outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingAuth}
                  className="w-full py-3.5 rounded-xl font-extrabold text-sm text-white shadow-md transition-opacity hover:opacity-95 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  style={{ backgroundColor: brandColor }}
                >
                  {submittingAuth ? (
                    <>
                      <FaSpinner className="animate-spin" />
                      <span>Verificando...</span>
                    </>
                  ) : (
                    <span>Continuar →</span>
                  )}
                </button>

                <p className="text-xs text-center text-stone-400">
                  Si ya tienes tarjeta aquí, entras directo. Si es tu primera visita, solo te pediremos tu nombre.
                </p>
              </form>
            )}

            {/* PASO B: 1-Toque para clientes que YA usan Fideliza en otro comercio */}
            {authStep === "quick_join" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#1EA866]/35 bg-[#1EA866]/10 p-4 space-y-1">
                  <p className="text-sm font-extrabold text-white">
                    ¡Hola, {nameInput.split(" ")[0]}!
                  </p>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    {otherClubsCount > 0
                      ? `Ya tienes ${otherClubsCount} ${otherClubsCount === 1 ? "tarjeta activa" : "tarjetas activas"} en Fideliza con ${formatDisplayPhone(phoneInput)}.`
                      : `Reconocimos tu número ${formatDisplayPhone(phoneInput)}.`}{" "}
                    ¿Sumamos <strong>{business.name}</strong> a tu misma billetera?
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleCompleteRegistration()}
                  disabled={submittingAuth}
                  className="w-full py-3.5 rounded-xl font-extrabold text-sm text-white shadow-md transition-opacity hover:opacity-95 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  style={{ backgroundColor: brandColor }}
                >
                  {submittingAuth ? (
                    <>
                      <FaSpinner className="animate-spin" />
                      <span>Activando tarjeta...</span>
                    </>
                  ) : (
                    <span>Sumar a mi billetera en 1 toque →</span>
                  )}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => setAuthStep("register")}
                    className="text-stone-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Editar mis datos
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneInput("");
                      setNameInput("");
                      setAuthStep("phone");
                    }}
                    className="text-stone-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Usar otro número
                  </button>
                </div>
              </div>
            )}

            {/* PASO C: Nuevo socio en Fideliza (solo Nombre requerido, opcionales colapsados) */}
            {authStep === "register" && (
              <form onSubmit={handleCompleteRegistration} className="space-y-4">
                <div className="flex items-center justify-between text-xs text-stone-300 bg-[#11161D] rounded-xl px-3.5 py-2.5 border border-white/10">
                  <span className="font-mono font-bold">{formatDisplayPhone(phoneInput)}</span>
                  <button
                    type="button"
                    onClick={() => setAuthStep("phone")}
                    className="text-[#F2DC4E] font-bold hover:underline cursor-pointer"
                  >
                    Cambiar
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="member-name"
                    className="block text-xs font-bold text-stone-300 mb-1.5"
                  >
                    ¿Cómo te llamas?
                  </label>
                  <input
                    id="member-name"
                    type="text"
                    required
                    autoFocus
                    placeholder="Ej: Camila Soto"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full bg-[#11161D] border border-white/20 focus:border-[#F2DC4E] rounded-xl px-4 py-3 text-sm font-semibold text-white outline-none"
                  />
                </div>

                {!showOptionalFields ? (
                  <button
                    type="button"
                    onClick={() => setShowOptionalFields(true)}
                    className="text-xs font-semibold text-stone-400 hover:text-stone-200 transition-colors cursor-pointer"
                  >
                    + Agregar correo o cumpleaños (opcional)
                  </button>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-bold text-stone-400 mb-1">
                        Correo (opcional)
                      </label>
                      <input
                        type="email"
                        placeholder="tu@correo.cl"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        className="w-full bg-[#11161D] border border-white/15 focus:border-[#F2DC4E] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-stone-400 mb-1">
                        Cumpleaños (opcional)
                      </label>
                      <input
                        type="text"
                        maxLength={10}
                        placeholder="Día/Mes (ej: 15/08)"
                        value={birthdayInput}
                        onChange={(e) => setBirthdayInput(e.target.value)}
                        className="w-full bg-[#11161D] border border-white/15 focus:border-[#F2DC4E] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-white outline-none"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingAuth}
                  className="w-full py-3.5 rounded-xl font-extrabold text-sm text-white shadow-md transition-opacity hover:opacity-95 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  style={{ backgroundColor: brandColor }}
                >
                  {submittingAuth ? (
                    <>
                      <FaSpinner className="animate-spin" />
                      <span>Activando tu tarjeta...</span>
                    </>
                  ) : (
                    <span>Activar mi tarjeta →</span>
                  )}
                </button>
              </form>
            )}
          </div>
        ) : (
          /* VISTA 2: TARJETA ACTIVA DEL SOCIO */
          <>
            {!clubEnabled && (
              <div className="p-4 rounded-2xl bg-amber-950/90 border border-amber-500/40 text-amber-100 text-xs leading-relaxed">
                Este club está pausado temporalmente para nuevas visitas. Tus {units.plural} y premios acumulados siguen respaldados.
              </div>
            )}

            {/* PREMIOS DESBLOQUEADOS LISTOS PARA CANJEAR (Arriba para que no se pierdan) */}
            {Array.isArray(member.pendingRewards) && member.pendingRewards.length > 0 && (
              <div className="rounded-2xl border-2 border-[#F2DC4E] bg-[#F2DC4E] text-[#151E28] p-5 space-y-3 shadow-xl">
                <div className="flex items-center gap-2 font-extrabold text-xs uppercase tracking-wider">
                  <FaTicketAlt />
                  <span>
                    {member.pendingRewards.length === 1
                      ? "Tienes 1 premio listo para canjear"
                      : `Tienes ${member.pendingRewards.length} premios listos para canjear`}
                  </span>
                </div>
                {member.pendingRewards.map((rw: any, i: number) => (
                  <div
                    key={i}
                    className="bg-[#151E28] text-white rounded-xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold truncate">{rw.rewardTitle}</p>
                      <p className="text-xs font-mono font-bold text-[#F2DC4E] mt-0.5">
                        Código: {rw.code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRewardCode(rw.code);
                        setSelectedRewardTitle(rw.rewardTitle || config?.rewardTitle || "");
                        setPinInput("");
                        setShowRedeemPinForm(false);
                        setActiveModal("redeem");
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#F2DC4E] hover:bg-[#F7E56C] text-[#151E28] font-extrabold text-xs shrink-0 transition-colors cursor-pointer"
                    >
                      Canjear →
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* TARJETA VISUAL DE SELLOS */}
            <div className="rounded-2xl p-6 shadow-2xl border border-white/15 bg-[#18212C] space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-stone-400">Socio/a</p>
                  <h2 className="text-lg font-extrabold text-white truncate">{member.name}</h2>
                  <p className="font-mono text-xs text-stone-400">
                    {formatDisplayPhone(member.cleanPhone || member.phone || "")}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span
                    className="inline-block px-3 py-1 rounded-xl font-mono text-sm font-black text-white"
                    style={{ backgroundColor: brandColor }}
                  >
                    {currentStamps} / {goal}
                  </span>
                  <p className="text-[11px] text-stone-400 mt-1">
                    {config.mode === "amount" ? "Puntos" : "Visitas"}
                  </p>
                </div>
              </div>

              {/* Próximo Premio Meta */}
              <div className="border-t border-white/10 pt-4 flex items-center gap-3">
                {nextTier.rewardProductImage || config.rewardProductImage ? (
                  <img
                    src={nextTier.rewardProductImage || config.rewardProductImage}
                    alt={nextTier.rewardTitle}
                    className="w-12 h-12 rounded-xl object-cover shrink-0 border border-white/15 bg-[#11161D]"
                  />
                ) : (
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-base shrink-0 text-white"
                    style={{ backgroundColor: brandColor }}
                  >
                    <FaGift />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-[#F2DC4E]">
                    {rewardTiers.length > 1
                      ? `Próximo premio (${nextTier.goal} ${units.plural})`
                      : "Premio al completar"}
                  </p>
                  <p className="text-sm font-extrabold text-white truncate">
                    {nextTier.rewardTitle}
                  </p>
                  <p className="text-xs text-stone-400">
                    {remaining === 0
                      ? "¡Meta lista! Canjea tu premio arriba."
                      : `Te ${remaining === 1 ? `falta 1 ${units.singular}` : `faltan ${remaining} ${units.plural}`}.`}
                  </p>
                </div>
              </div>

              {/* Grilla de Sellos (<= 12) o Barra de Progreso */}
              {goal <= 12 ? (
                <div className="grid grid-cols-4 gap-2.5 pt-1">
                  {Array.from({ length: goal }).map((_, idx) => {
                    const slotNumber = idx + 1;
                    const isFilled = idx < currentStamps;
                    const isMilestone = tierGoalSet.has(slotNumber);
                    return (
                      <div
                        key={idx}
                        className={`aspect-square rounded-xl flex flex-col items-center justify-center border-2 transition-colors ${
                          isFilled
                            ? "border-[#F2DC4E] bg-[#1EA866] text-white"
                            : isMilestone
                            ? "border-[#F2DC4E]/45 bg-[#11161D] text-[#F2DC4E]"
                            : "border-white/12 bg-[#11161D] text-stone-500"
                        }`}
                      >
                        <span className="text-lg">
                          {isFilled ? (
                            <StampIcon icon={config.stampIcon} />
                          ) : isMilestone ? (
                            <FaGift className="text-[#F2DC4E]" />
                          ) : (
                            <span className="font-mono text-sm font-bold">{slotNumber}</span>
                          )}
                        </span>
                        <span className="text-[10px] font-bold mt-1 opacity-85">
                          {isFilled ? "Listo" : isMilestone ? "Premio" : `${units.stampNoun} ${slotNumber}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="w-full h-3 bg-[#11161D] rounded-full overflow-hidden border border-white/10">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{ width: `${progressPct}%`, backgroundColor: brandColor }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-stone-400">
                      {currentStamps} de {maxGoal} {units.plural}
                    </span>
                    <span className="font-bold text-[#F2DC4E]">{progressPct}%</span>
                  </div>
                </div>
              )}

              {/* Ruta de escalas (cuando hay 2 o más premios) */}
              {rewardTiers.length > 1 && (
                <div className="border-t border-white/10 pt-4 space-y-2">
                  <p className="text-[11px] font-bold text-stone-400">Escalas del ciclo</p>
                  <div className="space-y-1.5">
                    {rewardTiers.map((tier) => {
                      const isDone =
                        unlockedTierGoals.includes(tier.goal) || currentStamps >= tier.goal;
                      const isCurrentTarget = !isDone && nextTier.goal === tier.goal;
                      return (
                        <div
                          key={tier.id}
                          className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs border ${
                            isDone
                              ? "border-[#1EA866]/40 bg-[#1EA866]/12 text-emerald-100"
                              : isCurrentTarget
                              ? "border-[#F2DC4E]/45 bg-[#F2DC4E]/10 text-white"
                              : "border-white/10 bg-[#11161D] text-stone-400"
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-bold block truncate">{tier.rewardTitle}</span>
                            {tier.rewardDescription && (
                              <span className="text-[11px] opacity-75 block truncate">
                                {tier.rewardDescription}
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[11px] font-bold shrink-0">
                            {isDone
                              ? "✓ Logrado"
                              : `${tier.goal} ${tier.goal === 1 ? units.singular : units.plural}`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {nextTier.rewardDescription && rewardTiers.length === 1 && (
                <p className="text-xs text-stone-400 text-center">
                  {nextTier.rewardDescription}
                </p>
              )}
            </div>

            {/* CÓMO SUMAR EN CAJA: 1 ACCIÓN PRINCIPAL CLARA + ALTERNATIVAS SECUNDARIAS */}
            {clubEnabled && (
              <div className="bg-[#18212C] border border-white/12 rounded-2xl p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold text-white">
                    ¿Estás pagando en el local?
                  </h3>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Dicta tu número{" "}
                    <strong className="font-mono text-stone-200">
                      {formatDisplayPhone(member.cleanPhone || member.phone || "")}
                    </strong>{" "}
                    o muestra tu QR al cajero para sumar al instante.
                  </p>
                </div>

                {/* Acción primaria: Mostrar QR + Teléfono grande (cero fricción, sin soltar el celular) */}
                <button
                  type="button"
                  onClick={() => setActiveModal("my_qr")}
                  className="w-full py-3.5 px-4 rounded-xl font-extrabold text-sm text-white flex items-center justify-between shadow-md transition-opacity hover:opacity-95 cursor-pointer"
                  style={{ backgroundColor: brandColor }}
                >
                  <span className="flex items-center gap-2.5">
                    <FaQrcode className="text-base" />
                    <span>Mostrar mi QR de socio en caja</span>
                  </span>
                  <span>→</span>
                </button>

                {/* Alternativas secundarias (solo si están activas para este comercio) */}
                {(config.allowReceiptOcr !== false || config.allowPinValidation !== false) && (
                  <div className="pt-3 border-t border-white/10 space-y-2">
                    <p className="text-[11px] font-semibold text-stone-400">
                      Otras opciones disponibles en este local
                    </p>

                    <div className="grid grid-cols-1 gap-2">
                      {config.allowReceiptOcr !== false && (
                        <label className="w-full py-3 px-3.5 rounded-xl font-bold text-xs bg-[#11161D] hover:bg-white/5 text-stone-200 border border-white/12 flex items-center justify-between transition-colors cursor-pointer">
                          <span className="flex items-center gap-2.5">
                            {validating ? (
                              <FaSpinner className="animate-spin text-[#F2DC4E] text-sm" />
                            ) : (
                              <FaCamera className="text-[#F2DC4E] text-sm" />
                            )}
                            <span>
                              {validating
                                ? "Verificando boleta con nuestros agentes..."
                                : "Subir foto de mi boleta"}
                            </span>
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={handleReceiptUpload}
                            disabled={validating}
                            className="hidden"
                          />
                          <span className="text-stone-400">→</span>
                        </label>
                      )}

                      {config.allowPinValidation !== false && (
                        <button
                          type="button"
                          onClick={() => {
                            setPinInput("");
                            setActiveModal("pin");
                          }}
                          className="w-full py-3 px-3.5 rounded-xl font-bold text-xs bg-[#11161D] hover:bg-white/5 text-stone-200 border border-white/12 flex items-center justify-between transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <FaKey className="text-stone-400 text-sm" />
                            <span>Validar con PIN del cajero en esta pantalla</span>
                          </span>
                          <span className="text-stone-400">→</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* BONO EXTRA POR SEGUIR EN INSTAGRAM (Limpio, sin gradiente neón) */}
            {clubEnabled && config.instagramBonus && !member.instagramBonusClaimed && (
              <div className="bg-[#18212C] border border-[#F2DC4E]/35 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#F2DC4E]/15 text-[#F2DC4E] flex items-center justify-center text-lg shrink-0">
                    <FaInstagram />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white">
                      Gana +1 {units.stampNoun} gratis
                    </p>
                    <p className="text-xs text-stone-400">
                      Sigue nuestro Instagram y súmalo ahora.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleInstagramBonus}
                  disabled={validating}
                  className="px-3.5 py-2 rounded-xl bg-[#F2DC4E] hover:bg-[#F7E56C] text-[#151E28] font-extrabold text-xs shrink-0 transition-colors cursor-pointer"
                >
                  Seguir +1
                </button>
              </div>
            )}

            {/* HISTORIAL RECIENTE */}
            {transactions.length > 0 && (
              <div className="bg-[#18212C] border border-white/10 rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-stone-400">
                  <FaHistory />
                  <span>Últimos movimientos</span>
                </div>
                <div className="divide-y divide-white/8">
                  {transactions.slice(0, 5).map((tx: any) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between text-xs py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="pr-3">
                        <p className="font-semibold text-stone-200">{tx.note}</p>
                        <p className="text-[11px] text-stone-500">
                          {tx.createdAt ? new Date(tx.createdAt).toLocaleDateString("es-CL") : ""}
                        </p>
                      </div>
                      <span
                        className={`font-mono font-bold shrink-0 ${
                          tx.type === "redeem"
                            ? "text-[#F2DC4E]"
                            : tx.stampsAdded < 0
                            ? "text-rose-400"
                            : "text-[#6EBF8B]"
                        }`}
                      >
                        {tx.type === "redeem"
                          ? "Canjeado"
                          : tx.stampsAdded > 0
                          ? `+${tx.stampsAdded}`
                          : `${tx.stampsAdded}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* DATOS DEL LOCAL + GUARDAR EN PANTALLA DE INICIO */}
            <div className="bg-[#18212C]/70 border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#F2DC4E]">
                  Guarda tu tarjeta sin instalar apps
                </p>
                <p className="text-xs text-stone-300 leading-relaxed">
                  En iPhone toca <strong>Compartir → Agregar a inicio</strong>. En Android toca{" "}
                  <strong>Menú (⋮) → Agregar a pantalla principal</strong>.
                </p>
              </div>
              {(business.address || business.whatsapp || business.instagramUsername) && (
                <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center gap-2 text-xs">
                  {business.address && (
                    <span className="text-stone-400 mr-auto truncate">{business.address}</span>
                  )}
                  {business.whatsapp && (
                    <a
                      href={`https://wa.me/${String(business.whatsapp).replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold"
                    >
                      <FaWhatsapp /> WhatsApp
                    </a>
                  )}
                  {business.instagramUsername && (
                    <a
                      href={`https://instagram.com/${String(business.instagramUsername)
                        .replace(/^@/, "")
                        .replace(/https?:\/\/(www\.)?instagram\.com\//i, "")
                        .replace(/\/$/, "")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 border border-white/15 text-stone-200 font-bold"
                    >
                      <FaInstagram /> Instagram
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 text-xs text-stone-500 hover:text-stone-300 transition-colors cursor-pointer"
              >
                <FaSignOutAlt />
                <span>Cambiar número de teléfono</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* MODAL: MI QR PERSONAL + TELÉFONO GRANDE PARA CAJA */}
      {activeModal === "my_qr" && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#18212C] border border-white/15 rounded-2xl p-6 max-w-sm w-full text-center space-y-4">
            <div>
              <h3 className="text-lg font-extrabold text-white">Muestra esto en caja</h3>
              <p className="text-xs text-stone-400 mt-1">
                El cajero puede escanear tu QR o escribir tu número en su terminal.
              </p>
            </div>

            {memberQrUrl && (
              <div className="bg-white p-4 rounded-2xl inline-block mx-auto shadow-lg">
                <img src={memberQrUrl} alt="QR Socio" className="w-48 h-48" />
              </div>
            )}

            <div className="rounded-xl bg-[#11161D] border border-white/12 py-3 px-4">
              <p className="text-[11px] text-stone-400">Tu número de socio</p>
              <p className="font-mono text-lg font-black text-[#F2DC4E] tracking-wide mt-0.5">
                {formatDisplayPhone(member?.cleanPhone || member?.phone || "")}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setActiveModal("none")}
              className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* MODAL: CANJEAR PREMIO (Código gigante + QR primero; PIN colapsable como alternativa) */}
      {activeModal === "redeem" && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#18212C] border-2 border-[#F2DC4E] rounded-2xl p-6 max-w-sm w-full space-y-4 my-6">
            <div className="text-center space-y-1.5">
              <p className="text-xs font-bold text-[#F2DC4E]">Premio listo para cobrar</p>
              <h3 className="text-lg font-extrabold text-white">
                {selectedRewardTitle || config.rewardTitle}
              </h3>
              <div className="mt-2 rounded-xl bg-[#11161D] border border-[#F2DC4E]/40 py-3 px-4">
                <p className="text-[11px] text-stone-400">Código de canje</p>
                <p className="font-mono text-2xl font-black text-[#F2DC4E] tracking-widest mt-0.5">
                  {selectedRewardCode}
                </p>
              </div>
              <p className="text-xs text-stone-400 pt-1">
                Díctale este código al cajero o muéstrale tu QR para validar la entrega.
              </p>
            </div>

            {memberQrUrl && !showRedeemPinForm && (
              <div className="flex justify-center">
                <div className="bg-white p-3 rounded-xl">
                  <img src={memberQrUrl} alt="QR de canje" className="w-36 h-36" />
                </div>
              </div>
            )}

            {!showRedeemPinForm ? (
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowRedeemPinForm(true)}
                  className="w-full py-2.5 rounded-xl border border-white/15 bg-[#11161D] hover:bg-white/5 text-stone-300 text-xs font-bold transition-colors cursor-pointer"
                >
                  ¿El cajero valida con PIN en tu celular?
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal("none")}
                  className="w-full py-3 rounded-xl bg-[#F2DC4E] hover:bg-[#F7E56C] text-[#151E28] text-xs font-extrabold transition-colors cursor-pointer"
                >
                  Listo, cerrar
                </button>
              </div>
            ) : (
              <form onSubmit={handleRedeemReward} className="space-y-3 pt-2 border-t border-white/10">
                <label className="block text-xs font-bold text-stone-300 text-center">
                  PIN del cajero para confirmar canje
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  placeholder="••••"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  className="w-full bg-[#11161D] border border-white/20 rounded-xl px-4 py-3 text-center text-xl tracking-[0.4em] font-black text-white outline-none"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRedeemPinForm(false)}
                    className="flex-1 py-3 rounded-xl bg-white/10 text-stone-200 text-xs font-bold cursor-pointer"
                  >
                    Volver
                  </button>
                  <button
                    type="submit"
                    disabled={validating}
                    className="flex-1 py-3 rounded-xl bg-[#F2DC4E] text-[#151E28] text-xs font-extrabold cursor-pointer"
                  >
                    {validating ? "Validando..." : "Confirmar canje"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL: VALIDAR CON PIN DE CAJERO EN PANTALLA DEL CLIENTE */}
      {activeModal === "pin" && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#18212C] border border-white/15 rounded-2xl p-6 max-w-sm w-full space-y-4">
            <h3 className="text-lg font-extrabold text-white text-center">
              Validación con PIN en mostrador
            </h3>
            <p className="text-xs text-stone-400 text-center">
              Pídele al cajero que ingrese su PIN para acreditar tu {units.singular}.
            </p>
            {config.mode === "amount" && (
              <p className="text-xs font-bold text-[#F2DC4E] text-center bg-[#F2DC4E]/10 border border-[#F2DC4E]/25 rounded-xl px-3 py-1.5">
                1 punto por cada ${(Number(config.amountPerPoint) || 1000).toLocaleString("es-CL")} de compra
              </p>
            )}
            <form onSubmit={handleValidatePin} className="space-y-3">
              {(config.mode === "amount" || (Number(config.minPurchaseAmount) || 0) > 0) && (
                <div>
                  <label className="block text-xs font-bold text-stone-300 mb-1">
                    Monto de compra ($ CLP)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="Ej: 8500"
                    value={purchaseAmountInput}
                    onChange={(e) => setPurchaseAmountInput(e.target.value)}
                    className="w-full bg-[#11161D] border border-white/15 rounded-xl px-4 py-2.5 text-sm font-bold text-white outline-none"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-stone-300 mb-1">
                  PIN del cajero
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  required
                  placeholder="••••"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  className="w-full bg-[#11161D] border border-white/20 rounded-xl px-4 py-3 text-center text-2xl tracking-[0.5em] font-black text-white outline-none"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveModal("none")}
                  className="flex-1 py-3 rounded-xl bg-white/10 text-stone-200 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={validating}
                  className="flex-1 py-3 rounded-xl text-white text-xs font-extrabold cursor-pointer"
                  style={{ backgroundColor: brandColor }}
                >
                  {validating ? "Validando..." : "Confirmar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PublicFidelizaClientPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#11161D] text-white flex items-center justify-center text-sm font-bold">
          Cargando tarjeta digital...
        </div>
      }
    >
      <PublicFidelizaClientContent />
    </Suspense>
  );
}
