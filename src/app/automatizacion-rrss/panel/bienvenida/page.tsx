"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useProfile } from "../../../../contexts/ProfileContext";
import { auth } from "../../../../lib/firebase";
import {
  CheckCircle2,
  ArrowRight,
  Sparkles,
  QrCode,
  Gift,
  Share2,
} from "lucide-react";

export default function BienvenidaExpressPruebaGratisPage() {
  const router = useRouter();
  const { activeProfile, contractedModules, planConfig, updateActiveProfile, loading } =
    useProfile();

  const [pitch, setPitch] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (loading) return;
    // Esta pantalla Express es exclusiva para usuarios de Prueba Gratis (plan === 'free')
    const currentPlan = String(planConfig?.planId || "free").toLowerCase();
    if (currentPlan !== "free") {
      router.replace("/automatizacion-rrss/panel");
      return;
    }
    if (activeProfile) {
      setPitch(activeProfile.businessDescription || "");
      setWhatsapp(activeProfile.whatsapp || activeProfile.phone || "");
    }
  }, [loading, planConfig, activeProfile, router]);

  const fbConnected = Boolean(activeProfile?.facebookToken_enc || activeProfile?.facebookPageId);
  const igConnected = Boolean(activeProfile?.instagramToken_enc || activeProfile?.instagramAccountId);
  const hasAnySocial = fbConnected || igConnected;

  const saveQuickContextIfNeeded = async () => {
    if (!pitch.trim() && !whatsapp.trim()) return;
    await updateActiveProfile({
      ...(pitch.trim() ? { businessDescription: pitch.trim() } : {}),
      ...(whatsapp.trim() ? { whatsapp: whatsapp.trim(), phone: whatsapp.trim() } : {}),
    });
  };

  const handleCreate3PostsExpress = async () => {
    if (!auth.currentUser) return;
    setBusyAction("marketing");
    setError("");
    try {
      await saveQuickContextIfNeeded();
      const token = await auth.currentUser.getIdToken();
      const res = await fetch("/api/onboarding/trial-posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          businessName: activeProfile?.businessName || activeProfile?.name,
          rubro: activeProfile?.rubro,
          description: pitch.trim(),
          whatsapp: whatsapp.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudieron crear las publicaciones");

      setResultMsg(
        data.scheduled
          ? `¡Listo! Creamos y agendamos ${data.createdCount} posts en tu calendario.`
          : `¡Listo! Creamos ${data.createdCount} posts en borrador para que los revises ahora.`
      );

      setTimeout(() => {
        router.replace("/automatizacion-rrss/panel");
      }, 1300);
    } catch (err: any) {
      setError(err?.message || "No se pudieron crear las publicaciones.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleGoToModule = async (targetPath: string, key: string) => {
    setBusyAction(key);
    setError("");
    try {
      await saveQuickContextIfNeeded();
      router.replace(targetPath);
    } catch (err: any) {
      setError(err?.message || "Error al guardar.");
      setBusyAction(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-400 font-bold">
        Preparando tu prueba gratis...
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto py-8 px-4 space-y-5">
      {/* Header compacto */}
      <div className="text-center space-y-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-[11px] font-black uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          Prueba Gratis Express · 7 Días
        </span>
        <h1 className="text-2xl md:text-3xl font-black text-slate-900">
          ¡Hola, {activeProfile?.name || "bienvenido"}!
        </h1>
        <p className="text-sm text-slate-500 font-medium">
          En menos de 1 minuto deja lista tu primera muestra real en TENVIKA.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
          {error}
        </div>
      )}

      {resultMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          {resultMsg}
        </div>
      )}

      {/* 1 sola tarjeta compacta */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5">
        {/* Contexto ultra-breve opcional */}
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
              ¿Qué vendes o cuál es tu producto estrella? (1 frase · opcional)
            </label>
            <input
              type="text"
              value={pitch}
              onChange={(e) => setPitch(e.target.value)}
              placeholder="Ej: Hamburguesas artesanales y papas trufadas en Providencia"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-500 outline-none text-sm font-medium"
            />
          </div>
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
              WhatsApp de contacto (opcional)
            </label>
            <input
              type="text"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="+56 9 1234 5678"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-500 outline-none text-sm font-semibold"
            />
          </div>
        </div>

        {/* Acciones directas según módulos seleccionados */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          {contractedModules.marketing && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-600">
                  {hasAnySocial
                    ? "✅ Facebook / Instagram conectados"
                    : "Facebook e Instagram (opcional en Prueba Gratis)"}
                </span>
                <Link
                  href="/automatizacion-rrss/panel/configuracion?tab=conexiones"
                  className="inline-flex items-center gap-1 font-black text-indigo-600 hover:underline"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  {hasAnySocial ? "Ver conexiones" : "Conectar ahora"}
                </Link>
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleCreate3PostsExpress}
                className="w-full py-4 px-5 rounded-2xl bg-orange-600 hover:bg-orange-500 disabled:bg-slate-300 text-white font-black text-sm md:text-base flex items-center justify-center gap-2 shadow-lg shadow-orange-600/20 transition-all cursor-pointer"
              >
                {busyAction === "marketing"
                  ? "Creando tus 3 posts..."
                  : hasAnySocial
                  ? "✨ Crear y agendar mis 3 posts gratis"
                  : "✨ Crear mis 3 posts gratis ahora"}
                {busyAction !== "marketing" && <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          )}

          {contractedModules.qr && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleGoToModule("/automatizacion-rrss/panel/catalogo", "qr")}
              className={`w-full py-3.5 px-5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                contractedModules.marketing
                  ? "bg-slate-900 hover:bg-slate-800 text-white"
                  : "bg-orange-600 hover:bg-orange-500 text-white shadow-lg shadow-orange-600/20"
              }`}
            >
              <QrCode className="w-4 h-4" />
              {busyAction === "qr"
                ? "Abriendo catálogo..."
                : "Cargar mi primer producto y ver mi Carta QR"}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {contractedModules.fideliza && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleGoToModule("/automatizacion-rrss/panel/fidelizacion", "fideliza")}
              className={`w-full py-3.5 px-5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                contractedModules.marketing || contractedModules.qr
                  ? "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200"
                  : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20"
              }`}
            >
              <Gift className="w-4 h-4" />
              {busyAction === "fideliza"
                ? "Abriendo Fideliza..."
                : "Configurar mi Tarjeta VIP de sellos"}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="text-center pt-1">
          <Link
            href="/automatizacion-rrss/panel"
            className="text-xs font-bold text-slate-400 hover:text-slate-600 transition-colors"
          >
            Saltar e ir directo al panel →
          </Link>
        </div>
      </div>
    </div>
  );
}
