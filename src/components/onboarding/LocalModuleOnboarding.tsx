"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { ContractedModules, getPrimaryModuleRoute } from "../../lib/saas-modules";
import { OnboardingTrack, getOnboardingSteps } from "../../lib/module-onboarding";
import { MENU_THEMES, DEFAULT_MENU_THEME, MenuThemeId } from "../../lib/menu-themes";
import { DEFAULT_FIDELIZACION_CONFIG, computeShortMerchantCode } from "../../contexts/ProfileContext";
import SantisoftLogo from "../SantisoftLogo";

interface LocalModuleOnboardingProps {
  user: any;
  userName: string;
  initialCompany?: string;
  initialPhone?: string;
  contractedModules: ContractedModules;
  track: Exclude<OnboardingTrack, "marketing">;
  plan: string;
  billing: string;
}

const LOCAL_RUBROS = [
  "Restaurante",
  "Cafetería / Pastelería",
  "Bar / Pub / Restobar",
  "Sushi / Comida Rápida",
  "Pizzería / Hamburguesería",
  "Barbería / Estética",
  "Tienda / Comercio Local",
  "Otro",
];

export default function LocalModuleOnboarding({
  user,
  userName,
  initialCompany = "",
  initialPhone = "",
  contractedModules,
  track,
  plan,
  billing,
}: LocalModuleOnboardingProps) {
  const router = useRouter();
  const steps = getOnboardingSteps(track);
  const [stepIdx, setStepIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Step: local_info
  const [businessName, setBusinessName] = useState(initialCompany || "");
  const [rubro, setRubro] = useState(track === "qr" ? "Restaurante" : "Cafetería / Pastelería");
  const [whatsapp, setWhatsapp] = useState(initialPhone || "");
  const [address, setAddress] = useState("");

  // Step: menu_theme
  const [menuTheme, setMenuTheme] = useState<MenuThemeId>(DEFAULT_MENU_THEME);

  // Step: fideliza_setup
  const [programName, setProgramName] = useState("Club de Clientes VIP");
  const [targetGoal, setTargetGoal] = useState(5);
  const [rewardTitle, setRewardTitle] = useState("1 producto o café gratis");
  const [cashierPin, setCashierPin] = useState("1234");

  const currentStep = steps[stepIdx];
  const isLastStep = stepIdx === steps.length - 1;
  const progress = Math.round(((stepIdx + 1) / steps.length) * 100);

  const canContinue = () => {
    if (currentStep === "local_info") return businessName.trim().length >= 2;
    if (currentStep === "fideliza_setup") {
      return programName.trim().length >= 2 && rewardTitle.trim().length >= 2 && /^\d{4,6}$/.test(cashierPin.trim());
    }
    return true;
  };

  const handleFinish = async () => {
    if (!user) return;
    setError("");
    setSaving(true);
    try {
      const userDocRef = doc(db, "users", user.uid);
      const userSnap = await getDoc(userDocRef);
      const userData = userSnap.exists() ? userSnap.data() : {};
      const profiles: any[] = Array.isArray(userData.profiles) ? [...userData.profiles] : [];

      let idx = profiles.findIndex((p: any) => p.id === "default");
      if (idx === -1) {
        profiles.push({
          id: "default",
          name: businessName.trim(),
          icon: track === "fideliza" ? "🎁" : "🍽️",
        });
        idx = profiles.length - 1;
      }

      const shortCode = computeShortMerchantCode(user.uid, "default");
      const fidelizaConfig = contractedModules.fideliza
        ? {
            ...DEFAULT_FIDELIZACION_CONFIG,
            enabled: true,
            programName: programName.trim(),
            targetGoal: Number(targetGoal) || 5,
            rewardTitle: rewardTitle.trim(),
            cashierPin: cashierPin.trim(),
            merchantCode: shortCode,
          }
        : undefined;

      profiles[idx] = {
        ...profiles[idx],
        name: businessName.trim(),
        businessName: businessName.trim(),
        rubro,
        phone: whatsapp.trim() || profiles[idx].phone || "",
        whatsapp: whatsapp.trim() || profiles[idx].whatsapp || "",
        address: address.trim() || profiles[idx].address || "",
        email: userData.email || user.email || "",
        contractedModules,
        ...(contractedModules.qr ? { menuDigitalEnabled: true, menuTheme } : {}),
        ...(contractedModules.fideliza
          ? { fidelizacionEnabled: true, fidelizacionConfig: fidelizaConfig }
          : {}),
      };

      await setDoc(
        userDocRef,
        {
          company: businessName.trim(),
          phone: whatsapp.trim() || userData.phone || "",
          rubro,
          profiles,
          contractedModules,
          ...(contractedModules.qr ? { menuDigitalEnabled: true } : {}),
          ...(contractedModules.fideliza ? { fidelizacionEnabled: true } : {}),
          onboardingCompleted: true,
          onboardingCompletedAt: serverTimestamp(),
        },
        { merge: true }
      );

      if (plan && plan !== "free") {
        router.push(`/confirmar-plan?plan=${encodeURIComponent(plan)}&billing=${encodeURIComponent(billing)}`);
      } else {
        router.push(getPrimaryModuleRoute(contractedModules));
      }
    } catch (err: any) {
      console.error("[LocalModuleOnboarding] Error guardando:", err);
      setError("No pudimos guardar la configuración. Intenta nuevamente.");
      setSaving(false);
    }
  };

  const titleByTrack =
    track === "qr"
      ? "Configura tu Carta Digital QR"
      : track === "fideliza"
      ? "Configura tu Club Fideliza"
      : "Configura tu Carta QR y Club Fideliza";

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl bg-white rounded-3xl shadow-xl border border-slate-200/80 p-6 sm:p-9">
        <div className="flex items-center justify-between mb-6">
          <SantisoftLogo />
          <span className="text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
            Paso {stepIdx + 1} de {steps.length}
          </span>
        </div>

        {/* Progress bar */}
        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-6">
          <div
            className="h-full bg-orange-500 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mb-6">
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">{titleByTrack}</h1>
          <p className="text-xs text-slate-500 mt-1">
            Hola {userName ? userName.split(" ")[0] : "equipo"} — solo te pedimos los datos clave de tu local para dejarte operativo en menos de 1 minuto.
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
            {error}
          </div>
        )}

        {/* STEP 1: LOCAL INFO */}
        {currentStep === "local_info" && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                Nombre de tu local o negocio *
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Ej: Cafetería Central, Pizzería La Nonna"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-orange-500 focus:outline-none text-sm font-medium text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                Rubro del negocio
              </label>
              <div className="grid grid-cols-2 gap-2">
                {LOCAL_RUBROS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setRubro(item)}
                    className={`px-3 py-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer ${
                      rubro === item
                        ? "border-orange-500 bg-orange-50 text-orange-800"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                  WhatsApp de pedidos / contacto
                </label>
                <input
                  type="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="+56 9 1234 5678"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-orange-500 focus:outline-none text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                  Dirección (opcional)
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Ej: Av. Providencia 1234"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-orange-500 focus:outline-none text-sm text-slate-900"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 2A: MENU THEME */}
        {currentStep === "menu_theme" && (
          <div className="space-y-3">
            <p className="text-xs font-bold text-slate-600 mb-2">
              Elige el estilo visual inicial de tu Carta QR (puedes cambiarlo cuando quieras):
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.values(MENU_THEMES).map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setMenuTheme(theme.id as MenuThemeId)}
                  className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    menuTheme === theme.id
                      ? "border-orange-500 bg-orange-50/50 shadow-sm"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <p className="text-sm font-black text-slate-900">
                    {theme.emoji} {theme.name}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1 leading-snug">{theme.tagline}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* STEP 2B: FIDELIZA SETUP */}
        {currentStep === "fideliza_setup" && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                Nombre de tu Club de Fidelización *
              </label>
              <input
                type="text"
                value={programName}
                onChange={(e) => setProgramName(e.target.value)}
                placeholder="Ej: Club Cafetero VIP"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-emerald-500 focus:outline-none text-sm font-medium text-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                  Sellos para ganar premio
                </label>
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={targetGoal}
                  onChange={(e) => setTargetGoal(Number(e.target.value))}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-emerald-500 focus:outline-none text-sm font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                  PIN de Caja (4 a 6 dígitos) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={cashierPin}
                  onChange={(e) => setCashierPin(e.target.value.replace(/\D/g, ""))}
                  placeholder="1234"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-emerald-500 focus:outline-none text-sm font-mono font-bold text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                Premio al completar la tarjeta *
              </label>
              <input
                type="text"
                value={rewardTitle}
                onChange={(e) => setRewardTitle(e.target.value)}
                placeholder="Ej: 1 café grande gratis o 20% de descuento"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-emerald-500 focus:outline-none text-sm text-slate-900"
              />
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="mt-8 flex items-center justify-between gap-3">
          {stepIdx > 0 ? (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="px-5 py-3 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-50 cursor-pointer"
            >
              ← Atrás
            </button>
          ) : (
            <div />
          )}

          {isLastStep ? (
            <button
              type="button"
              onClick={handleFinish}
              disabled={saving || !canContinue()}
              className="px-6 py-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer"
            >
              {saving ? "Guardando..." : "Finalizar y entrar a mi panel →"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIdx((i) => i + 1)}
              disabled={!canContinue()}
              className="px-6 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider transition-all cursor-pointer"
            >
              Continuar →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
