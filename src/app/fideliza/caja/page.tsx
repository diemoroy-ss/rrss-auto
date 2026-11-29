"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import FidelizaLogo from "../../../components/FidelizaLogo";
import {
  resolveMemberStamps,
  getLoyaltyUnitLabels,
} from "../../../lib/fideliza-helpers";
import {
  FaCashRegister,
  FaSearch,
  FaPlusCircle,
  FaMinusCircle,
  FaQrcode,
  FaGift,
  FaUserPlus,
  FaLock,
  FaCheckCircle,
  FaSpinner,
} from "react-icons/fa";

function CashierTerminalContent() {
  const searchParams = useSearchParams();
  const initialClubId = searchParams.get("id") || "";
  const initialPhone = searchParams.get("phone") || "";

  const [clubId, setClubId] = useState(initialClubId);
  const [pin, setPin] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [business, setBusiness] = useState<any>(null);
  const [config, setConfig] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState(initialPhone);

  // Registro rápido en caja
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [purchaseAmount, setPurchaseAmount] = useState("");

  // Escáner QR con cámara
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerMsg, setScannerMsg] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (initialClubId) {
      setClubId(initialClubId);
      if (typeof window !== "undefined") {
        const savedPin = sessionStorage.getItem(`sp_cashier_pin_${initialClubId.trim()}`);
        if (savedPin) setPin(savedPin);
      }
    }
    if (initialPhone) setSearchQuery(initialPhone);
  }, [initialClubId, initialPhone]);

  const stopQrScanner = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setScannerOpen(false);
  };

  useEffect(() => {
    if (!scannerOpen) return;
    let active = true;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    (async () => {
      setScannerMsg(null);
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setScannerMsg("Tu navegador no habilita acceso a la cámara. Busca al socio por teléfono o nombre.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        const DetectorCtor = (window as any).BarcodeDetector;
        if (!DetectorCtor) {
          setScannerMsg(
            "Tu navegador no soporta lectura directa de QR en cámara web. Escanea el QR con la app de cámara del teléfono o busca por número."
          );
          return;
        }

        const detector = new DetectorCtor({ formats: ["qr_code"] });
        intervalId = setInterval(async () => {
          if (!active || !videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const raw = codes?.[0]?.rawValue;
            if (!raw) return;

            let extractedPhone = "";
            try {
              const parsed = new URL(raw);
              extractedPhone = parsed.searchParams.get("phone") || "";
            } catch {
              const digits = String(raw).replace(/\D/g, "");
              if (digits.length >= 8) extractedPhone = digits.slice(-9);
            }

            if (extractedPhone) {
              setSearchQuery(extractedPhone);
              setToast(`📱 QR escaneado: socio filtrado (${extractedPhone})`);
              stopQrScanner();
            }
          } catch {}
        }, 280);
      } catch {
        setScannerMsg("No pudimos abrir la cámara. Revisa los permisos del navegador.");
      }
    })();

    return () => {
      active = false;
      if (intervalId) clearInterval(intervalId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [scannerOpen]);

  const handleLoginCashier = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const activePin = pin.trim() || (typeof window !== "undefined" ? sessionStorage.getItem(`sp_cashier_pin_${clubId.trim()}`) || "" : "");
    if (!clubId.trim() || !activePin) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/public/fideliza/${encodeURIComponent(clubId.trim())}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cashier_list_members",
          pin: activePin,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Acceso denegado");
      if (typeof window !== "undefined") {
        sessionStorage.setItem(`sp_cashier_pin_${clubId.trim()}`, activePin);
      }
      if (!pin && activePin) setPin(activePin);
      setBusiness(data.business);
      setConfig(data.config);
      setMembers(data.members || []);
      setAuthenticated(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddStamp = async (memberId: string, memberName: string) => {
    setLoading(true);
    setError(null);
    setToast(null);
    const activePin = pin.trim() || (typeof window !== "undefined" ? sessionStorage.getItem(`sp_cashier_pin_${clubId.trim()}`) || "" : "");
    try {
      const res = await fetch(`/api/public/fideliza/${encodeURIComponent(clubId.trim())}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "validate_pin",
          memberId,
          pin: activePin,
          purchaseAmount: Number(purchaseAmount) || 0,
          bypassCooldown: true,
          fromCashier: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo acreditar");
      setPurchaseAmount("");
      setToast(
        data.unlockedNewReward
          ? `🎉 ¡${memberName} completó la meta y desbloqueó un premio (${data.latestRewardCode})!`
          : `✅ ${config?.mode === "amount" ? "Puntos acreditados" : "Sello acreditado"} a ${memberName}`
      );
      await handleLoginCashier();
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleAdjustStamp = async (memberId: string, memberName: string, delta: number) => {
    const noun = config?.mode === "amount" ? "punto" : "sello";
    if (!window.confirm(`¿Confirmas ajustar ${delta > 0 ? `+${delta}` : delta} ${noun} a ${memberName}?`)) {
      return;
    }
    setLoading(true);
    setError(null);
    setToast(null);
    const activePin = pin.trim() || (typeof window !== "undefined" ? sessionStorage.getItem(`sp_cashier_pin_${clubId.trim()}`) || "" : "");
    try {
      const res = await fetch(`/api/public/fideliza/${encodeURIComponent(clubId.trim())}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cashier_adjust_stamps",
          memberId,
          pin: activePin,
          delta,
          reason: "Corrección desde Terminal de Caja",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo ajustar");
      setToast(`✅ Ajuste (${delta > 0 ? `+${delta}` : delta}) aplicado a ${memberName}`);
      await handleLoginCashier();
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleRedeem = async (memberId: string, rewardCode: string, memberName: string) => {
    setLoading(true);
    setError(null);
    setToast(null);
    const activePin = pin.trim() || (typeof window !== "undefined" ? sessionStorage.getItem(`sp_cashier_pin_${clubId.trim()}`) || "" : "");
    try {
      const res = await fetch(`/api/public/fideliza/${encodeURIComponent(clubId.trim())}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cashier_redeem_reward",
          memberId,
          pin: activePin,
          rewardCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al canjear");
      setToast(`🥳 Premio ${rewardCode} canjeado para ${memberName}`);
      await handleLoginCashier();
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleQuickRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPhone.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/public/fideliza/${encodeURIComponent(clubId.trim())}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register_or_login",
          name: newName || "Cliente",
          phone: newPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setNewName("");
      setNewPhone("");
      setToast(`✅ Socio ${data.member.name} registrado en el club.`);

      // Agregar inmediatamente a la lista local para no depender de una llamada subsecuente
      if (data.member) {
        setMembers((prev) => {
          const exists = prev.some((m) => m.id === data.member.id || m.cleanPhone === data.member.cleanPhone);
          if (exists) {
            return prev.map((m) => (m.id === data.member.id ? data.member : m));
          }
          return [data.member, ...prev];
        });
      }

      try {
        await handleLoginCashier();
      } catch (refreshErr) {
        console.warn("No se pudo refrescar la lista de miembros tras registro:", refreshErr);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredMembers = members.filter((m) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (m.name || "").toLowerCase().includes(q) ||
      (m.phone || "").toLowerCase().includes(q) ||
      (m.cleanPhone || "").includes(q)
    );
  });

  if (!authenticated) {
    return (
      <div className="w-full min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-4">
        <div className="mb-6">
          <FidelizaLogo height={46} width={215} href="/fideliza" priority />
        </div>
        <div className="max-w-sm w-full bg-slate-900 border border-white/10 rounded-3xl p-6 space-y-5 shadow-2xl mx-auto">
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 rounded-2xl bg-orange-500/20 text-orange-400 flex items-center justify-center text-2xl mx-auto">
              <FaCashRegister />
            </div>
            <h1 className="text-xl font-black">Terminal de Caja Fideliza</h1>
            <p className="text-xs text-slate-400">
              Ingresa tu Código de Comercio (o correo/nombre del local) y el PIN de cajero para acreditar visitas y canjear premios.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-950 border border-rose-500/40 text-xs text-rose-200 font-bold">
              ⚠️ {error}
            </div>
          )}

          <form onSubmit={handleLoginCashier} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                Código de Comercio / Correo / Nombre Local
              </label>
              <input
                type="text"
                required
                placeholder="Ej: SP-4F9A o tu@correo.cl"
                value={clubId}
                onChange={(e) => setClubId(e.target.value)}
                className="w-full bg-slate-950 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-bold text-amber-400 placeholder:text-slate-600 placeholder:font-normal outline-none focus:border-amber-500"
              />
              <span className="block text-[10px] text-slate-500 mt-1">
                Encuentra tu código corto (SP-XXXX) en Panel → Fidelización.
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                PIN de Cajero
              </label>
              <input
                type="password"
                inputMode="numeric"
                required
                placeholder="••••"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="w-full bg-slate-950 border border-white/15 rounded-xl px-4 py-3 text-center text-xl tracking-[0.4em] font-black text-white outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 font-black text-xs text-white shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <FaSpinner className="animate-spin" /> : <FaLock />}
              <span>Abrir Terminal de Caja</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const units = getLoyaltyUnitLabels(config?.mode);
  const amountRequired =
    config?.mode === "amount" || (Number(config?.minPurchaseAmount) || 0) > 0;

  return (
    <div className="min-h-screen bg-slate-950 text-white p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header Caja */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-white/10 rounded-3xl p-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-orange-500 text-white flex items-center justify-center text-xl font-black">
              <FaCashRegister />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                ● Terminal de Caja Activa
              </span>
              <h1 className="text-lg font-black text-white">{business?.name}</h1>
              <p className="text-xs text-slate-400">
                Meta: {config?.targetGoal} {units.plural} → {config?.rewardTitle}
                {config?.mode === "amount"
                  ? ` · 1 pt c/ $${(Number(config?.amountPerPoint) || 1000).toLocaleString("es-CL")}`
                  : ""}
              </p>
            </div>
          </div>

          <button
            onClick={() => setAuthenticated(false)}
            className="text-xs font-bold text-slate-400 hover:text-white px-3 py-2 rounded-xl bg-slate-800 self-start sm:self-center cursor-pointer"
          >
            Bloquear Caja 🔒
          </button>
        </div>

        {toast && (
          <div className="p-4 rounded-2xl bg-emerald-950 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center justify-between">
            <span>{toast}</span>
            <button onClick={() => setToast(null)}>✕</button>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-2xl bg-rose-950 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center justify-between">
            <span>⚠️ {error}</span>
            <button onClick={() => setError(null)}>✕</button>
          </div>
        )}

        {/* Registro Rápido de Cliente en Mostrador */}
        <form
          onSubmit={handleQuickRegister}
          className="bg-slate-900/80 border border-white/10 rounded-3xl p-4 flex flex-col sm:flex-row items-center gap-3"
        >
          <div className="flex items-center gap-2 text-xs font-black text-amber-400 shrink-0">
            <FaUserPlus />
            <span>Inscribir Nuevo:</span>
          </div>
          <input
            type="text"
            placeholder="Nombre cliente"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full sm:flex-1 bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
          />
          <input
            type="tel"
            required
            placeholder="WhatsApp (+569...)"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            className="w-full sm:flex-1 bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-black text-xs shrink-0 cursor-pointer"
          >
            + Inscribir
          </button>
        </form>

        {/* Buscador, Escáner QR y Monto de Compra */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6 relative">
            <FaSearch className="absolute left-4 top-3.5 text-slate-500 text-sm" />
            <input
              type="text"
              placeholder="Buscar socio por teléfono o nombre..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900 border border-white/15 focus:border-orange-500 rounded-2xl pl-10 pr-4 py-3 text-sm font-semibold text-white outline-none"
            />
          </div>
          <div className="sm:col-span-4">
            <input
              type="number"
              placeholder={
                amountRequired
                  ? `Monto compra $ * (mín $${(Number(config?.minPurchaseAmount) || 1000).toLocaleString("es-CL")})`
                  : "Monto compra $ (opcional)"
              }
              value={purchaseAmount}
              onChange={(e) => setPurchaseAmount(e.target.value)}
              className={`w-full bg-slate-900 border rounded-2xl px-4 py-3 text-sm font-semibold text-white outline-none ${
                amountRequired
                  ? "border-amber-400/60 focus:border-amber-400"
                  : "border-white/15 focus:border-orange-500"
              }`}
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="w-full h-full min-h-[46px] px-3 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow"
            >
              <FaQrcode />
              <span>Escanear</span>
            </button>
          </div>
        </div>

        {/* Lista de Socios */}
        <div className="space-y-3">
          {filteredMembers.length === 0 ? (
            <div className="text-center py-12 bg-slate-900/50 rounded-3xl border border-white/5 text-slate-500 text-xs">
              No se encontraron clientes con ese criterio.
            </div>
          ) : (
            filteredMembers.map((m) => {
              const memberStamps = resolveMemberStamps(m);
              return (
                <div
                  key={m.id}
                  className="bg-slate-900 border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-black text-white">{m.name}</h3>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-orange-500/20 text-orange-400 border border-orange-500/30">
                        {memberStamps} / {config?.targetGoal}{" "}
                        {config?.mode === "amount" ? "pts" : "sellos"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      📱 {m.phone} · Visitas totales: {m.totalVisits || 0}
                    </p>

                    {/* Premios pendientes de este socio */}
                    {Array.isArray(m.pendingRewards) && m.pendingRewards.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {m.pendingRewards.map((rw: any, idx: number) => (
                          <button
                            key={idx}
                            onClick={() => handleRedeem(m.id, rw.code, m.name)}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer"
                          >
                            <FaGift />
                            <span>Canjear {rw.code}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {memberStamps > 0 && (
                      <button
                        type="button"
                        onClick={() => handleAdjustStamp(m.id, m.name, -1)}
                        disabled={loading}
                        title={`Restar 1 ${units.stampNoun}`}
                        className="px-3 py-3 rounded-xl bg-slate-800 hover:bg-rose-900/70 text-slate-300 hover:text-white border border-white/10 font-black text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <FaMinusCircle />
                        <span>-1</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleAddStamp(m.id, m.name)}
                      disabled={loading}
                      className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-2 shrink-0 shadow cursor-pointer"
                    >
                      <FaPlusCircle />
                      <span>{units.actionAddLabel}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Modal Escáner QR de Socio */}
      {scannerOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-white/15 rounded-3xl p-5 max-w-sm w-full space-y-4 text-center">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <FaQrcode className="text-indigo-400" />
                <span>Escanear QR del Socio</span>
              </h3>
              <button
                type="button"
                onClick={stopQrScanner}
                className="text-xs font-bold text-slate-400 hover:text-white px-2 py-1 rounded-lg bg-slate-800 cursor-pointer"
              >
                Cerrar ✕
              </button>
            </div>
            <div className="relative overflow-hidden rounded-2xl bg-black aspect-square border border-white/10">
              <video
                ref={videoRef}
                muted
                playsInline
                className="w-full h-full object-cover"
              />
            </div>
            {scannerMsg ? (
              <p className="text-xs text-amber-300 leading-relaxed">{scannerMsg}</p>
            ) : (
              <p className="text-xs text-slate-400">
                Apunta la cámara al QR personal de la tarjeta del cliente.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CashierTerminalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
          Cargando terminal...
        </div>
      }
    >
      <CashierTerminalContent />
    </Suspense>
  );
}
