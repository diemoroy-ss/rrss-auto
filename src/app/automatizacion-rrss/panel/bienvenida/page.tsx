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
  Phone,
  MapPin,
  FileText,
  QrCode,
  Gift,
  Share2,
} from "lucide-react";

export default function BienvenidaPruebaGratisPage() {
  const router = useRouter();
  const { activeProfile, contractedModules, updateActiveProfile, loading } = useProfile();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [description, setDescription] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);
  const [creatingPosts, setCreatingPosts] = useState(false);
  const [resultMsg, setResultMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (activeProfile) {
      setDescription(activeProfile.businessDescription || "");
      setWhatsapp(activeProfile.whatsapp || activeProfile.phone || "");
      setAddress(activeProfile.address || "");
    }
  }, [activeProfile]);

  const fbConnected = Boolean(activeProfile?.facebookToken_enc || activeProfile?.facebookPageId);
  const igConnected = Boolean(activeProfile?.instagramToken_enc || activeProfile?.instagramAccountId);
  const hasAnySocial = fbConnected || igConnected;

  const handleSaveBusinessInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await updateActiveProfile({
        businessDescription: description.trim(),
        whatsapp: whatsapp.trim(),
        phone: whatsapp.trim(),
        address: address.trim(),
      });

      // Si tiene Marketing, pasamos al paso 2 (Conectar FB/IG).
      // Si NO tiene Marketing y tiene Carta QR, lo derivamos directo a cargar productos.
      if (contractedModules.marketing) {
        setStep(2);
      } else if (contractedModules.qr) {
        router.replace("/automatizacion-rrss/panel/catalogo");
      } else if (contractedModules.fideliza) {
        router.replace("/automatizacion-rrss/panel/fidelizacion");
      } else {
        router.replace("/automatizacion-rrss/panel");
      }
    } catch (err: any) {
      setError(err?.message || "No se pudieron guardar los datos del negocio.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreate3StarterPosts = async () => {
    if (!auth.currentUser) return;
    setCreatingPosts(true);
    setError("");
    try {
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
          description,
          whatsapp,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al crear publicaciones");

      setResultMsg(
        data.scheduled
          ? `¡Listo! Creamos y agendamos ${data.createdCount} publicaciones en tu calendario.`
          : `¡Listo! Creamos ${data.createdCount} publicaciones en borrador para que las revises y publiques cuando conectes tus redes.`
      );

      setTimeout(() => {
        if (contractedModules.qr) {
          router.replace("/automatizacion-rrss/panel/catalogo");
        } else {
          router.replace("/automatizacion-rrss/panel");
        }
      }, 1800);
    } catch (err: any) {
      setError(err?.message || "No se pudieron crear las publicaciones.");
    } finally {
      setCreatingPosts(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-400 font-bold">
        Preparando tu espacio...
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-8 px-4 space-y-6">
      <div className="text-center space-y-2">
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-black uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          Configuración rápida · Prueba Gratis
        </span>
        <h1 className="text-2xl md:text-3xl font-black text-slate-900">
          {step === 1 && `Cuéntanos un poco más sobre ${activeProfile?.name || "tu negocio"}`}
          {step === 2 && "Conecta tus redes sociales (Opcional)"}
          {step === 3 && "¿Creamos tus primeras 3 publicaciones?"}
        </h1>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
          {error}
        </div>
      )}

      {resultMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          {resultMsg}
        </div>
      )}

      {/* PASO 1: Consulta rápida del negocio */}
      {step === 1 && (
        <form
          onSubmit={handleSaveBusinessInfo}
          className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-5"
        >
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-500 mb-1.5">
              ¿Qué vendes o qué hace especial a tu negocio?
            </label>
            <div className="relative">
              <FileText className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej: Cafetería de especialidad con pastelería artesanal y almuerzos caseros en Providencia."
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-500 outline-none text-sm font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-500 mb-1.5">
                WhatsApp de contacto (Opcional)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="+56 9 1234 5678"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-500 outline-none text-sm font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-500 mb-1.5">
                Ciudad o Dirección (Opcional)
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Ej: Santiago, Chile"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-500 outline-none text-sm font-semibold"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-4 rounded-2xl bg-slate-900 hover:bg-orange-600 text-white font-black text-sm md:text-base flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            {saving
              ? "Guardando..."
              : contractedModules.marketing
              ? "Continuar a Redes Sociales"
              : contractedModules.qr
              ? "Guardar e ir a cargar mis productos para Carta QR"
              : "Guardar e ir a configurar Fideliza"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      )}

      {/* PASO 2: Conectar Facebook e Instagram (Solo esas 2 en Prueba Gratis) */}
      {step === 2 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-5">
          <p className="text-sm text-slate-600">
            En la Prueba Gratis puedes conectar <strong>Facebook e Instagram</strong> para agendar publicaciones automáticas. Si prefieres, puedes saltar este paso y conectarlas después.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              className={`p-4 rounded-2xl border-2 flex items-center justify-between ${
                fbConnected ? "border-emerald-300 bg-emerald-50/60" : "border-slate-200 bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">📘</span>
                <div>
                  <div className="text-sm font-black text-slate-900">Facebook</div>
                  <div className="text-xs text-slate-500">
                    {fbConnected ? "Conectado ✓" : "Sin conectar"}
                  </div>
                </div>
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border-2 flex items-center justify-between ${
                igConnected ? "border-emerald-300 bg-emerald-50/60" : "border-slate-200 bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">📸</span>
                <div>
                  <div className="text-sm font-black text-slate-900">Instagram</div>
                  <div className="text-xs text-slate-500">
                    {igConnected ? "Conectado ✓" : "Sin conectar"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href="/automatizacion-rrss/panel/configuracion?tab=conexiones"
              className="flex-1 py-3.5 px-4 rounded-2xl border-2 border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-black text-sm flex items-center justify-center gap-2 transition-all"
            >
              <Share2 className="w-4 h-4" />
              Conectar Facebook / Instagram
            </Link>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="flex-1 py-3.5 px-4 rounded-2xl bg-slate-900 hover:bg-orange-600 text-white font-black text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {hasAnySocial ? "Continuar" : "Seguir sin conectar por ahora"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* PASO 3: Ofrecer crear 3 publicaciones de prueba */}
      {step === 3 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-5 text-center">
          <div className="w-16 h-16 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center text-3xl mx-auto">
            🚀
          </div>
          <h2 className="text-xl font-black text-slate-900">
            ¿Quieres que nuestros agentes creen 3 publicaciones para {activeProfile?.name || "tu negocio"}?
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {hasAnySocial
              ? "Como ya conectaste tus redes, dejaremos las 3 publicaciones creadas y agendadas automáticamente en tu calendario (dentro de tu cuota gratis)."
              : "Como aún no conectaste redes sociales, dejaremos las 3 publicaciones creadas en borrador para que las revises y las publiques cuando conectes Facebook o Instagram."}
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              disabled={creatingPosts}
              onClick={handleCreate3StarterPosts}
              className="flex-1 py-4 px-5 rounded-2xl bg-orange-600 hover:bg-orange-500 disabled:bg-slate-300 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
            >
              {creatingPosts
                ? "Creando tus 3 publicaciones..."
                : hasAnySocial
                ? "✨ Sí, crear y agendar 3 posts"
                : "✨ Sí, crear 3 posts de prueba"}
            </button>
            <button
              type="button"
              onClick={() => {
                if (contractedModules.qr) {
                  router.replace("/automatizacion-rrss/panel/catalogo");
                } else {
                  router.replace("/automatizacion-rrss/panel");
                }
              }}
              className="px-5 py-4 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-sm cursor-pointer"
            >
              Ahora no, ir al panel
            </button>
          </div>

          {contractedModules.qr && (
            <div className="pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-xs text-slate-500 font-semibold">
              <QrCode className="w-4 h-4 text-orange-500" />
              Luego te llevaremos a cargar tus productos para ver tu Carta QR lista.
            </div>
          )}
          {!contractedModules.qr && contractedModules.fideliza && (
            <div className="pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-xs text-slate-500 font-semibold">
              <Gift className="w-4 h-4 text-indigo-500" />
              También tienes activo tu Club Fideliza en el menú lateral.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
