"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createUserWithEmailAndPassword, signInWithPopup, type User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db, googleProvider } from "../../lib/firebase";
import TENVIKALogo from "../../components/TENVIKALogo";
import {
  getPrimaryModuleRoute,
  type ContractedModules,
} from "../../lib/saas-modules";
import {
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Store,
  User,
  Mail,
  Lock,
  Tag,
  Megaphone,
  QrCode,
  Gift,
} from "lucide-react";

const RUBRO_OPTIONS = [
  "Gastronomía / Restaurante / Cafetería",
  "Belleza / Peluquería / Estética",
  "Salud / Clínica / Dental / Veterinaria",
  "Comercio / Tienda / Retail",
  "Servicios Profesionales / Consultoría",
  "Deporte / Gimnasio / Bienestar",
  "Automotriz / Taller / Hogar",
  "Otro rubro",
];

export default function PruebaGratisPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);

  // Paso 1: Datos del cliente y negocio
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [rubro, setRubro] = useState(RUBRO_OPTIONS[0]);
  const [customRubro, setCustomRubro] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Paso 2: Selección de módulos (puede elegir 1, 2 o los 3)
  const [modules, setModules] = useState<ContractedModules>({
    marketing: true,
    qr: true,
    fideliza: true,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const selectedCount =
    Number(modules.marketing) + Number(modules.qr) + Number(modules.fideliza);

  const toggleModule = (key: keyof ContractedModules) => {
    setModules((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleGoogleSignIn = async () => {
    setError("");
    setGoogleLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const u = cred.user;
      const existingSnap = await getDoc(doc(db, "users", u.uid));
      if (existingSnap.exists() && existingSnap.data()?.onboardingCompleted) {
        router.replace("/automatizacion-rrss/panel");
        return;
      }
      setGoogleUser(u);
      if (u.displayName && !name.trim()) setName(u.displayName);
      if (u.email) setEmail(u.email);
    } catch (err: any) {
      if (err?.code !== "auth/popup-closed-by-user") {
        setError(err?.message || "No se pudo iniciar sesión con Google.");
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim() || !company.trim() || !email.trim() || (!googleUser && password.length < 6)) {
      setError(
        googleUser
          ? "Completa tu nombre y el nombre de tu negocio para continuar."
          : "Completa tu nombre, negocio, correo y una contraseña de al menos 6 caracteres."
      );
      return;
    }
    setStep(2);
  };

  const handleSubmit = async () => {
    if (selectedCount === 0) {
      setError("Selecciona al menos una solución para activar tu prueba gratis.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const finalRubro =
        rubro === "Otro rubro" && customRubro.trim() ? customRubro.trim() : rubro;

      const resolvedEmail = (googleUser?.email || email).trim().toLowerCase();
      let uid = googleUser?.uid || "";

      if (!uid) {
        const cred = await createUserWithEmailAndPassword(auth, resolvedEmail, password);
        uid = cred.user.uid;
      }

      const now = new Date();
      const trialEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

      const defaultProfile = {
        id: "default",
        name: company.trim(),
        businessName: company.trim(),
        rubro: finalRubro,
        businessType: finalRubro,
        email: resolvedEmail,
        icon: "🏢",
        contractedModules: modules,
        menuDigitalEnabled: modules.qr,
        fidelizacionEnabled: modules.fideliza,
      };

      await setDoc(doc(db, "users", uid), {
        uid,
        name: name.trim(),
        company: company.trim(),
        rubro: finalRubro,
        email: resolvedEmail,
        role: "owner",
        plan: "free",
        subscriptionStatus: "trial",
        trialDays: 7,
        trialStartedAt: now.toISOString(),
        trialEndsAt: trialEnd.toISOString(),
        contractedModules: modules,
        menuDigitalEnabled: modules.qr,
        fidelizacionEnabled: modules.fideliza,
        profiles: [defaultProfile],
        onboardingCompleted: true,
        source: "prueba_gratis_landing",
        createdAt: serverTimestamp(),
      }, { merge: true });

      router.replace("/automatizacion-rrss/panel/bienvenida");
    } catch (err: any) {
      console.error("[PRUEBA GRATIS] Error creating account:", err);
      if (err?.code === "auth/operation-not-allowed") {
        setError("El registro con correo y contraseña no está habilitado en este momento. Vuelve al paso 1 y usa 'Continuar con Google'.");
      } else if (err?.code === "auth/email-already-in-use") {
        setError("Este correo ya tiene una cuenta en TENVIKA. Inicia sesión para entrar a tu panel.");
      } else if (err?.code === "auth/weak-password") {
        setError("La contraseña debe tener al menos 6 caracteres.");
      } else if (err?.code === "auth/invalid-email") {
        setError("El correo electrónico no tiene un formato válido.");
      } else {
        setError(err?.message || "No se pudo crear tu cuenta. Intenta nuevamente.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="theme-coral min-h-screen bg-[#F6F4EF] text-[#181715] flex flex-col selection:bg-[#E04F26]/15 selection:text-[#E04F26]"
      style={{ fontFamily: "var(--font-manrope), sans-serif" }}
    >
      {/* Top Bar */}
      <header className="w-full border-b border-[#DFDAD0] bg-white/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="hover:opacity-90 transition-opacity shrink-0">
            <TENVIKALogo variant="light" height={38} width={180} priority />
          </Link>
          <Link
            href="/login"
            className="text-xs sm:text-sm font-bold text-[#635E57] hover:text-[#181715] transition-colors"
          >
            ¿Ya tienes cuenta? <span className="text-[#E04F26]">Iniciar sesión →</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 pb-16">
        <div className="w-full max-w-2xl">
          {/* Header Badge */}
          <div className="text-center mb-8">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#E04F26]/10 border border-[#E04F26]/25 text-[#E04F26] text-xs font-black uppercase tracking-widest mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              Prueba Gratis · 7 Días sin tarjeta
            </span>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-[#181715]">
              {step === 1
                ? "Activa tu prueba gratis en 1 minuto"
                : "Elige qué quieres probar gratis"}
            </h1>
            <p className="text-[#635E57] text-sm md:text-base mt-2 max-w-lg mx-auto">
              {step === 1
                ? "Cuéntanos de tu negocio y deja todo listo para probar TENVIKA sin compromiso."
                : "Puedes activar una solución, combinar dos o probar los 3 módulos completos."}
            </p>
          </div>

          {/* Stepper */}
          <div className="flex items-center justify-center gap-3 mb-8 text-xs font-bold">
            <div
              className={`px-3.5 py-1.5 rounded-full transition-colors ${
                step === 1
                  ? "bg-[#E04F26] text-white shadow-sm"
                  : "bg-emerald-50 text-emerald-700 border border-emerald-200"
              }`}
            >
              1. Tu Negocio
            </div>
            <div className="w-8 h-[2px] bg-[#DFDAD0]" />
            <div
              className={`px-3.5 py-1.5 rounded-full transition-colors ${
                step === 2
                  ? "bg-[#E04F26] text-white shadow-sm"
                  : "bg-[#ECE8E0] text-[#635E57] border border-[#DFDAD0]"
              }`}
            >
              2. Módulos a Probar
            </div>
          </div>

          {/* Card */}
          <div className="bg-white text-[#181715] rounded-3xl p-6 md:p-8 shadow-sm border border-[#DFDAD0]">
            {error && (
              <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {error}
              </div>
            )}

            {step === 1 ? (
              <form onSubmit={handleNextStep} className="space-y-4">
                {!googleUser ? (
                  <>
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={googleLoading}
                      className="w-full flex items-center justify-center gap-3 bg-white border border-[#DFDAD0] hover:border-[#181715]/30 hover:bg-[#FAF8F4] text-[#181715] py-3 rounded-xl transition-colors font-bold text-sm cursor-pointer"
                    >
                      <svg className="w-5 h-5" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                      </svg>
                      {googleLoading ? "Conectando con Google..." : "Continuar con Google"}
                    </button>
                    <div className="flex items-center gap-3 py-1">
                      <div className="h-px bg-[#DFDAD0] flex-1" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#635E57]">
                        o con tu correo
                      </span>
                      <div className="h-px bg-[#DFDAD0] flex-1" />
                    </div>
                  </>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between gap-2">
                    <span>✓ Conectado con Google ({googleUser.email})</span>
                    <button
                      type="button"
                      onClick={() => setGoogleUser(null)}
                      className="text-emerald-700 underline hover:text-emerald-900 cursor-pointer"
                    >
                      Cambiar
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
                      Tu Nombre
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ej: Camila Rojas"
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-500 outline-none text-sm font-semibold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
                      Nombre del Negocio o Local
                    </label>
                    <div className="relative">
                      <Store className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        required
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder="Ej: Cafetería Central"
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-500 outline-none text-sm font-semibold"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
                    Rubro de tu Negocio
                  </label>
                  <div className="relative">
                    <Tag className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <select
                      value={rubro}
                      onChange={(e) => setRubro(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-500 outline-none text-sm font-semibold"
                    >
                      {RUBRO_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  {rubro === "Otro rubro" && (
                    <input
                      type="text"
                      value={customRubro}
                      onChange={(e) => setCustomRubro(e.target.value)}
                      placeholder="Escribe tu rubro..."
                      className="mt-2 w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-500 outline-none text-sm font-semibold"
                    />
                  )}
                </div>

                <div className={`grid grid-cols-1 ${googleUser ? "" : "sm:grid-cols-2"} gap-4`}>
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
                      Correo Electrónico
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        type="email"
                        required
                        readOnly={Boolean(googleUser)}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="tu@negocio.cl"
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-500 outline-none text-sm font-semibold read-only:opacity-75"
                      />
                    </div>
                  </div>

                  {!googleUser && (
                    <div>
                      <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
                        Crea una Contraseña
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Mínimo 6 caracteres"
                          className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-500 outline-none text-sm font-semibold"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full mt-2 py-4 rounded-2xl bg-[#E04F26] hover:bg-[#c8431e] text-white font-black text-base flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  Continuar y elegir módulos
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                {[
                  {
                    key: "marketing" as const,
                    Icon: Megaphone,
                    iconBg: "bg-[#E04F26]/10 text-[#E04F26]",
                    title: "TENVIKA Marketing",
                    desc: "Calendario editorial, gráficas comerciales, Reels y publicación automática en tus redes con nuestros agentes.",
                  },
                  {
                    key: "qr" as const,
                    Icon: QrCode,
                    iconBg: "bg-emerald-50 text-emerald-700",
                    title: "TENVIKA Carta QR",
                    desc: "Carta digital interactiva con fotos, precios, carga masiva, disponibilidad en vivo y QR imprimible.",
                  },
                  {
                    key: "fideliza" as const,
                    Icon: Gift,
                    iconBg: "bg-amber-50 text-amber-700",
                    title: "TENVIKA Fideliza",
                    desc: "Club VIP de sellos y puntos sin descargar apps + Terminal de Caja con PIN antifraude.",
                  },
                ].map((item) => {
                  const active = modules[item.key];
                  const IconComponent = item.Icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleModule(item.key)}
                      className={`w-full text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-4 cursor-pointer ${
                        active
                          ? "border-[#E04F26] bg-[#FFF8F5] shadow-xs"
                          : "border-[#DFDAD0] bg-[#FAF8F4] hover:border-[#C5BEB2]"
                      }`}
                    >
                      <span
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${item.iconBg}`}
                      >
                        <IconComponent className="w-5 h-5" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-base font-black text-[#181715]">
                            {item.title}
                          </span>
                          <CheckCircle2
                            className={`w-5 h-5 shrink-0 ${
                              active ? "text-[#E04F26]" : "text-[#C5BEB2]"
                            }`}
                          />
                        </div>
                        <p className="text-xs text-[#635E57] mt-1 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}

                <div className="pt-3 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-5 py-3.5 rounded-2xl border border-[#DFDAD0] text-[#635E57] hover:bg-[#F6F4EF] font-bold text-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Volver
                  </button>
                  <button
                    type="button"
                    disabled={loading || selectedCount === 0}
                    onClick={handleSubmit}
                    className="flex-1 py-3.5 rounded-2xl bg-[#181715] hover:bg-[#E04F26] disabled:bg-slate-300 text-white font-black text-sm md:text-base flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                  >
                    {loading
                      ? "Creando tu cuenta..."
                      : `Comenzar Prueba Gratis (${selectedCount} ${
                          selectedCount === 1 ? "módulo" : "módulos"
                        })`}
                    {!loading && <ArrowRight className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
