"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode, useMemo } from "react";
import { auth, db } from "../lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import {
  ContractedModules,
  SaasModuleId,
  resolveContractedModules,
  resolveMultiAccountCapabilities,
  hasModuleAccess,
  isGeneralAdmin,
  ModuleResolutionUserInput,
} from "../lib/saas-modules";
import { resolveSubscriptionExpiry, type SubscriptionExpiryInfo } from "../lib/plans";
import type { GastroAttribute } from "../lib/catalog-gastro";
import {
  type FidelizacionConfig,
  computeShortMerchantCode,
  DEFAULT_FIDELIZACION_CONFIG,
} from "../lib/fideliza-helpers";
import type { AccessibleAccountSummary } from "../lib/delegated-access";

const DELEGATED_UID_STORAGE_KEY = "tenvika_delegated_uid";

export type BusinessProfile = {
  id: string;
  name: string;
  icon?: string;
  network?: string;

  // Entidades Aisladas (Phase 6)
  facebookToken_enc?: string;
  iv_fb?: string;
  tag_fb?: string;
  facebookPageId?: string;
  facebookPageName?: string;
  metaAdAccountId?: string;

  instagramToken_enc?: string;
  iv_ig?: string;
  tag_ig?: string;
  instagramAccountId?: string;
  instagramUsername?: string;

  linkedinClientId_enc?: string;
  linkedinClientSecret_enc?: string;
  linkedinToken_enc?: string;
  linkedinUserToken_enc?: string;
  linkedinPersonUrn?: string;
  linkedinCompanyUrn?: string;
  metaUserToken_enc?: string;
  iv_li_id?: string;
  tag_li_id?: string;
  iv_li_secret?: string;
  tag_li_secret?: string;
  iv_li_token?: string;
  tag_li_token?: string;
  iv_li_user?: string;
  tag_li_user?: string;

  tiktokToken_enc?: string;
  iv_tt?: string;
  tag_tt?: string;
  tiktokRefreshToken_enc?: string;
  iv_tt_refresh?: string;
  tag_tt_refresh?: string;
  tiktokUsername?: string;
  tiktokRefreshExpiresAt?: number;
  tiktokTokenExpired?: boolean;
  metaTokenExpired?: boolean;
  linkedinTokenExpired?: boolean;
  
  googleBusinessName?: string;
  googleBusinessLocationPath?: string;
  googleBusinessToken_enc?: string;
  googleBusinessConnected?: boolean;

  youtubeConnected?: boolean;
  youtubeChannelName?: string;
  youtubeToken_enc?: string;
  youtubeRefreshToken_enc?: string;
  
  xConnected?: boolean;
  xUsername?: string;
  xToken_enc?: string;
  xRefreshToken_enc?: string;

  accounts?: Record<string, any>;
  
  metaTokenExpiresAt?: number;
  linkedinTokenExpiresAt?: number;
  tiktokTokenExpiresAt?: number;

  rubro?: string;
  website?: string;
  businessDescription?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  twitterUrl?: string;
  linkedinUrl?: string;
  logoUrl?: string;
  logoPrompt?: string;         // Descripción textual del logo generada por Gemini Vision
  email?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  businessName?: string;
  businessType?: string;
  logo?: string;
  visualIdentity?: any;
  tiktokDefaults?: any;
  includeWebsiteInCopy?: boolean;
  includeEmailInCopy?: boolean;
  includePhoneInCopy?: boolean;
  alwaysIncludeLogo?: boolean;
  promotions?: string;        // Nivel 1: Promociones y ofertas permanentes/frecuentes del local
  bannerStyle?: 'banner' | 'clean'; // Formato: 'banner' (cartel publicitario con textos) o 'clean' (sin textos superpuestos)
  photoTreatment?: 'clean' | 'agent'; // Tratamiento de foto: 'clean' (fotografía limpia/real de producto) o 'agent' (ajustada por nuestros agentes)
  // Carta Menú Digital & QR
  menuDigitalEnabled?: boolean;
  menuTheme?: 'dark_modern' | 'warm_cafe' | 'fresh_bistro' | 'vibrant_street' | 'minimal_clean';
  /** Atributos/etiquetas gastronómicas reutilizables y editables por el dueño del local */
  customGastroAttributes?: GastroAttribute[];
  // Programa de Fidelización & Club VIP
  fidelizacionEnabled?: boolean;
  fidelizacionConfig?: FidelizacionConfig;
  // Módulos SaaS contratados por este negocio
  contractedModules?: Partial<ContractedModules>;
  isTestProfile?: boolean;
  selectedPromptStyleIds?: string[];
  agentTone?: string;
  customAgentInstruction?: string;
  savedRadarContext?: string;
  latestFeedAudit?: any;
  feedScreenshotUrl?: string;
  // Account lock: records which social account IDs have been used in a publish (non-business plan protection)
  accountLocks?: {
    facebook?: string;   // facebookPageId
    instagram?: string;  // instagramAccountId
    tiktok?: string;     // tiktokUsername
  };
};

export type CatalogoItem = {
  id: string;
  name: string;
  description: string;
  type: 'producto' | 'servicio' | 'promocion';
  category?: string;
  subcategory?: string;
  price?: string;
  offerPrice?: string;
  includePriceInCopy?: boolean;
  imageUrl?: string;
  tags?: string[];
  profileId: string;
  active: boolean;
  createdAt?: any;
  /** Si es true, nuestros agentes usan la foto original sin retocarla ni regenerarla */
  keepOriginalPhoto?: boolean;
  /** Estilo tipográfico preferido para la sobreposición publicitaria */
  fontStyle?: 'script_handwritten' | 'bold_modern' | 'elegant_serif' | 'clean_minimal';
  /** IDs de productos o servicios asociados cuando este ítem es una promoción (1 o más, opcional) */
  linkedProductIds?: string[];
  /** Modo de imagen preferido para la promoción: con texto, sin texto o ambos */
  promoImageMode?: 'with_text' | 'without_text' | 'both';
  /** Disponibilidad en vivo para Carta QR (true = Disponible, false = Agotado) */
  available?: boolean;
  /** Atributos gastronómicos editables por el usuario (ej. Vegetariano, Sin Gluten, Porción: 350g) */
  gastroAttributes?: GastroAttribute[];
};

export {
  type FidelizacionConfig,
  computeShortMerchantCode,
  DEFAULT_FIDELIZACION_CONFIG,
};


function hasProfileBrandConfiguration(profile: BusinessProfile | null | undefined): boolean {
  if (!profile) return false;
  const hasSocial = Boolean(
    profile.facebookPageId ||
    profile.facebookToken_enc ||
    profile.instagramAccountId ||
    profile.instagramToken_enc ||
    profile.tiktokUsername ||
    profile.tiktokToken_enc ||
    profile.linkedinToken_enc ||
    profile.linkedinPersonUrn ||
    profile.linkedinCompanyUrn ||
    profile.googleBusinessConnected ||
    profile.youtubeConnected ||
    profile.xConnected
  );
  const hasIdentity = Boolean(
    profile.logoUrl ||
    profile.logo ||
    profile.rubro ||
    profile.businessDescription ||
    profile.website ||
    profile.whatsapp ||
    profile.phone ||
    profile.address ||
    profile.instagramUrl ||
    profile.facebookUrl ||
    profile.tiktokUrl ||
    profile.linkedinUrl ||
    profile.businessName
  );
  return hasSocial || hasIdentity;
}

type ProfileContextType = {
  activeProfile: BusinessProfile | null;
  profiles: BusinessProfile[];
  setActiveProfile: (profileId: string) => void;
  addProfile: (name: string, icon: string) => Promise<void>;
  deleteProfile: (profileId: string) => Promise<void>;
  updateActiveProfile: (updates: Partial<BusinessProfile>) => Promise<void>;
  updateProfileById: (profileId: string, updates: Partial<BusinessProfile>) => Promise<void>;
  loadProfiles: () => Promise<void>;
  isBusiness: boolean;
  planConfig: any;
  subscriptionExpiry: SubscriptionExpiryInfo | null;
  loading: boolean;
  contractedModules: ContractedModules;
  hasModule: (moduleId: SaasModuleId) => boolean;
  guiaRapidaSeen: boolean;
  markGuiaRapidaSeen: () => Promise<void>;
  // Gestión Delegada ("Administrado por Tenvika" y Colaboradores)
  authUserId: string | null;
  effectiveUserId: string | null;
  isDelegatedSession: boolean;
  delegatedAccount: AccessibleAccountSummary | null;
  accessibleAccounts: AccessibleAccountSummary[];
  switchToAccount: (targetUid: string) => Promise<void>;
  exitDelegatedAccount: () => Promise<void>;
  getAuthHeaders: () => Promise<Record<string, string>>;
};

const ProfileContext = createContext<ProfileContextType>({
  activeProfile: null,
  profiles: [],
  setActiveProfile: () => {},
  addProfile: async () => {},
  deleteProfile: async () => {},
  updateActiveProfile: async () => {},
  updateProfileById: async () => {},
  loadProfiles: async () => {},
  isBusiness: false,
  planConfig: null,
  subscriptionExpiry: null,
  loading: true,
  contractedModules: { marketing: true, qr: false, fideliza: false },
  hasModule: () => true,
  guiaRapidaSeen: true,
  markGuiaRapidaSeen: async () => {},
  authUserId: null,
  effectiveUserId: null,
  isDelegatedSession: false,
  delegatedAccount: null,
  accessibleAccounts: [],
  switchToAccount: async () => {},
  exitDelegatedAccount: async () => {},
  getAuthHeaders: async () => ({}),
});

export const ProfileProvider = ({ children }: { children: ReactNode }) => {
  const [activeProfileState, setActiveProfileState] = useState<BusinessProfile | null>(null);
  const [profiles, setProfiles] = useState<BusinessProfile[]>([]);
  const [isBusiness, setIsBusiness] = useState(false);
  const [planConfig, setPlanConfig] = useState<any>(null);
  const [subscriptionExpiry, setSubscriptionExpiry] = useState<SubscriptionExpiryInfo | null>(null);
  const [userRootMeta, setUserRootMeta] = useState<ModuleResolutionUserInput | null>(null);
  const [loading, setLoading] = useState(true);
  const [guiaRapidaSeen, setGuiaRapidaSeen] = useState(true);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [effectiveUserId, setEffectiveUserId] = useState<string | null>(null);
  const [accessibleAccounts, setAccessibleAccounts] = useState<AccessibleAccountSummary[]>([]);

  const delegatedAccount = useMemo(() => {
    if (!authUserId || !effectiveUserId || effectiveUserId === authUserId) return null;
    return accessibleAccounts.find((acc) => acc.uid === effectiveUserId) || null;
  }, [authUserId, effectiveUserId, accessibleAccounts]);

  const isDelegatedSession = Boolean(
    authUserId && effectiveUserId && effectiveUserId !== authUserId
  );

  const loadProfiles = async (overrideTargetUid?: string | null) => {
     if (!auth.currentUser) return;
     const currentUid = auth.currentUser.uid;
     setAuthUserId(currentUid);

     try {
       // 1. Cargar lista de cuentas delegadas accesibles (Administradas por Tenvika + Colaborador)
       let fetchedAccessible: AccessibleAccountSummary[] = [];
       let callerRole = "user";
       try {
         const token = await auth.currentUser.getIdToken();
         const accRes = await fetch("/api/account/accessible", {
           headers: { Authorization: `Bearer ${token}` },
         });
         if (accRes.ok) {
           const accPayload = await accRes.json();
           fetchedAccessible = Array.isArray(accPayload.accounts) ? accPayload.accounts : [];
           if (typeof accPayload.role === "string") callerRole = accPayload.role;
         }
       } catch (accErr) {
         console.warn("Could not load accessible delegated accounts:", accErr);
       }
       setAccessibleAccounts(fetchedAccessible);

       // 2. Resolver effectiveUserId (sesión propia vs cuenta delegada)
       let savedDelegatedUid: string | null = null;
       try {
         savedDelegatedUid = sessionStorage.getItem(DELEGATED_UID_STORAGE_KEY);
       } catch (_) {}

       let targetUid =
         overrideTargetUid !== undefined ? overrideTargetUid : savedDelegatedUid;

       // Validar que el targetUid siga siendo accesible
       if (targetUid && targetUid !== currentUid) {
         const stillAccessible = fetchedAccessible.some((a) => a.uid === targetUid);
         if (!stillAccessible) {
           targetUid = null;
           try {
             sessionStorage.removeItem(DELEGATED_UID_STORAGE_KEY);
           } catch (_) {}
         }
       }

       // Auto-landing para colaboradores sin servicio propio
       if (!targetUid && callerRole === "collaborator" && fetchedAccessible.length > 0) {
         targetUid = fetchedAccessible[0].uid;
         try {
           sessionStorage.setItem(DELEGATED_UID_STORAGE_KEY, targetUid);
         } catch (_) {}
       }

       const resolvedUid = targetUid || currentUid;
       setEffectiveUserId(resolvedUid);
       const operatingDelegated = resolvedUid !== currentUid;

       // 3. Fetch User Data (del usuario efectivo: propio o cliente delegado)
       const userDocRef = doc(db, "users", resolvedUid);
       const userDoc = await getDoc(userDocRef);
       
       // Fetch Plans Configuration
       const plansDoc = await getDoc(doc(db, "system_config", "plans"));
       const allPlans = plansDoc.exists() ? plansDoc.data() : {};
       
       if (userDoc.exists()) {
          const data = userDoc.data();
          const plan = data.plan || "free";
          const targetEmail = operatingDelegated
            ? data.email || ""
            : auth.currentUser.email || data.email || "";
          setUserRootMeta({
            role: data.role || "user",
            email: targetEmail,
            plan,
            contractedModules: data.contractedModules || null,
            menuDigitalEnabled: Boolean(data.menuDigitalEnabled),
            fidelizacionEnabled: Boolean(data.fidelizacionEnabled),
          });
          
          const currentPlanInfo = allPlans[plan] || allPlans['free'] || {};
          const { canMultiAccount, maxAccounts } = resolveMultiAccountCapabilities(
            {
              email: targetEmail,
              role: data.role || "user",
              plan,
              commercialMeta: data.commercialMeta,
              customLimits: data.customLimits,
            },
            currentPlanInfo
          );
          const isAdminUser = isGeneralAdmin(targetEmail, data.role || "user");
          setSubscriptionExpiry(resolveSubscriptionExpiry(data, isAdminUser));
          setPlanConfig({
            ...currentPlanInfo,
            planId: plan,
            multiAccount: canMultiAccount,
            maxAccounts,
          });
          setIsBusiness(canMultiAccount);

           let userProfiles: BusinessProfile[] = data.profiles || [];
           let needsUpdate = false;

           if (userProfiles.length === 0) {
              const defaultProfile: BusinessProfile = { 
                id: 'default', 
                name: data.company || data.name || 'Mi Cuenta Principal', 
                icon: '🏢'
              };
              userProfiles = [defaultProfile];
              needsUpdate = true;
           }

           // Robust Migration: Merge root data into the FIRST profile if it's missing tokens/data
           const firstP = userProfiles[0];
           if (data.facebookToken_enc && !firstP.facebookToken_enc) {
              firstP.facebookToken_enc = data.facebookToken_enc;
              firstP.iv_fb = data.iv_fb;
              firstP.tag_fb = data.tag_fb;
              firstP.facebookPageId = data.facebookPageId;
              needsUpdate = true;
           }
           if (data.instagramToken_enc && !firstP.instagramToken_enc) {
              firstP.instagramToken_enc = data.instagramToken_enc;
              firstP.iv_ig = data.iv_ig;
              firstP.tag_ig = data.tag_ig;
              firstP.instagramAccountId = data.instagramAccountId;
              needsUpdate = true;
           }
           if (data.website && !firstP.website) { firstP.website = data.website; needsUpdate = true; }
           if (data.facebookUrl && !firstP.facebookUrl) { firstP.facebookUrl = data.facebookUrl; needsUpdate = true; }
           if (data.instagramUrl && !firstP.instagramUrl) { firstP.instagramUrl = data.instagramUrl; needsUpdate = true; }
           if (data.tiktokUrl && !firstP.tiktokUrl) { firstP.tiktokUrl = data.tiktokUrl; needsUpdate = true; }
           if (data.twitterUrl && !firstP.twitterUrl) { firstP.twitterUrl = data.twitterUrl; needsUpdate = true; }
           if (data.linkedinUrl && !firstP.linkedinUrl) { firstP.linkedinUrl = data.linkedinUrl; needsUpdate = true; }
           if (data.logoUrl && !firstP.logoUrl) { firstP.logoUrl = data.logoUrl; needsUpdate = true; }

           if (needsUpdate) {
              updateDoc(userDocRef, { profiles: userProfiles }).catch(console.error);
           }
           
           setProfiles(userProfiles);
          
           // Get saved active profile from localStorage for persistence across reloads
           const savedActiveId = localStorage.getItem(`activeProfile_${resolvedUid}`);
           const realProfiles = userProfiles.filter(p => !p.isTestProfile && !p.id.startsWith("prof_test_"));

           const hasAnyConfiguredBrand =
             operatingDelegated ||
             realProfiles.length > 1 ||
             realProfiles.some((p) => hasProfileBrandConfiguration(p)) ||
             Boolean(data.onboardingCompleted);

           const alreadySeenInFirestore = Boolean(data.guiaRapidaSeen);
           setGuiaRapidaSeen(alreadySeenInFirestore || hasAnyConfiguredBrand);

           if (!operatingDelegated && !alreadySeenInFirestore && hasAnyConfiguredBrand) {
             updateDoc(userDocRef, { guiaRapidaSeen: true }).catch(console.error);
           }

           const found = (realProfiles.length > 0 ? realProfiles : userProfiles).find(p => p.id === savedActiveId);
           if (found && !found.isTestProfile && !found.id.startsWith("prof_test_")) {
              setActiveProfileState(found);
           } else if (realProfiles.length > 0) {
              setActiveProfileState(realProfiles[0]);
              localStorage.setItem(`activeProfile_${resolvedUid}`, realProfiles[0].id);
           } else {
              setActiveProfileState(userProfiles[0]);
              localStorage.setItem(`activeProfile_${resolvedUid}`, userProfiles[0].id);
           }
        }
      } catch(e) {
        console.error("Error loading profiles", e);
      } finally {
        setLoading(false);
      }
   };

   useEffect(() => {
     const unsub = onAuthStateChanged(auth, (user) => {
       if (user) {
         loadProfiles();
       } else {
         try {
           sessionStorage.removeItem(DELEGATED_UID_STORAGE_KEY);
         } catch (_) {}
         setAuthUserId(null);
         setEffectiveUserId(null);
         setAccessibleAccounts([]);
         setProfiles([]);
         setActiveProfileState(null);
         setGuiaRapidaSeen(true);
         setLoading(false);
       }
     });
     return () => unsub();
   }, []);

   const switchToAccount = useCallback(async (targetUid: string) => {
     if (!auth.currentUser || !targetUid) return;
     setLoading(true);
     try {
       if (targetUid === auth.currentUser.uid) {
         sessionStorage.removeItem(DELEGATED_UID_STORAGE_KEY);
         await loadProfiles(null);
       } else {
         sessionStorage.setItem(DELEGATED_UID_STORAGE_KEY, targetUid);
         await loadProfiles(targetUid);
       }
     } catch (e) {
       console.error("Error switching account", e);
       setLoading(false);
     }
   }, []);

   const exitDelegatedAccount = useCallback(async () => {
     if (!auth.currentUser) return;
     setLoading(true);
     try {
       sessionStorage.removeItem(DELEGATED_UID_STORAGE_KEY);
     } catch (_) {}
     await loadProfiles(null);
   }, []);

   const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
     if (!auth.currentUser) return {};
     const token = await auth.currentUser.getIdToken();
     const headers: Record<string, string> = {
       Authorization: `Bearer ${token}`,
     };
     if (effectiveUserId && effectiveUserId !== auth.currentUser.uid) {
       headers["X-Target-User-Id"] = effectiveUserId;
     }
     return headers;
   }, [effectiveUserId]);

   const markGuiaRapidaSeen = useCallback(async () => {
     setGuiaRapidaSeen(true);
     try {
       localStorage.setItem("santisoft_guia_rapida_seen", "true");
     } catch (_) {}
     if (!auth.currentUser) return;
     try {
       const userDocRef = doc(db, "users", auth.currentUser.uid);
       await updateDoc(userDocRef, { guiaRapidaSeen: true });
     } catch (e) {
       console.error("Error marking guiaRapidaSeen", e);
     }
   }, []);

  const setActiveProfile = (profileId: string) => {
     const p = profiles.find(x => x.id === profileId);
     const targetUid = effectiveUserId || auth.currentUser?.uid;
     if (p) {
        setActiveProfileState(p);
        if (targetUid) {
           localStorage.setItem(`activeProfile_${targetUid}`, p.id);
        }
     }
  };

  const addProfile = async (name: string, icon: string) => {
     if (!auth.currentUser) return;
     const targetUid = effectiveUserId || auth.currentUser.uid;
     try {
        const headers = await getAuthHeaders();
        const res = await fetch("/api/business/profiles/create", {
           method: "POST",
           headers: {
              "Content-Type": "application/json",
              ...headers
           },
           body: JSON.stringify({ name, icon })
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(payload.error || "Error al crear la cuenta");
        }

        if (payload.profile?.id) {
          localStorage.setItem(`activeProfile_${targetUid}`, payload.profile.id);
        }
        
        await loadProfiles(); // Reload everything from source of truth
     } catch (e) {
        console.error(e);
        throw e;
     }
  };

  const deleteProfile = async (profileId: string) => {
     if (!auth.currentUser) return;
     const targetUid = effectiveUserId || auth.currentUser.uid;
     if (profileId === "default") {
        throw new Error("No puedes eliminar tu cuenta principal.");
     }
     const userDocRef = doc(db, "users", targetUid);
     const userDoc = await getDoc(userDocRef);
     if (!userDoc.exists()) {
        throw new Error("Usuario no encontrado.");
     }
     const data = userDoc.data();
     const userProfiles: BusinessProfile[] = data.profiles || [];
     const realProfiles = userProfiles.filter((p) => !p.isTestProfile && !p.id.startsWith("prof_test_"));
     if (realProfiles.length <= 1) {
        throw new Error("Debes mantener al menos una cuenta activa.");
     }
     const updatedProfiles = userProfiles.filter((p) => p.id !== profileId);
     await updateDoc(userDocRef, { profiles: updatedProfiles });

     if (activeProfileState?.id === profileId) {
        const nextReal = updatedProfiles.find((p) => !p.isTestProfile && !p.id.startsWith("prof_test_")) || updatedProfiles[0];
        if (nextReal) {
           localStorage.setItem(`activeProfile_${targetUid}`, nextReal.id);
        }
     }
     await loadProfiles();
  };

  const stripUndefinedDeep = (value: any): any => {
    if (Array.isArray(value)) {
      return value
        .filter((item) => item !== undefined)
        .map((item) => stripUndefinedDeep(item));
    }
    if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
      const cleaned: Record<string, any> = {};
      for (const [k, v] of Object.entries(value)) {
        if (v !== undefined) {
          cleaned[k] = stripUndefinedDeep(v);
        }
      }
      return cleaned;
    }
    return value;
  };

  const updateActiveProfile = async (updates: Partial<BusinessProfile>) => {
    const targetUid = effectiveUserId || auth.currentUser?.uid;
    if (!targetUid || !activeProfileState) return;
    try {
      const userDocRef = doc(db, "users", targetUid);
      const userDoc = await getDoc(userDocRef);
      if (userDoc.exists()) {
        const data = userDoc.data();
        const userProfiles: BusinessProfile[] = data.profiles || [];
        const updatedProfiles = userProfiles.map((p) =>
          p.id === activeProfileState.id ? stripUndefinedDeep({ ...p, ...updates }) : stripUndefinedDeep(p)
        );
        await updateDoc(userDocRef, { profiles: updatedProfiles });
        await loadProfiles();
      }
    } catch (e) {
      console.error("Error updating active profile", e);
      throw e;
    }
  };

  const updateProfileById = async (profileId: string, updates: Partial<BusinessProfile>) => {
    const targetUid = effectiveUserId || auth.currentUser?.uid;
    if (!targetUid || !profileId) return;
    try {
      const userDocRef = doc(db, "users", targetUid);
      const userDoc = await getDoc(userDocRef);
      if (userDoc.exists()) {
        const data = userDoc.data();
        const userProfiles: BusinessProfile[] = data.profiles || [];
        const updatedProfiles = userProfiles.map((p) =>
          p.id === profileId ? stripUndefinedDeep({ ...p, ...updates }) : stripUndefinedDeep(p)
        );
        await updateDoc(userDocRef, { profiles: updatedProfiles });
        await loadProfiles();
      }
    } catch (e) {
      console.error("Error updating profile by id", e);
      throw e;
    }
  };

  const contractedModules = useMemo<ContractedModules>(() => {
    const hasExplicitProfileModules =
      activeProfileState?.contractedModules &&
      typeof activeProfileState.contractedModules === "object" &&
      (typeof activeProfileState.contractedModules.marketing === "boolean" ||
        typeof activeProfileState.contractedModules.qr === "boolean" ||
        typeof activeProfileState.contractedModules.fideliza === "boolean");
    const isAdminUser = isGeneralAdmin(userRootMeta?.email, userRootMeta?.role);
    return resolveContractedModules(
      userRootMeta,
      activeProfileState,
      isAdminUser && !hasExplicitProfileModules
    );
  }, [userRootMeta, activeProfileState]);

  const hasModule = (moduleId: SaasModuleId): boolean => {
    return hasModuleAccess(contractedModules, moduleId);
  };

  return (
    <ProfileContext.Provider value={{ 
      activeProfile: activeProfileState, 
      profiles, 
      setActiveProfile, 
      addProfile,
      deleteProfile, 
      updateActiveProfile,
      updateProfileById,
      loadProfiles, 
      isBusiness, 
      planConfig,
      subscriptionExpiry,
      loading,
      contractedModules,
      hasModule,
      guiaRapidaSeen,
      markGuiaRapidaSeen,
      authUserId,
      effectiveUserId,
      isDelegatedSession,
      delegatedAccount,
      accessibleAccounts,
      switchToAccount,
      exitDelegatedAccount,
      getAuthHeaders,
    }}>
      {children}
    </ProfileContext.Provider>
  );
};

export const useProfile = () => useContext(ProfileContext);
