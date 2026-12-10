"use client";
import { useState, useEffect, Suspense } from "react";
import { createUserWithEmailAndPassword, signInWithPopup, onAuthStateChanged } from "firebase/auth";
import { auth, db, googleProvider } from "../../lib/firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import LogoMark from "../../components/LogoMark";
import BrandHeader from "../../components/BrandHeader";
import BrandFooter from "../../components/BrandFooter";
import {
  resolveInitialModulesFromParams,
  getRegistrationSubtitle,
} from "../../lib/module-onboarding";
import { getPrimaryModuleRoute, resolveContractedModules } from "../../lib/saas-modules";

function RegistroContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const plan = searchParams.get("plan") || "free";
  const billing = searchParams.get("billing") || "mensual";
  const moduleParam = searchParams.get("module") || "";
  const initialModules = resolveInitialModulesFromParams({
    moduleParam,
    planParam: plan,
  });

  const [currentUser, setCurrentUser] = useState<any>(null);
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u) {
        setCurrentUser(u);
        setEmail(u.email || "");
        setName(u.displayName || "");
        
        // Verificar si ya tiene datos en DB
        const userDoc = await getDoc(doc(db, "users", u.uid));
        if (userDoc.exists()) {
          const userData = userDoc.data();
          if (userData.onboardingCompleted) {
            // Ya está registrado y completó onboarding, redirigir directo a MP o App
            const resolvedMods = resolveContractedModules(userData, userData.profiles?.[0]);
            await handlePostRegistration(u.uid, u.email || "", plan, billing === "anual", resolvedMods);
          } else {
            // No ha completado onboarding
            const modQuery = moduleParam ? `&module=${encodeURIComponent(moduleParam)}` : "";
            router.push(`/onboarding?plan=${encodeURIComponent(plan)}&billing=${encodeURIComponent(billing)}${modQuery}`);
          }
        }
      }
      setAuthChecked(true);
    });
    return () => unsub();
  }, [plan, billing, moduleParam]);

  const handlePostRegistration = async (
    uid: string,
    userEmail: string,
    selectedPlan: string,
    isAnnual: boolean,
    resolvedMods = initialModules
  ) => {
    if (selectedPlan === "free" || !selectedPlan) {
      router.push(getPrimaryModuleRoute(resolvedMods));
      return;
    }
    router.push(`/confirmar-plan?plan=${encodeURIComponent(selectedPlan)}&billing=${isAnnual ? "anual" : "mensual"}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      let uid = "";
      let userEmail = "";

      if (currentUser) {
        uid = currentUser.uid;
        userEmail = currentUser.email || email;
      } else {
        const creds = await createUserWithEmailAndPassword(auth, email, password);
        uid = creds.user.uid;
        userEmail = creds.user.email || email;
      }

      const adminEmails = ["admin@santisoft.cl", "diemoroy@gmail.com", "spalezcom@gmail.com", "santisoftai@gmail.com"];
      const userDocRef = doc(db, "users", uid);
      const existingDoc = await getDoc(userDocRef);
      const existingRole = existingDoc.exists() ? existingDoc.data()?.role : undefined;
      const resolvedRole = adminEmails.includes(userEmail.toLowerCase().trim()) ? "admin" : (existingRole || "user");

      // Guardar en DB con prueba gratuita de exactamente 7 días
      await setDoc(userDocRef, {
        email: userEmail,
        name: name,
        phone: phone,
        company: company,
        role: resolvedRole,
        plan: existingDoc.exists() && existingDoc.data()?.plan ? existingDoc.data()?.plan : "free", // MP webhook will upgrade this later if paid
        contractedModules: existingDoc.exists() && existingDoc.data()?.contractedModules ? existingDoc.data()?.contractedModules : initialModules,
        ...(initialModules.qr ? { menuDigitalEnabled: true } : {}),
        ...(initialModules.fideliza ? { fidelizacionEnabled: true } : {}),
        categoriesAllowed: ["all"],
        createdAt: existingDoc.exists() && existingDoc.data()?.createdAt ? existingDoc.data()?.createdAt : serverTimestamp(),
        trialStartedAt: existingDoc.exists() && existingDoc.data()?.trialStartedAt ? existingDoc.data()?.trialStartedAt : serverTimestamp(),
        trialEndsAt: existingDoc.exists() && existingDoc.data()?.trialEndsAt ? existingDoc.data()?.trialEndsAt : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        trialDays: 7,
        registeredApps: ["automatizacion"]
      }, { merge: true });

      // Redirigir al wizard de onboarding para configurar la marca/local
      const modQuery = moduleParam ? `&module=${encodeURIComponent(moduleParam)}` : "";
      router.push(`/onboarding?plan=${encodeURIComponent(plan)}&billing=${encodeURIComponent(billing)}${modQuery}`);

    } catch (err: any) {
      console.error(err);
      setError(err.message || "Ocurrió un error al registrarte.");
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      const u = res.user;
      const userDocRef = doc(db, "users", u.uid);
      const existingDoc = await getDoc(userDocRef);
      if (!existingDoc.exists()) {
        const adminEmails = ["admin@santisoft.cl", "diemoroy@gmail.com", "spalezcom@gmail.com", "santisoftai@gmail.com"];
        const resolvedRole = adminEmails.includes((u.email || "").toLowerCase().trim()) ? "admin" : "user";
        await setDoc(userDocRef, {
          email: u.email || "",
          name: u.displayName || "Usuario Nuevo",
          phone: "",
          company: "",
          role: resolvedRole,
          plan: "free",
          contractedModules: initialModules,
          ...(initialModules.qr ? { menuDigitalEnabled: true } : {}),
          ...(initialModules.fideliza ? { fidelizacionEnabled: true } : {}),
          categoriesAllowed: ["all"],
          createdAt: serverTimestamp(),
          trialStartedAt: serverTimestamp(),
          trialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          trialDays: 7,
          registeredApps: ["automatizacion"]
        }, { merge: true });
        router.push(moduleParam ? `/onboarding?module=${encodeURIComponent(moduleParam)}` : "/onboarding");
        return;
      }
      setLoading(false);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-4 border-[#DD4B19] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const isPaidPlan = plan !== "free";

  return (
    <div className="landing-page-root relative overflow-x-hidden min-h-screen flex flex-col">
      <BrandHeader />

      <div className="flex-1 flex items-center justify-center p-4 font-sans mt-20 mb-20">
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-8 relative z-10">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-slate-800 font-serif">
            {isPaidPlan ? "Completa tu registro para continuar" : "Crea tu cuenta gratis"}
          </h1>
          <p className="text-slate-500 text-sm mt-2">
            {getRegistrationSubtitle({ moduleParam, planParam: plan })}
          </p>
        </div>

        {error && <div className="mb-6 p-4 bg-red-50 text-red-600 rounded-xl text-sm border border-red-100">{error}</div>}

        {!currentUser && (
          <button 
            type="button" 
            onClick={handleGoogle} 
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 bg-white border border-slate-200 text-slate-700 py-3 rounded-xl hover:bg-slate-50 transition-colors font-semibold mb-6"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continuar con Google
          </button>
        )}

        {!currentUser && (
          <div className="flex items-center gap-4 mb-6">
            <div className="h-px bg-slate-200 flex-1"></div>
            <span className="text-xs text-slate-400 font-medium">O CON CORREO</span>
            <div className="h-px bg-slate-200 flex-1"></div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-slate-700">Nombre completo</label>
            <input required type="text" value={name} onChange={e => setName(e.target.value)} disabled={loading} className="px-4 py-3 bg-slate-50 border border-slate-200 text-slate-900 rounded-xl focus:border-[#DD4B19] outline-none" />
          </div>

          {currentUser ? (
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-slate-700">Correo electrónico</label>
              <input required type="email" value={email} disabled className="px-4 py-3 bg-slate-100 border border-slate-200 text-slate-500 rounded-xl outline-none cursor-not-allowed" />
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-slate-700">Correo electrónico</label>
                <input required type="email" value={email} onChange={e => setEmail(e.target.value)} disabled={loading} className="px-4 py-3 bg-slate-50 border border-slate-200 text-slate-900 rounded-xl focus:border-[#DD4B19] outline-none" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-slate-700">Contraseña</label>
                <input required type="password" value={password} onChange={e => setPassword(e.target.value)} disabled={loading} className="px-4 py-3 bg-slate-50 border border-slate-200 text-slate-900 rounded-xl focus:border-[#DD4B19] outline-none" />
              </div>
            </>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-slate-700">Teléfono (WhatsApp)</label>
            <input required type="tel" value={phone} onChange={e => setPhone(e.target.value)} disabled={loading} className="px-4 py-3 bg-slate-50 border border-slate-200 text-slate-900 rounded-xl focus:border-[#DD4B19] outline-none" placeholder="+56 9 1234 5678" />
          </div>
          
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-slate-700">Nombre de tu empresa / marca</label>
            <input required type="text" value={company} onChange={e => setCompany(e.target.value)} disabled={loading} className="px-4 py-3 bg-slate-50 border border-slate-200 text-slate-900 rounded-xl focus:border-[#DD4B19] outline-none" />
          </div>

          <button type="submit" disabled={loading} className="mt-4 w-full bg-[#DD4B19] text-white font-bold py-3.5 rounded-xl hover:bg-[#c23e11] transition-colors flex items-center justify-center">
            {loading ? (
              <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin inline-block"></span>
            ) : (
              isPaidPlan ? "Continuar a Configuración" : "Comenzar Gratis"
            )}
          </button>
        </form>

        <div className="mt-5 text-center">
          <Link href="/login" className="text-sm font-semibold text-[#DD4B19] hover:underline">
            ¿Ya tienes cuenta? Inicia sesión aquí
          </Link>
        </div>

        <p className="text-center text-xs text-slate-400 mt-4">
          Al registrarte aceptas nuestros{" "}
          <Link href="/es/terminos" className="underline hover:text-slate-600">
            Términos de Servicio
          </Link>{" "}
          y{" "}
          <Link href="/es/privacidad" className="underline hover:text-slate-600">
            Política de Privacidad
          </Link>.
        </p>
      </div>
      </div>

      <BrandFooter />
    </div>
  );
}

export default function RegistroPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50"></div>}>
      <RegistroContent />
    </Suspense>
  );
}
