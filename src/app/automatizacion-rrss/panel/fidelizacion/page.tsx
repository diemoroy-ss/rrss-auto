"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { auth } from "../../../../lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import {
  useProfile,
  DEFAULT_FIDELIZACION_CONFIG,
  computeShortMerchantCode,
  type FidelizacionConfig,
  type CatalogoItem,
} from "../../../../contexts/ProfileContext";
import {
  resolveMemberStamps,
  getLoyaltyUnitLabels,
  classifyMemberSegments,
  buildMembersCsv,
  clampGoalForMode,
  getMaxGoalForMode,
  resolveRewardTiers,
  type CrmSegmentKey,
  type FidelizacionRewardTier,
} from "../../../../lib/fideliza-helpers";
import FidelizaLogo from "../../../../components/FidelizaLogo";
import {
  FaGift,
  FaQrcode,
  FaUsers,
  FaCog,
  FaCopy,
  FaCheck,
  FaDownload,
  FaPrint,
  FaExternalLinkAlt,
  FaWhatsapp,
  FaInstagram,
  FaLock,
  FaReceipt,
  FaPlus,
  FaTrophy,
  FaCashRegister,
  FaRocket,
  FaToggleOn,
  FaToggleOff,
  FaSearch,
  FaCheckCircle,
  FaShieldAlt,
  FaSyncAlt,
} from "react-icons/fa";

const STAMP_ICONS = ["⭐", "☕", "🍔", "🍕", "🍣", "✂️", "💅", "🍺", "🛍️", "💎", "🔥", "🥐"];
const PRESET_COLORS = [
  { name: "Ámbar VIP", hex: "#f59e0b" },
  { name: "Esmeralda", hex: "#10b981" },
  { name: "Índigo", hex: "#6366f1" },
  { name: "Rosa Coral", hex: "#f43f5e" },
  { name: "Violeta", hex: "#8b5cf6" },
  { name: "Cian", hex: "#06b6d4" },
];

export default function FidelizacionPanelPage() {
  const router = useRouter();
  const { activeProfile, updateActiveProfile } = useProfile();

  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<"config" | "kit" | "crm">("config");

  // Config state
  const [enabled, setEnabled] = useState<boolean>(false);
  const [config, setConfig] = useState<FidelizacionConfig>(DEFAULT_FIDELIZACION_CONFIG);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  // Catalog items for reward linking
  const [catalogItems, setCatalogItems] = useState<CatalogoItem[]>([]);

  // QR & Links
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copiedClub, setCopiedClub] = useState(false);
  const [copiedCaja, setCopiedCaja] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [iframeKey, setIframeKey] = useState(1);

  // CRM Members state
  const [members, setMembers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [segmentFilter, setSegmentFilter] = useState<CrmSegmentKey>("all");
  const [crmPurchaseAmount, setCrmPurchaseAmount] = useState("");
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [remindingId, setRemindingId] = useState<string | null>(null);
  const [testingWa, setTestingWa] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return () => unsub();
  }, []);

  // Sync profile config when activeProfile changes
  useEffect(() => {
    if (!activeProfile) return;
    setEnabled(activeProfile.fidelizacionEnabled === true);
    const merged: FidelizacionConfig = {
      ...DEFAULT_FIDELIZACION_CONFIG,
      whatsappSenderPhone:
        activeProfile.fidelizacionConfig?.whatsappSenderPhone ||
        activeProfile.whatsapp ||
        activeProfile.phone ||
        "",
      ...(activeProfile.fidelizacionConfig || {}),
    };
    const tiers = resolveRewardTiers(merged);
    setConfig({
      ...merged,
      rewardTiers: tiers,
    });
  }, [activeProfile]);

  const profileId = activeProfile?.id || "default";

  const clubIdentifier = useMemo(() => {
    if (!user?.uid) return "";
    return `${user.uid}___${profileId}`;
  }, [user?.uid, profileId]);

  const shortMerchantCode = useMemo(() => {
    if (!user?.uid) return "";
    return config.merchantCode || computeShortMerchantCode(user.uid, profileId);
  }, [user?.uid, profileId, config.merchantCode]);

  const publicClubUrl = useMemo(() => {
    if (!clubIdentifier) return "";
    if (typeof window !== "undefined" && window.location.hostname === "localhost") {
      return `${window.location.origin}/fideliza/${clubIdentifier}`;
    }
    return `https://fideliza.socialpilot.cl/${clubIdentifier}`;
  }, [clubIdentifier]);

  const previewClubUrl = useMemo(() => {
    if (!clubIdentifier) return "";
    const origin = typeof window !== "undefined" ? window.location.origin : "https://socialpilot.cl";
    return `${origin}/fideliza/${clubIdentifier}`;
  }, [clubIdentifier]);

  const cashierUrl = useMemo(() => {
    if (!shortMerchantCode) return "";
    if (typeof window !== "undefined" && window.location.hostname === "localhost") {
      return `${window.location.origin}/fideliza/caja?id=${encodeURIComponent(shortMerchantCode)}`;
    }
    return `https://fideliza.socialpilot.cl/caja?id=${encodeURIComponent(shortMerchantCode)}`;
  }, [shortMerchantCode]);

  // Generate QR code
  useEffect(() => {
    if (!publicClubUrl) return;
    QRCode.toDataURL(publicClubUrl, {
      width: 900,
      margin: 2,
      errorCorrectionLevel: "H",
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error("Error generating Loyalty QR", err));
  }, [publicClubUrl]);

  // Load Catalog items so owner can pick a product as reward
  useEffect(() => {
    if (!user || !activeProfile?.id) return;
    (async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch(`/api/catalogo?profileId=${activeProfile.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        setCatalogItems(data.items || []);
      } catch (e) {
        console.error("Error loading catalog for loyalty", e);
      }
    })();
  }, [user, activeProfile?.id]);

  // Load CRM Members
  const loadMembers = async () => {
    if (!clubIdentifier || !config.cashierPin) return;
    setLoadingMembers(true);
    try {
      const res = await fetch(`/api/public/fideliza/${encodeURIComponent(clubIdentifier)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cashier_list_members",
          pin: config.cashierPin,
        }),
      });
      const data = await res.json();
      if (res.ok && data.members) {
        setMembers(data.members);
        setTransactions(data.transactions || []);
      }
    } catch (e) {
      console.error("Error loading loyalty members", e);
    } finally {
      setLoadingMembers(false);
    }
  };

  useEffect(() => {
    if (activeTab === "crm" && clubIdentifier) {
      loadMembers();
    }
  }, [activeTab, clubIdentifier]);

  const activeRewardTiers: FidelizacionRewardTier[] = useMemo(() => {
    if (Array.isArray(config.rewardTiers) && config.rewardTiers.length > 0) {
      return config.rewardTiers;
    }
    return resolveRewardTiers(config);
  }, [config]);

  const updateTierAt = (index: number, patch: Partial<FidelizacionRewardTier>) => {
    setConfig((prev) => {
      const base =
        Array.isArray(prev.rewardTiers) && prev.rewardTiers.length > 0
          ? [...prev.rewardTiers]
          : resolveRewardTiers(prev);
      base[index] = { ...base[index], ...patch };
      const sortedMax = [...base].sort((a, b) => (Number(a.goal) || 0) - (Number(b.goal) || 0));
      const topTier = sortedMax[sortedMax.length - 1];
      return {
        ...prev,
        rewardTiers: base,
        targetGoal: Number(topTier?.goal) || prev.targetGoal,
        rewardTitle: topTier?.rewardTitle || prev.rewardTitle,
        rewardDescription: topTier?.rewardDescription ?? prev.rewardDescription,
        rewardCatalogItemId: topTier?.rewardCatalogItemId ?? prev.rewardCatalogItemId,
        rewardProductId: topTier?.rewardCatalogItemId ?? prev.rewardProductId,
        rewardProductImage: topTier?.rewardProductImage ?? prev.rewardProductImage,
      };
    });
  };

  const handleAddTier = () => {
    setConfig((prev) => {
      const base =
        Array.isArray(prev.rewardTiers) && prev.rewardTiers.length > 0
          ? [...prev.rewardTiers]
          : resolveRewardTiers(prev);
      if (base.length >= 5) return prev;
      const highestGoal = Math.max(...base.map((t) => Number(t.goal) || 0), 0);
      const step = prev.mode === "amount" ? 50 : 3;
      const nextGoal = clampGoalForMode(highestGoal + step, prev.mode);
      const newTier: FidelizacionRewardTier = {
        id: `tier-${Date.now()}`,
        goal: nextGoal,
        rewardTitle: "",
        rewardDescription: "",
      };
      return {
        ...prev,
        rewardTiers: [...base, newTier],
      };
    });
  };

  const handleRemoveTier = (index: number) => {
    setConfig((prev) => {
      const base =
        Array.isArray(prev.rewardTiers) && prev.rewardTiers.length > 0
          ? [...prev.rewardTiers]
          : resolveRewardTiers(prev);
      if (base.length <= 1) return prev;
      const next = base.filter((_, idx) => idx !== index);
      const sorted = [...next].sort((a, b) => (Number(a.goal) || 0) - (Number(b.goal) || 0));
      const top = sorted[sorted.length - 1];
      return {
        ...prev,
        rewardTiers: next,
        targetGoal: Number(top?.goal) || prev.targetGoal,
        rewardTitle: top?.rewardTitle || prev.rewardTitle,
        rewardDescription: top?.rewardDescription ?? "",
        rewardCatalogItemId: top?.rewardCatalogItemId ?? "",
        rewardProductId: top?.rewardCatalogItemId ?? "",
        rewardProductImage: top?.rewardProductImage ?? "",
      };
    });
  };

  const handleSelectCatalogRewardForTier = (index: number, catalogItemId: string) => {
    if (!catalogItemId) {
      updateTierAt(index, {
        rewardCatalogItemId: "",
        rewardProductImage: "",
      });
      return;
    }
    const found = catalogItems.find((i) => i.id === catalogItemId);
    if (found) {
      updateTierAt(index, {
        rewardCatalogItemId: found.id,
        rewardProductImage: found.imageUrl || "",
        rewardTitle: `${found.name} ¡Gratis!`,
        rewardDescription:
          found.description || `Canjea tu ${found.name} sin costo al alcanzar esta escala.`,
      });
    }
  };

  const handleSaveConfig = async (overrideEnabled?: boolean) => {
    const nextEnabled = typeof overrideEnabled === "boolean" ? overrideEnabled : enabled;
    setSaving(true);
    setStatusMsg("");
    try {
      const cleanPin = String(config.cashierPin || "1234").replace(/\D/g, "").slice(0, 6) || "1234";
      const safeAmountPerPoint = Math.max(100, Number(config.amountPerPoint) || 1000);

      // Normalizar y ordenar escalas de premios (sin tope artificial de 30 en modo monto)
      const normalizedTiers = activeRewardTiers
        .map((t, idx) => ({
          id: t.id || `tier-${idx + 1}`,
          goal: clampGoalForMode(Number(t.goal) || 5, config.mode),
          rewardTitle: String(t.rewardTitle || "").trim() || `Premio Escala ${idx + 1}`,
          rewardDescription: String(t.rewardDescription || "").trim(),
          rewardCatalogItemId: t.rewardCatalogItemId || "",
          rewardProductImage: t.rewardProductImage || "",
        }))
        .sort((a, b) => a.goal - b.goal);

      // Deduplicar metas repetidas manteniendo la última editada
      const uniqueByGoal = new Map<number, FidelizacionRewardTier>();
      for (const t of normalizedTiers) {
        uniqueByGoal.set(t.goal, t);
      }
      const finalTiers = Array.from(uniqueByGoal.values()).sort((a, b) => a.goal - b.goal);
      const topTier = finalTiers[finalTiers.length - 1];

      const updatedConfig: FidelizacionConfig = {
        ...config,
        cashierPin: cleanPin,
        targetGoal: topTier ? topTier.goal : clampGoalForMode(config.targetGoal, config.mode),
        rewardTitle: topTier?.rewardTitle || config.rewardTitle || "Premio Exclusivo",
        rewardDescription: topTier?.rewardDescription ?? config.rewardDescription ?? "",
        rewardCatalogItemId: topTier?.rewardCatalogItemId || "",
        rewardProductId: topTier?.rewardCatalogItemId || "",
        rewardProductImage: topTier?.rewardProductImage || "",
        rewardTiers: finalTiers,
        minPurchaseAmount: Math.max(0, Number(config.minPurchaseAmount) || 0),
        amountPerPoint: safeAmountPerPoint,
      };

      await updateActiveProfile({
        fidelizacionEnabled: nextEnabled,
        fidelizacionConfig: updatedConfig,
      });

      setEnabled(nextEnabled);
      setConfig(updatedConfig);
      setIframeKey((k) => k + 1);
      setStatusMsg("¡Configuración de Fidelización guardada y activa!");
      setTimeout(() => setStatusMsg(""), 3500);
    } catch (e) {
      console.error("Error saving loyalty config", e);
      setStatusMsg("Error al guardar los cambios.");
    } finally {
      setSaving(false);
    }
  };

  const handleManualStamp = async (member: any) => {
    if (!clubIdentifier) return;
    setActionLoadingId(member.id);
    try {
      const amountVal = Number(crmPurchaseAmount) || 0;
      const res = await fetch(`/api/public/fideliza/${encodeURIComponent(clubIdentifier)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "validate_pin",
          memberId: member.id,
          pin: config.cashierPin,
          purchaseAmount: amountVal,
          bypassCooldown: true,
          fromCashier: true,
          bypassMinPurchase: !amountVal && config.mode !== "amount",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al sumar sello");
      setCrmPurchaseAmount("");
      await loadMembers();
      setStatusMsg(
        `${config.mode === "amount" ? "Puntos acreditados" : "Sello acreditado"} a ${member.name} (+WhatsApp enviado)`
      );
      setTimeout(() => setStatusMsg(""), 3500);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleManualAdjust = async (member: any, delta: number) => {
    if (!clubIdentifier) return;
    const units = getLoyaltyUnitLabels(config.mode);
    if (
      delta < 0 &&
      !window.confirm(`¿Confirmas restar ${Math.abs(delta)} ${units.stampNoun} a ${member.name}?`)
    ) {
      return;
    }
    setActionLoadingId(member.id);
    try {
      const res = await fetch(`/api/public/fideliza/${encodeURIComponent(clubIdentifier)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cashier_adjust_stamps",
          memberId: member.id,
          pin: config.cashierPin,
          delta,
          reason: "Ajuste manual desde panel CRM",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al ajustar sellos");
      await loadMembers();
      setStatusMsg(`Ajuste (${delta > 0 ? `+${delta}` : delta}) aplicado a ${member.name}`);
      setTimeout(() => setStatusMsg(""), 3500);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleSendReminder = async (member: any) => {
    if (!clubIdentifier) return;
    setRemindingId(member.id);
    try {
      const res = await fetch(`/api/public/fideliza/${encodeURIComponent(clubIdentifier)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_whatsapp_reminder",
          memberId: member.id,
          pin: config.cashierPin,
          segment: segmentFilter,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo enviar recordatorio por WhatsApp");
      await loadMembers();
      setStatusMsg(`Recordatorio WhatsApp enviado a ${member.name}`);
      setTimeout(() => setStatusMsg(""), 3500);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setRemindingId(null);
    }
  };

  const handleManualRedeem = async (member: any, rewardCode: string) => {
    if (!clubIdentifier) return;
    setActionLoadingId(member.id);
    try {
      const res = await fetch(`/api/public/fideliza/${encodeURIComponent(clubIdentifier)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cashier_redeem_reward",
          memberId: member.id,
          pin: config.cashierPin,
          rewardCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al canjear premio");
      await loadMembers();
      setStatusMsg(`Premio ${rewardCode} canjeado para ${member.name}`);
      setTimeout(() => setStatusMsg(""), 3500);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handlePromoteOnSocialMedia = () => {
    const businessName = activeProfile?.name || "nuestro local";
    const ideaPrompt = `Lanzamiento oficial de nuestro ${config.programName} en ${businessName}. Por cada ${config.targetGoal} visitas te regalamos: ${config.rewardTitle}. ${
      config.welcomeBonus ? "Además, recibe tu primer sello gratis sólo por registrarte hoy escaneando nuestro código QR en el local o desde el link en nuestra biografía." : ""
    }`;
    router.push(`/automatizacion-rrss/panel/crear?idea=${encodeURIComponent(ideaPrompt)}`);
  };

  const handleTestWhatsApp = async () => {
    if (!clubIdentifier) return;
    if (!config.whatsappSenderPhone?.trim()) {
      alert("Por favor ingresa primero el número de teléfono WhatsApp en el campo de configuración.");
      return;
    }
    setTestingWa(true);
    try {
      await handleSaveConfig();
      const res = await fetch(`/api/public/fideliza/${encodeURIComponent(clubIdentifier)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test_whatsapp",
          pin: config.cashierPin,
          testPhone: config.whatsappSenderPhone,
          whatsappSenderPhone: config.whatsappSenderPhone,
          evolutionInstanceName: config.evolutionInstanceName,
          evolutionApiKey: config.evolutionApiKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al enviar prueba de WhatsApp");
      setStatusMsg(`¡Mensaje de prueba enviado con éxito por Evolution API al ${config.whatsappSenderPhone}!`);
      setTimeout(() => setStatusMsg(""), 4500);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setTestingWa(false);
    }
  };

  const downloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    const cleanName = (activeProfile?.name || "mi-negocio").toLowerCase().replace(/[^a-z0-9]/g, "-");
    a.download = `qr-club-fidelizacion-${cleanName}.png`;
    a.click();
  };

  // CRM Metrics
  const crmStats = useMemo(() => {
    const totalMembers = members.length;
    const totalVisits = members.reduce((acc, m) => acc + (Number(m.totalVisits) || 0), 0);
    const totalRedeemed = members.reduce((acc, m) => acc + (Number(m.rewardsRedeemed) || 0), 0);
    const totalPending = members.reduce(
      (acc, m) => acc + (Array.isArray(m.pendingRewards) ? m.pendingRewards.length : 0),
      0
    );
    const totalSpent = members.reduce((acc, m) => acc + (Number(m.totalSpent) || 0), 0);
    return { totalMembers, totalVisits, totalRedeemed, totalPending, totalSpent };
  }, [members]);

  const unitLabels = getLoyaltyUnitLabels(config.mode);

  const segmentCounts = useMemo(() => {
    const goal = Math.max(1, Number(config.targetGoal) || 5);
    const counts = {
      all: members.length,
      near_reward: 0,
      pending_reward: 0,
      inactive_21d: 0,
      vip: 0,
    };
    for (const m of members) {
      const seg = classifyMemberSegments(m, goal);
      if (seg.nearReward) counts.near_reward += 1;
      if (seg.hasPendingReward) counts.pending_reward += 1;
      if (seg.inactive21d) counts.inactive_21d += 1;
      if (seg.vip) counts.vip += 1;
    }
    return counts;
  }, [members, config.targetGoal]);

  const filteredMembers = useMemo(() => {
    const goal = Math.max(1, Number(config.targetGoal) || 5);
    return members.filter((m) => {
      if (segmentFilter !== "all") {
        const seg = classifyMemberSegments(m, goal);
        if (segmentFilter === "near_reward" && !seg.nearReward) return false;
        if (segmentFilter === "pending_reward" && !seg.hasPendingReward) return false;
        if (segmentFilter === "inactive_21d" && !seg.inactive21d) return false;
        if (segmentFilter === "vip" && !seg.vip) return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (m.name || "").toLowerCase().includes(q) ||
        (m.phone || "").toLowerCase().includes(q) ||
        (m.email || "").toLowerCase().includes(q)
      );
    });
  }, [members, searchQuery, segmentFilter, config.targetGoal]);

  const handleExportCsv = () => {
    if (filteredMembers.length === 0) return;
    const csv = buildMembersCsv(filteredMembers, config.targetGoal);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (activeProfile?.name || "fideliza")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "-");
    a.href = url;
    a.download = `clientes-fideliza-${slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-indigo-500/20 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-3">
              <FidelizaLogo height={38} width={180} priority />
              {shortMerchantCode && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(shortMerchantCode);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 2500);
                  }}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-300 text-xs font-black tracking-wide cursor-pointer transition-all"
                  title="Haz clic para copiar tu código de comercio para el Terminal de Caja"
                >
                  <span>Código de Comercio:</span>
                  <span className="font-mono text-white bg-slate-950/70 px-2 py-0.5 rounded-lg">
                    {shortMerchantCode}
                  </span>
                  {copiedCode ? <FaCheck className="text-emerald-400" /> : <FaCopy />}
                </button>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Club de Fidelización & Tarjeta de Sellos Digital
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              Transforma compradores ocasionales en clientes frecuentes sin instalar apps. Tus clientes suman sellos validando con PIN en caja o fotografiando su boleta con nuestros agentes de visión, y reciben alertas automáticas por WhatsApp.
            </p>
          </div>

          {/* Master Switch */}
          <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4 shrink-0">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Estado del Club</p>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    enabled ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
                  }`}
                />
                <span className="font-black text-sm text-white">
                  {enabled ? "Club Activo para Clientes" : "Club Inactivo"}
                </span>
              </div>
            </div>
            <button
              onClick={() => handleSaveConfig(!enabled)}
              disabled={saving}
              className={`px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 transition-all shadow-lg cursor-pointer ${
                enabled
                  ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                  : "bg-amber-500 hover:bg-amber-400 text-slate-950"
              }`}
            >
              {enabled ? <FaToggleOn className="text-lg" /> : <FaToggleOff className="text-lg" />}
              <span>{enabled ? "Activo (Desactivar)" : "Activar Club Ahora"}</span>
            </button>
          </div>
        </div>

        {/* Status Toast */}
        {statusMsg && (
          <div className="mt-4 bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
            <FaCheckCircle className="text-emerald-400 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 mt-6 pt-5 border-t border-white/10">
          <button
            onClick={() => setActiveTab("config")}
            className={`px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === "config"
                ? "bg-white text-slate-900 shadow-lg"
                : "bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white"
            }`}
          >
            <FaCog /> 1. Reglas, Premios y Seguridad
          </button>
          <button
            onClick={() => setActiveTab("kit")}
            className={`px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === "kit"
                ? "bg-white text-slate-900 shadow-lg"
                : "bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white"
            }`}
          >
            <FaQrcode /> 2. Kit QR, Terminal de Caja y Difusión
          </button>
          <button
            onClick={() => setActiveTab("crm")}
            className={`px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === "crm"
                ? "bg-white text-slate-900 shadow-lg"
                : "bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white"
            }`}
          >
            <FaUsers /> 3. Clientes Inscritos y Métricas ({members.length})
          </button>
        </div>
      </div>

      {/* ===================== TAB 1: CONFIGURACIÓN Y REGLAS ===================== */}
      {activeTab === "config" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:hidden">
          <div className="lg:col-span-7 space-y-6">
            {/* Bloque 1: Mecánica y Premio */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-5">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center text-lg">
                  🏆
                </div>
                <div>
                  <h2 className="font-black text-slate-900 text-base">Mecánica y Recompensa Principal</h2>
                  <p className="text-xs text-slate-500">Define cuántas visitas o compras necesita tu cliente y qué ganará.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nombre de tu Club</label>
                  <input
                    type="text"
                    value={config.programName}
                    onChange={(e) => setConfig({ ...config, programName: e.target.value })}
                    placeholder="Ej: Club VIP, Coffee Lovers..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tipo de Acumulación</label>
                  <select
                    value={config.mode}
                    onChange={(e) => setConfig({ ...config, mode: e.target.value as "visits" | "amount" })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
                  >
                    <option value="visits">Por Visitas / Compras (Sellos)</option>
                    <option value="amount">Por Monto Gastado (Puntos)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Compra Mínima para Sumar (CLP $)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={config.minPurchaseAmount || 0}
                    onChange={(e) => setConfig({ ...config, minPurchaseAmount: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Deja en 0 si cualquier compra suma {unitLabels.stampNoun}.
                  </p>
                </div>

                {config.mode === "amount" ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Pesos por cada 1 Punto (CLP $)
                    </label>
                    <input
                      type="number"
                      min={100}
                      step={100}
                      value={config.amountPerPoint || 1000}
                      onChange={(e) => setConfig({ ...config, amountPerPoint: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Ej: con ${(Number(config.amountPerPoint) || 1000).toLocaleString("es-CL")}, una compra de $15.000 suma{" "}
                      {Math.max(1, Math.floor(15000 / Math.max(100, Number(config.amountPerPoint) || 1000)))} pts.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex flex-col justify-center">
                    <span className="text-[11px] font-bold text-slate-700">
                      Ciclo actual: hasta {Math.max(...activeRewardTiers.map((t) => Number(t.goal) || 0), 1)} sellos
                    </span>
                    <span className="text-[11px] text-slate-500 mt-0.5">
                      Al alcanzar el último escalón el ciclo se reinicia automáticamente.
                    </span>
                  </div>
                )}
              </div>

              {/* Editor de Múltiples Escalas de Premios */}
              <div className="pt-2 border-t border-slate-100 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                      Escalas de Premios ({activeRewardTiers.length} / 5)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {config.mode === "amount"
                        ? "Define una o varias metas en puntos o en monto comprado ($ CLP). Sin tope de 30 puntos."
                        : "Puedes definir un premio único o varias metas progresivas (ej: 3 sellos = Café, 6 sellos = Torta)."}
                    </p>
                  </div>
                  {activeRewardTiers.length < 5 && (
                    <button
                      type="button"
                      onClick={handleAddTier}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-black transition-colors cursor-pointer"
                    >
                      <FaPlus className="text-[10px]" />
                      <span>Agregar escala</span>
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {activeRewardTiers.map((tier, idx) => {
                    const unitClp = Math.max(100, Number(config.amountPerPoint) || 1000);
                    const tierGoalNum = Math.max(1, Number(tier.goal) || 0);
                    const targetSpendClp = tierGoalNum * unitClp;

                    return (
                      <div
                        key={tier.id || idx}
                        className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-black text-slate-800">
                            <span className="w-5 h-5 rounded-md bg-slate-900 text-white text-[10px] flex items-center justify-center font-mono">
                              {idx + 1}
                            </span>
                            <span>
                              Escala {idx + 1}
                              {idx === activeRewardTiers.length - 1 && activeRewardTiers.length > 1
                                ? " (Meta final del ciclo)"
                                : ""}
                            </span>
                          </span>
                          {activeRewardTiers.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveTier(idx)}
                              className="text-[11px] font-bold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
                            >
                              Quitar escala
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              {config.mode === "visits"
                                ? "Meta de sellos (2 a 30)"
                                : "Meta de puntos (sin tope de 30)"}
                            </label>
                            <input
                              type="number"
                              min={2}
                              max={getMaxGoalForMode(config.mode)}
                              value={tier.goal}
                              onChange={(e) =>
                                updateTierAt(idx, { goal: Number(e.target.value) })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-black text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                          </div>

                          {config.mode === "amount" && (
                            <div>
                              <label className="block text-[11px] font-bold text-indigo-900 mb-1">
                                O define monto objetivo en compras ($ CLP)
                              </label>
                              <input
                                type="number"
                                min={unitClp * 2}
                                step={unitClp}
                                value={targetSpendClp}
                                onChange={(e) => {
                                  const clp = Number(e.target.value) || 0;
                                  const computedPoints = Math.max(2, Math.round(clp / unitClp));
                                  updateTierAt(idx, { goal: computedPoints });
                                }}
                                className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50/50 text-sm font-black text-indigo-950 focus:ring-2 focus:ring-indigo-500 outline-none"
                              />
                              <p className="text-[10px] text-indigo-700 mt-0.5 font-medium">
                                Equivale a ${targetSpendClp.toLocaleString("es-CL")} acumulados
                              </p>
                            </div>
                          )}
                        </div>

                        {catalogItems.length > 0 && (
                          <div>
                            <label className="block text-[11px] font-bold text-indigo-950 mb-1">
                              Elegir premio desde tu Catálogo Central (opcional)
                            </label>
                            <select
                              value={tier.rewardCatalogItemId || ""}
                              onChange={(e) =>
                                handleSelectCatalogRewardForTier(idx, e.target.value)
                              }
                              className="w-full px-3 py-2 rounded-xl border border-indigo-200 text-xs font-bold text-slate-800 bg-white outline-none"
                            >
                              <option value="">-- Escribir premio personalizado --</option>
                              {catalogItems.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.name} {item.price ? `($${item.price})` : ""}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Título del premio
                            </label>
                            <input
                              type="text"
                              value={tier.rewardTitle}
                              onChange={(e) =>
                                updateTierAt(idx, { rewardTitle: e.target.value })
                              }
                              placeholder={
                                idx === 0
                                  ? "Ej: Café de especialidad gratis"
                                  : "Ej: Torta + Café / Combo VIP gratis"
                              }
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Condiciones (opcional)
                            </label>
                            <input
                              type="text"
                              value={tier.rewardDescription || ""}
                              onChange={(e) =>
                                updateTierAt(idx, { rewardDescription: e.target.value })
                              }
                              placeholder="Ej: Válido presentando tu código en caja"
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bloque 2: Validación Anti-Fraude */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-5">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-lg">
                  <FaShieldAlt />
                </div>
                <div>
                  <h2 className="font-black text-slate-900 text-base">Seguridad y Validación Anti-Fraude</h2>
                  <p className="text-xs text-slate-500">
                    Controla cómo se aprueban los sellos para que nadie sume puntos falsos.
                  </p>
                </div>
              </div>

              {/* PIN de Cajero */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <FaLock className="text-amber-500" />
                      <span className="font-black text-sm text-slate-900">PIN Secreto de Cajero (Presencial)</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      El cajero ingresa este PIN en el celular del cliente o lo usa para entrar al Terminal de Caja (/fideliza/caja).
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="text"
                      maxLength={6}
                      value={config.cashierPin}
                      onChange={(e) =>
                        setConfig({ ...config, cashierPin: e.target.value.replace(/\D/g, "").slice(0, 6) })
                      }
                      className="w-28 text-center font-mono font-black text-lg tracking-widest px-3 py-2 rounded-xl border-2 border-amber-400 bg-white text-slate-900"
                      placeholder="1234"
                    />
                  </div>
                </div>
                {String(config.cashierPin || "").trim() === "1234" && (
                  <div className="px-3.5 py-2 rounded-xl bg-amber-100/80 border border-amber-300 text-amber-950 text-xs font-semibold flex items-center gap-2">
                    <span>⚠️</span>
                    <span>
                      Recomendado: cambia el PIN por defecto <strong>1234</strong> antes de imprimir o publicar tu código QR.
                    </span>
                  </div>
                )}
              </div>

              {/* Permitir PIN en celular del cliente */}
              <label className="flex items-start justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100/70 transition-colors">
                <div className="space-y-1">
                  <span className="font-black text-sm text-slate-900 block">
                    🔑 Permitir ingreso de PIN en el celular del cliente
                  </span>
                  <p className="text-xs text-slate-500">
                    Si lo desactivas, tus clientes solo podrán sumar desde tu Terminal de Caja (/fideliza/caja) o enviando foto de su boleta.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={config.allowPinValidation !== false}
                  onChange={(e) => setConfig({ ...config, allowPinValidation: e.target.checked })}
                  className="mt-1 w-5 h-5 accent-indigo-600 rounded cursor-pointer"
                />
              </label>

              {/* Boleta OCR */}
              <label className="flex items-start justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100/70 transition-colors">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <FaReceipt className="text-emerald-600" />
                    <span className="font-black text-sm text-slate-900">
                      Validación por Foto de Boleta / Voucher (Agentes de Visión)
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Ideal para delivery o alto flujo: el cliente sube foto de su boleta o voucher Transbank/Getnet. Nuestros agentes verifican monto, fecha y bloquean folios repetidos automáticamente.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={config.allowReceiptOcr}
                  onChange={(e) => setConfig({ ...config, allowReceiptOcr: e.target.checked })}
                  className="mt-1 w-5 h-5 accent-indigo-600 rounded cursor-pointer"
                />
              </label>

              {/* Max 1 por día */}
              <label className="flex items-start justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100/70 transition-colors">
                <div className="space-y-1">
                  <span className="font-black text-sm text-slate-900 block">
                    🛡️ Escudo Anti-Abuso: Máximo 1 sello por cliente al día
                  </span>
                  <p className="text-xs text-slate-500">
                    Evita que un cliente divida su compra en varias boletas el mismo día para llenar la tarjeta de golpe.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={config.maxOnePerDay}
                  onChange={(e) => setConfig({ ...config, maxOnePerDay: e.target.checked })}
                  className="mt-1 w-5 h-5 accent-indigo-600 rounded cursor-pointer"
                />
              </label>
            </div>

            {/* Bloque 2.5: Configuración WhatsApp & Evolution API */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-5">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center text-xl">
                    <FaWhatsapp />
                  </div>
                  <div>
                    <h2 className="font-black text-slate-900 text-base">
                      Teléfono WhatsApp y Conexión Evolution API
                    </h2>
                    <p className="text-xs text-slate-500">
                      Define el teléfono del negocio que se vinculará con Evolution API para enviar las alertas de sellos y premios.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    📱 Teléfono WhatsApp para Mensajes (Evolution API)
                  </label>
                  <input
                    type="tel"
                    value={config.whatsappSenderPhone || ""}
                    onChange={(e) => setConfig({ ...config, whatsappSenderPhone: e.target.value })}
                    placeholder="Ej: +56 9 8765 4321"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Número oficial del comercio para configurar en Evolution API y recibir consultas de socios.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ⚙️ Nombre de Instancia en Evolution API (Opcional)
                  </label>
                  <input
                    type="text"
                    value={config.evolutionInstanceName || ""}
                    onChange={(e) => setConfig({ ...config, evolutionInstanceName: e.target.value })}
                    placeholder="Por defecto: Santisoft (o nombre de instancia)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Déjalo vacío para usar la instancia central o escribe el nombre de la instancia propia del cliente.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                <div className="text-xs text-emerald-950">
                  <span className="font-black block">¿Quieres verificar que los mensajes salgan correctamente?</span>
                  <span className="text-emerald-700">
                    Envía un mensaje de prueba al teléfono configurado arriba usando Evolution API.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleTestWhatsApp}
                  disabled={testingWa || !config.whatsappSenderPhone}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-50 shadow-sm"
                >
                  <FaWhatsapp className="text-sm" />
                  <span>{testingWa ? "Enviando..." : "Probar Envío WhatsApp"}</span>
                </button>
              </div>
            </div>

            {/* Bloque 3: Aceleradores y Estilo */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-5">
              <h2 className="font-black text-slate-900 text-base">Bonos de Bienvenida y Personalización</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                  <div>
                    <span className="font-bold text-xs text-slate-900 block">🎁 +1 Sello de Bienvenida</span>
                    <span className="text-[11px] text-slate-500">Al registrarse por primera vez</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.welcomeBonus}
                    onChange={(e) => setConfig({ ...config, welcomeBonus: e.target.checked })}
                    className="w-4 h-4 accent-indigo-600"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                  <div>
                    <span className="font-bold text-xs text-slate-900 block">📸 +1 Sello por Seguir en IG</span>
                    <span className="text-[11px] text-slate-500">Convierte clientes en seguidores</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.instagramBonus}
                    onChange={(e) => setConfig({ ...config, instagramBonus: e.target.checked })}
                    className="w-4 h-4 accent-indigo-600"
                  />
                </label>
              </div>

              {/* Icono del sello */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">Ícono de tus Sellos</label>
                <div className="flex flex-wrap gap-2">
                  {STAMP_ICONS.map((icon) => (
                    <button
                      key={icon}
                      type="button"
                      onClick={() => setConfig({ ...config, stampIcon: icon })}
                      className={`w-10 h-10 rounded-xl text-lg flex items-center justify-center border transition-all cursor-pointer ${
                        config.stampIcon === icon
                          ? "border-indigo-600 bg-indigo-50 scale-110 shadow-sm"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>

              {/* Color */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">Color de la Tarjeta Digital</label>
                <div className="flex flex-wrap gap-2.5">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setConfig({ ...config, primaryColor: c.hex })}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 border transition-all cursor-pointer ${
                        config.primaryColor === c.hex
                          ? "border-slate-900 bg-slate-900 text-white shadow-sm"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: c.hex }} />
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => handleSaveConfig()}
                  disabled={saving}
                  className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-sm shadow-lg shadow-indigo-600/20 transition-all cursor-pointer disabled:opacity-50"
                >
                  {saving ? "Guardando cambios..." : "💾 Guardar Configuración del Club"}
                </button>
              </div>
            </div>
          </div>

          {/* Columna Derecha: Vista Previa Móvil */}
          <div className="lg:col-span-5">
            <div className="sticky top-6 bg-slate-900 rounded-3xl p-5 text-white border border-slate-800 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 block">
                    Simulador en Vivo
                  </span>
                  <h3 className="font-black text-sm">Así ven la tarjeta tus clientes</h3>
                </div>
                {publicClubUrl && (
                  <a
                    href={publicClubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5"
                  >
                    Abrir <FaExternalLinkAlt className="text-[10px]" />
                  </a>
                )}
              </div>

              <div className="rounded-2xl overflow-hidden border-4 border-slate-800 bg-slate-950 h-[560px]">
                {previewClubUrl ? (
                  <iframe
                    key={iframeKey}
                    src={previewClubUrl}
                    className="w-full h-full border-0"
                    title="Vista previa Fidelización"
                  />
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    Cargando vista previa...
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== TAB 2: KIT QR, CAJA Y DIFUSIÓN ===================== */}
      {activeTab === "kit" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
            {/* Tarjeta 1: Link y QR del Cliente */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-black">
                  📱 1. Para tus Clientes
                </span>
                <h3 className="font-black text-lg text-slate-900">Enlace de la Tarjeta Digital</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Pon este link en tu biografía de Instagram, envíalo por WhatsApp o imprímelo en el mostrador.
                </p>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700 break-all">
                  {publicClubUrl}
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(publicClubUrl);
                    setCopiedClub(true);
                    setTimeout(() => setCopiedClub(false), 2500);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  {copiedClub ? <FaCheck className="text-emerald-400" /> : <FaCopy />}
                  <span>{copiedClub ? "¡Link Copiado!" : "Copiar Link"}</span>
                </button>
                <a
                  href={publicClubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1.5"
                >
                  Ver <FaExternalLinkAlt />
                </a>
              </div>
            </div>

            {/* Tarjeta 2: Terminal de Caja para Empleados */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black">
                  <FaCashRegister /> 2. Para tu Personal / Cajero
                </span>
                <h3 className="font-black text-lg text-slate-900">Terminal de Caja Aislado</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Tus empleados pueden abrir el link directo o entrar a <strong className="text-slate-800">fideliza.socialpilot.cl/caja</strong> con estos datos:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-center">
                    <span className="block text-[10px] font-bold uppercase text-amber-700">Código Comercio</span>
                    <span className="font-mono font-black text-sm text-slate-900">{shortMerchantCode}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                    <span className="block text-[10px] font-bold uppercase text-emerald-700">PIN de Cajero</span>
                    <span className="font-mono font-black text-sm text-slate-900">{config.cashierPin}</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700 break-all">
                  {cashierUrl}
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(cashierUrl);
                    setCopiedCaja(true);
                    setTimeout(() => setCopiedCaja(false), 2500);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  {copiedCaja ? <FaCheck /> : <FaCopy />}
                  <span>{copiedCaja ? "¡Copiado!" : "Copiar Link de Caja"}</span>
                </button>
                <a
                  href={cashierUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1.5"
                >
                  Abrir Caja <FaExternalLinkAlt />
                </a>
              </div>
            </div>

            {/* Tarjeta 3: Promoción en Redes con Agentes */}
            <div className="bg-gradient-to-br from-indigo-900 to-slate-900 rounded-3xl p-6 text-white shadow-lg flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-black">
                  <FaRocket /> 3. Difusión Automática
                </span>
                <h3 className="font-black text-lg">Anuncia tu Club en Instagram y Facebook</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Nuestros agentes redactan y diseñan un post invitando a tus seguidores a registrarse en tu{" "}
                  <strong>{config.programName}</strong> para ganar su <strong>{config.rewardTitle}</strong>.
                </p>
              </div>
              <button
                onClick={handlePromoteOnSocialMedia}
                className="w-full py-3 px-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-all"
              >
                <FaRocket /> Crear Post Promocional Ahora
              </button>
            </div>
          </div>

          {/* Afiche Imprimible de Mostrador */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 print:hidden">
              <div>
                <h3 className="font-black text-lg text-slate-900">Afiche QR Listo para Imprimir (Mostrador / Mesas)</h3>
                <p className="text-xs text-slate-500">
                  Descarga el código QR o imprime el cartel directamente en tamaño A4 / Carta para tu local.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={downloadQr}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-2 cursor-pointer"
                >
                  <FaDownload /> Descargar Sólo QR (PNG)
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs flex items-center gap-2 cursor-pointer shadow-md"
                >
                  <FaPrint /> Imprimir Cartel para Local
                </button>
              </div>
            </div>

            {/* Flyer Printable Area */}
            <div className="mt-6 max-w-md mx-auto bg-slate-950 text-white rounded-3xl p-8 text-center border-4 border-amber-500/40 shadow-2xl space-y-5">
              <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider">
                {config.stampIcon} {config.programName}
              </div>
              <h2 className="text-2xl font-black leading-tight">{activeProfile?.name || "Nuestro Local"}</h2>
              <p className="text-amber-300 font-extrabold text-base">
                ¡Suma {config.targetGoal} visitas y gana {config.rewardTitle}!
              </p>

              {qrDataUrl && (
                <div className="bg-white p-4 rounded-3xl inline-block shadow-xl">
                  <img src={qrDataUrl} alt="QR Club Fidelización" className="w-56 h-56 mx-auto" />
                </div>
              )}

              <div className="space-y-1 text-xs text-slate-300">
                <p className="font-bold text-white text-sm">📱 Escanea con la cámara de tu celular</p>
                <p>Sin descargar aplicaciones · Recibe tus sellos en tu WhatsApp</p>
                {config.welcomeBonus && (
                  <p className="text-emerald-400 font-black pt-1">
                    🎁 ¡Recibe tu 1° sello GRATIS hoy sólo por registrarte!
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-center gap-2">
                <FidelizaLogo height={24} width={130} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== TAB 3: CLIENTES Y MÉTRICAS CRM ===================== */}
      {activeTab === "crm" && (
        <div className="space-y-6 print:hidden">
          {/* KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Socios Inscritos</p>
              <p className="text-2xl font-black text-slate-900 mt-1">{crmStats.totalMembers}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Visitas / Sellos</p>
              <p className="text-2xl font-black text-indigo-600 mt-1">{crmStats.totalVisits}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Premios por Canjear</p>
              <p className="text-2xl font-black text-amber-600 mt-1">{crmStats.totalPending}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Premios Canjeados</p>
              <p className="text-2xl font-black text-emerald-600 mt-1">{crmStats.totalRedeemed}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm col-span-2 sm:col-span-1">
              <p className="text-[11px] font-bold uppercase text-slate-400">Compras Validadas</p>
              <p className="text-xl font-black text-slate-900 mt-1">
                ${crmStats.totalSpent.toLocaleString("es-CL")}
              </p>
            </div>
          </div>

          {/* Search, Segmentos & Auditoría */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-5">
            {/* Segment Filter Pills */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-4">
              {(
                [
                  { id: "all", label: "Todos" },
                  { id: "near_reward", label: `A 1 ${unitLabels.singular} del premio` },
                  { id: "pending_reward", label: "Con premio listo" },
                  { id: "inactive_21d", label: "Inactivos +21 días" },
                  { id: "vip", label: "Clientes VIP" },
                ] as Array<{ id: CrmSegmentKey; label: string }>
              ).map((seg) => {
                const active = segmentFilter === seg.id;
                const count = segmentCounts[seg.id];
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => setSegmentFilter(seg.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                      active
                        ? "bg-slate-900 border-slate-900 text-white"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span>{seg.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-black ${
                        active ? "bg-white/20 text-white" : "bg-slate-200/80 text-slate-700"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="relative flex-1">
                <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar cliente por nombre, WhatsApp o correo..."
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              {(config.mode === "amount" || (Number(config.minPurchaseAmount) || 0) > 0) && (
                <div className="w-full lg:w-44">
                  <input
                    type="number"
                    min={0}
                    value={crmPurchaseAmount}
                    onChange={(e) => setCrmPurchaseAmount(e.target.value)}
                    placeholder="Monto $ (opcional)"
                    className="w-full px-3 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={filteredMembers.length === 0}
                  className="px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                >
                  <FaDownload /> Exportar CSV
                </button>
                <button
                  onClick={loadMembers}
                  disabled={loadingMembers}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-2 cursor-pointer"
                >
                  <FaSyncAlt className={loadingMembers ? "animate-spin" : ""} /> Actualizar
                </button>
                <a
                  href={cashierUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-2"
                >
                  <FaCashRegister /> Abrir Terminal de Caja
                </a>
              </div>
            </div>

            {loadingMembers ? (
              <div className="py-12 text-center text-xs font-bold text-slate-400">
                Cargando socios del club...
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-base font-black text-slate-700">
                  {members.length === 0
                    ? "Aún no hay clientes registrados"
                    : "Ningún cliente coincide con el filtro actual"}
                </p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  {members.length === 0
                    ? "Comparte el enlace de tu Club o imprime el cartel QR de la pestaña anterior para que tus clientes empiecen a sumar visitas."
                    : "Prueba cambiar de segmento o limpiar el buscador."}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredMembers.map((member) => {
                  const memberStamps = resolveMemberStamps(member);
                  const pending: any[] = Array.isArray(member.pendingRewards) ? member.pendingRewards : [];
                  const cleanWa = String(member.phone || "").replace(/\D/g, "");
                  return (
                    <div
                      key={member.id}
                      className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-black text-sm text-slate-900">{member.name}</span>
                          <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                            {config.stampIcon} {memberStamps} / {config.targetGoal}
                          </span>
                          {pending.length > 0 && (
                            <span className="text-xs font-black bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                              <FaTrophy /> {pending.length} Premio(s) Listo(s)
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          <span>📱 {member.phone}</span>
                          <span>· Visitas totales: {member.totalVisits || 0}</span>
                          <span>· Canjeados: {member.rewardsRedeemed || 0}</span>
                          {member.birthday && <span>· 🎂 {member.birthday}</span>}
                          {member.totalSpent > 0 && (
                            <span>· Gastado: ${Number(member.totalSpent).toLocaleString("es-CL")}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {cleanWa && (
                          <button
                            type="button"
                            onClick={() => handleSendReminder(member)}
                            disabled={remindingId === member.id}
                            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            title="Enviar recordatorio automático por Evolution API"
                          >
                            <FaWhatsapp />
                            <span>{remindingId === member.id ? "Enviando..." : "Recordar WA"}</span>
                          </button>
                        )}

                        {cleanWa && (
                          <a
                            href={`https://wa.me/${cleanWa}?text=${encodeURIComponent(
                              `¡Hola ${member.name}! Te escribimos de ${activeProfile?.name || "nuestro local"}. Tienes ${memberStamps}/${config.targetGoal} ${unitLabels.plural} en tu tarjeta ${config.programName}.`
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center gap-1.5"
                          >
                            <FaWhatsapp /> Chat
                          </a>
                        )}

                        <button
                          onClick={() => handleManualStamp(member)}
                          disabled={actionLoadingId === member.id}
                          className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <FaPlus /> {config.mode === "amount" ? "+ Pts" : "+1 Sello"}
                        </button>

                        {memberStamps > 0 && (
                          <button
                            type="button"
                            onClick={() => handleManualAdjust(member, -1)}
                            disabled={actionLoadingId === member.id}
                            className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-700 font-black text-xs cursor-pointer disabled:opacity-50"
                            title={`Restar 1 ${unitLabels.stampNoun}`}
                          >
                            -1
                          </button>
                        )}

                        {pending.map((rew) => (
                          <button
                            key={rew.code}
                            onClick={() => handleManualRedeem(member, rew.code)}
                            disabled={actionLoadingId === member.id}
                            className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <FaTrophy /> Canjear ({rew.code})
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Historial de Movimientos y Auditoría */}
          {transactions.length > 0 && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-black text-sm text-slate-900">
                    Historial de Movimientos y Auditoría (últimos {Math.min(25, transactions.length)})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Registro de visitas por PIN, boletas validadas por visión, ajustes y premios canjeados.
                  </p>
                </div>
                <span className="font-mono text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                  {transactions.length} recientes
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {transactions.slice(0, 25).map((tx) => {
                  const typeLabel =
                    tx.method === "receipt_ocr"
                      ? "Boleta OCR"
                      : tx.type === "redeem"
                      ? "Canje"
                      : tx.type === "adjustment"
                      ? "Ajuste"
                      : tx.type === "bonus"
                      ? "Bono"
                      : "Mostrador";
                  const badgeClass =
                    tx.type === "redeem"
                      ? "bg-amber-100 text-amber-800"
                      : tx.type === "adjustment" && (Number(tx.stampsAdded) || 0) < 0
                      ? "bg-rose-100 text-rose-700"
                      : tx.method === "receipt_ocr"
                      ? "bg-indigo-100 text-indigo-800"
                      : "bg-emerald-100 text-emerald-800";

                  return (
                    <div
                      key={tx.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold ${badgeClass}`}>
                          {typeLabel}
                        </span>
                        <span className="font-bold text-slate-900">{tx.memberName || "Socio"}</span>
                        <span className="text-slate-500 truncate">{tx.note}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 font-mono">
                        {Number(tx.amount) > 0 && (
                          <span className="text-slate-600 font-semibold">
                            ${Number(tx.amount).toLocaleString("es-CL")}
                          </span>
                        )}
                        <span
                          className={`font-black ${
                            tx.type === "redeem"
                              ? "text-amber-600"
                              : (Number(tx.stampsAdded) || 0) < 0
                              ? "text-rose-600"
                              : "text-emerald-600"
                          }`}
                        >
                          {tx.type === "redeem"
                            ? "Canjeado"
                            : (Number(tx.stampsAdded) || 0) > 0
                            ? `+${tx.stampsAdded}`
                            : `${tx.stampsAdded || 0}`}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {tx.createdAt ? new Date(tx.createdAt).toLocaleString("es-CL") : ""}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
