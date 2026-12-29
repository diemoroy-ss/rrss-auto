"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { getMaxConnectedNetworks, canConnectMoreNetworks, getPlanConfig } from "../../../../lib/plans";
import { auth, db, storage } from "../../../../lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { useProfile } from "../../../../contexts/ProfileContext";
import StatusModal from "../../../../components/StatusModal";
import TabMarca from "./TabMarca";
import TabContacto from "./TabContacto";
import CollaboratorsManager from "../../../../components/panel/CollaboratorsManager";
import TabConexiones from "./TabConexiones";
import TabIdentidadVisual from "./TabIdentidadVisual";
import { BrandVisualIdentity } from "../../../../lib/prompt-templates";
import { removeLogoBackground } from "../../../../lib/logo-bg-remover";
import TikTokPostSettings, { TikTokSettingsState, DEFAULT_TIKTOK_SETTINGS } from "../../../../components/crear/TikTokPostSettings";

function getExpirationText(timestamp?: number) {
  if (!timestamp) return { text: "Vigencia Desconocida", color: "text-slate-500", bg: "bg-slate-100", isExpired: false, isUnknown: true };
  const now = Date.now();
  const diff = timestamp - now;
  if (diff <= 0) return { text: "Expirado", color: "text-rose-500", bg: "bg-rose-100", isExpired: true };
  
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days > 0) return { text: `Expira en ${days} día${days !== 1 ? 's' : ''}`, color: days < 7 ? "text-amber-600" : "text-emerald-600", bg: days < 7 ? "bg-amber-100" : "bg-emerald-100", isExpired: false };
  
  const hours = Math.floor(diff / (1000 * 60 * 60));
  if (hours > 0) return { text: `Expira en ${hours} h`, color: "text-amber-600", bg: "bg-amber-100", isExpired: false };
  
  return { text: "Expira pronto", color: "text-amber-600", bg: "bg-amber-100", isExpired: false };
}

// Helper components para Modales de Selección
function MetaSelectionModal({ isOpen, onClose, onSelect, profileId }: any) {
  const [pages, setPages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPage, setSelectedPage] = useState<any>(null);

  const [debugInfo, setDebugInfo] = useState<any>(null);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      setError("");
      setDebugInfo(null);
      // Fetch pages
      auth.currentUser?.getIdToken().then(token => {
        fetch(`/api/auth/meta/pages?profileId=${profileId}`, {
          headers: { Authorization: `Bearer ${token}` }
        })
        .then(res => res.json())
        .then(data => {
          if (data.error) throw new Error(data.error);
          if (data._debug) setDebugInfo(data._debug);
          setPages(data.data || []);
        })
        .catch(err => setError(err.message))
        .finally(() => setLoading(false));
      });
    }
  }, [isOpen, profileId]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl relative max-h-[92dvh] flex flex-col my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-2">
          <h3 className="text-xl sm:text-2xl font-black text-slate-900">Selecciona tu Página</h3>
          <button 
            type="button" 
            onClick={onClose} 
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center font-bold transition-colors shrink-0"
          >
            ✕
          </button>
        </div>
        <p className="text-slate-500 mb-6 text-xs sm:text-sm">Elige qué Página de Facebook y Cuenta de Instagram conectar.</p>
        
        <div className="overflow-y-auto flex-1 pr-1 custom-scrollbar">
          {loading ? (
            <div className="py-10 flex justify-center"><div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div></div>
          ) : error ? (
            <div className="p-4 bg-rose-50 text-rose-600 rounded-xl font-bold text-sm">{error}</div>
          ) : pages.length === 0 ? (
            <div className="space-y-3">
              <div className="p-4 bg-amber-50 text-amber-600 rounded-xl font-bold text-sm">No se encontraron páginas de Facebook. Asegúrate de tener permisos de administrador.</div>
              {debugInfo && (
                <details className="text-xs bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <summary className="font-bold text-slate-500 cursor-pointer">🔍 Debug Info (compartir con soporte)</summary>
                  <pre className="mt-2 text-slate-600 overflow-auto max-h-48 whitespace-pre-wrap">{JSON.stringify(debugInfo, null, 2)}</pre>
                </details>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {pages.map(p => (
                <label key={p.id} className={`flex items-center gap-4 p-4 border-2 rounded-2xl cursor-pointer transition-colors ${selectedPage?.id === p.id ? 'border-indigo-600 bg-indigo-50' : 'border-slate-100 hover:border-indigo-200 hover:bg-slate-50'}`}>
                  <input type="radio" name="meta_page" checked={selectedPage?.id === p.id} onChange={() => setSelectedPage(p)} className="hidden" />
                  {p.picture?.data?.url ? (
                    <img src={p.picture.data.url} alt={p.name} className="w-10 h-10 rounded-full flex-shrink-0 object-cover border border-slate-100" />
                  ) : p.instagram_business_account?.profile_picture_url ? (
                    <img src={p.instagram_business_account.profile_picture_url} alt={p.name} className="w-10 h-10 rounded-full flex-shrink-0 object-cover border border-slate-100" />
                  ) : (
                    <div className="w-10 h-10 bg-slate-200 rounded-full flex-shrink-0 flex items-center justify-center font-bold text-slate-500">{p.name.charAt(0)}</div>
                  )}
                  <div className="flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-black text-blue-600 bg-blue-50 border border-blue-100 px-2.5 py-0.5 rounded-md uppercase tracking-wider">Facebook Page</span>
                      <span className="font-extrabold text-slate-900 text-sm leading-tight">{p.name}</span>
                    </div>
                    {p.instagram_business_account ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-black text-pink-600 bg-pink-50 border border-pink-100 px-2.5 py-0.5 rounded-md uppercase tracking-wider">Instagram Business</span>
                        <span className="text-xs text-slate-600 font-bold">@{p.instagram_business_account.username}</span>
                      </div>
                    ) : (
                      <div className="text-[10px] font-black text-amber-600 bg-amber-50 border border-amber-100 px-2.5 py-0.5 rounded-md uppercase tracking-wider">
                        ⚠️ Sin Instagram Vinculado
                      </div>
                    )}
                  </div>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end gap-3 shrink-0">
          <button onClick={onClose} className="px-4 sm:px-5 py-2.5 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-colors text-xs sm:text-sm">Cancelar</button>
          <button onClick={() => onSelect(selectedPage)} disabled={!selectedPage} className="px-4 sm:px-5 py-2.5 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-colors text-xs sm:text-sm">Guardar Conexión</button>
        </div>
      </div>
    </div>
  );
}

function LinkedInSelectionModal({ isOpen, onClose, onSelect, profileId }: any) {
  const [pages, setPages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPage, setSelectedPage] = useState<any>(null); // null means personal profile

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      setError("");
      auth.currentUser?.getIdToken().then(token => {
        fetch(`/api/auth/linkedin/pages?profileId=${profileId}`, {
          headers: { Authorization: `Bearer ${token}` }
        })
        .then(res => res.json())
        .then(data => {
          if (data.error) throw new Error(data.error);
          setPages(data.data || []);
        })
        .catch(err => setError(err.message))
        .finally(() => setLoading(false));
      });
    }
  }, [isOpen, profileId]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl relative max-h-[92dvh] flex flex-col my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-2">
          <h3 className="text-xl sm:text-2xl font-black text-slate-900">Selecciona tu Perfil de LinkedIn</h3>
          <button 
            type="button" 
            onClick={onClose} 
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center font-bold transition-colors shrink-0"
          >
            ✕
          </button>
        </div>
        <p className="text-slate-500 mb-6 text-xs sm:text-sm">Elige dónde deseas publicar tus posts automáticamente.</p>
        
        <div className="overflow-y-auto flex-1 pr-1 custom-scrollbar">
          {loading ? (
            <div className="py-10 flex justify-center"><div className="w-8 h-8 border-4 border-[#0077b5] border-t-transparent rounded-full animate-spin"></div></div>
          ) : error ? (
            <div className="p-4 bg-rose-50 text-rose-600 rounded-xl font-bold text-sm">{error}</div>
          ) : (
            <div className="space-y-3">
              <label className={`flex items-center gap-4 p-4 border-2 rounded-2xl cursor-pointer transition-colors ${selectedPage === null ? 'border-[#0077b5] bg-sky-50' : 'border-slate-100 hover:border-sky-100 hover:bg-slate-50'}`}>
                <input type="radio" name="li_page" checked={selectedPage === null} onChange={() => setSelectedPage(null)} className="hidden" />
                <div className="w-10 h-10 bg-[#0077b5] text-white rounded-full flex-shrink-0 flex items-center justify-center font-bold">👤</div>
                <div className="flex-1">
                  <p className="font-bold text-slate-900 text-sm sm:text-base">Perfil Personal</p>
                  <p className="text-xs text-slate-500 font-medium">Publicar como tú mismo.</p>
                </div>
              </label>

              {pages.map(p => (
                <label key={p.id} className={`flex items-center gap-4 p-4 border-2 rounded-2xl cursor-pointer transition-colors ${selectedPage?.id === p.id ? 'border-[#0077b5] bg-sky-50' : 'border-slate-100 hover:border-sky-100 hover:bg-slate-50'}`}>
                  <input type="radio" name="li_page" checked={selectedPage?.id === p.id} onChange={() => setSelectedPage(p)} className="hidden" />
                  <div className="w-10 h-10 bg-slate-200 rounded-full flex-shrink-0 flex items-center justify-center font-bold text-slate-500">🏢</div>
                  <div className="flex-1">
                    <p className="font-bold text-slate-900 text-sm sm:text-base">{p.name}</p>
                    <p className="text-xs text-slate-500 font-medium">Página de Empresa</p>
                  </div>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end gap-3 shrink-0">
          <button onClick={onClose} className="px-4 sm:px-5 py-2.5 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-colors text-xs sm:text-sm">Cancelar</button>
          <button onClick={() => onSelect(selectedPage)} className="px-4 sm:px-5 py-2.5 rounded-xl font-bold text-white bg-[#0077b5] hover:bg-[#005582] transition-colors text-xs sm:text-sm">Guardar Conexión</button>
        </div>
      </div>
    </div>
  );
}

function TikTokDefaultSettingsModal({ isOpen, onClose, initialSettings, onSave }: {
  isOpen: boolean;
  onClose: () => void;
  initialSettings: TikTokSettingsState;
  onSave: (settings: TikTokSettingsState) => Promise<void>;
}) {
  const [settings, setSettings] = useState<TikTokSettingsState>(initialSettings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSettings(initialSettings);
    }
  }, [isOpen, initialSettings]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div 
        className="bg-white border border-slate-200 rounded-3xl max-w-xl w-full shadow-2xl flex flex-col max-h-[92dvh] my-auto animate-in fade-in zoom-in-95 duration-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Fijo */}
        <div className="flex items-center justify-between border-b border-slate-100 p-4 sm:p-5 bg-white shrink-0 sticky top-0 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-slate-900 flex items-center justify-center text-white shadow-sm shrink-0">
              <span className="text-xl">🎵</span>
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">Preferencias de TikTok Direct Post</h3>
              <p className="text-[11px] text-slate-500 font-medium truncate">Configura valores predeterminados de publicación.</p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            aria-label="Cerrar modal"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center font-bold transition-colors shrink-0 ml-2"
          >
            ✕
          </button>
        </div>

        {/* Contenido Scrolleable */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 custom-scrollbar">
          <TikTokPostSettings
            settings={settings}
            onChange={setSettings}
            isDefaultConfig={true}
            hideHeader={true}
            borderless={true}
          />
        </div>

        {/* Footer Fijo */}
        <div className="flex items-center justify-end gap-3 p-4 sm:p-5 border-t border-slate-100 bg-slate-50/90 backdrop-blur-sm shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 sm:px-5 py-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-200 transition-colors text-xs"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave(settings);
                onClose();
              } finally {
                setSaving(false);
              }
            }}
            className="px-5 sm:px-6 py-2.5 rounded-xl font-bold text-white bg-slate-900 hover:bg-black disabled:opacity-50 transition-all text-xs flex items-center gap-2 shadow-md"
          >
            {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : "💾 Guardar Preferencias"}
          </button>
        </div>
      </div>
    </div>
  );
}


function ConfigContent() {
  const { activeProfile, loadProfiles, isBusiness, planConfig, contractedModules } = useProfile();
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [activeTab, setActiveTab] = useState<'marca' | 'identidad-visual' | 'contacto' | 'conexiones'>('marca');
  const [user, setUser] = useState<any>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [message, setMessage] = useState<{type: 'success' | 'error' | 'info', text: string} | null>(null);
  const [showTikTokModal, setShowTikTokModal] = useState(false);
  const [showMultiAccountInfo, setShowMultiAccountInfo] = useState(false);

  const [modal, setModal] = useState<{
    isOpen: boolean;
    type: "success" | "error" | "info" | "confirm";
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    type: "info",
    title: "",
    message: "",
    onConfirm: () => {}
  });

  const showModal = (type: any, title: string, message: string, onConfirm?: () => void) => {
    setModal({
        isOpen: true,
        type,
        title,
        message,
        onConfirm: onConfirm || (() => setModal(prev => ({ ...prev, isOpen: false })))
    });
  };

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  const [fbStatus, setFbStatus] = useState(false);
  const [igStatus, setIgStatus] = useState(false);
  const [liStatus, setLiStatus] = useState(false);
  const [ttStatus, setTtStatus] = useState(false);
  const [gbpStatus, setGbpStatus] = useState(false);
  const [testingGBP, setTestingGBP] = useState(false);
  const [verifyingTokens, setVerifyingTokens] = useState(false);

  // Connection Modals State
  const [showMetaModal, setShowMetaModal] = useState(false);
  const [showLinkedInModal, setShowLinkedInModal] = useState(false);

  // New Business Data States
  const [brandName, setBrandName] = useState("");
  const [website, setWebsite] = useState("");

  const [facebookUrl, setFacebookUrl] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [tiktokUrl, setTiktokUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  
  const [rubro, setRubro] = useState("");
  const [businessDescription, setBusinessDescription] = useState("");
  const [includeWebsiteInCopy, setIncludeWebsiteInCopy] = useState(true);
  const [includeEmailInCopy, setIncludeEmailInCopy] = useState(true);
  const [includePhoneInCopy, setIncludePhoneInCopy] = useState(true);
  
  const [logoUrl, setLogoUrl] = useState("");
  const [logoPrompt, setLogoPrompt] = useState("");
  const [alwaysIncludeLogo, setAlwaysIncludeLogo] = useState(false);
  const [promotions, setPromotions] = useState("");
  const [bannerStyle, setBannerStyle] = useState<'banner' | 'clean'>("banner");
  const [photoTreatment, setPhotoTreatment] = useState<'clean' | 'agent'>("clean");
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isAnalyzingLogo, setIsAnalyzingLogo] = useState(false);
  const [isRemovingLogoBg, setIsRemovingLogoBg] = useState(false);
  const [isSavingLogoNoBg, setIsSavingLogoNoBg] = useState(false);
  const [processedLogoPreview, setProcessedLogoPreview] = useState<string | null>(null);

  // Brand Visual Identity State
  const [visualIdentity, setVisualIdentity] = useState<BrandVisualIdentity>({
    styleMix: [{ styleId: 'style-everyday-real', weight: 70 }, { styleId: 'style-ads-hero-shot', weight: 30 }],
    lockStyle: false,
    primaryColor: '#4F46E5',
    secondaryColor: '#F8FAFC',
    accentColor: '#1E1B4B',
    subjectType: 'product',
    toneAdjectives: ['profesional', 'moderno'],
  });

  useEffect(() => {
    setUser(auth.currentUser);
    setLoadingInitial(false);
  }, []);

  const isAdmin = user?.email === "admin@santisoft.cl" || user?.email === "diemoroy@gmail.com" || user?.email === "spalezcom@gmail.com" || user?.email === "santisoftai@gmail.com";

  // Use a separate effect for initial data loading from activeProfile to avoid loops
  useEffect(() => {
    if (activeProfile) {
      setFbStatus(!!activeProfile.facebookToken_enc);
      setIgStatus(!!activeProfile.instagramToken_enc);
      setLiStatus(!!activeProfile.linkedinUserToken_enc);
      setTtStatus(!!activeProfile.tiktokToken_enc);
      setGbpStatus(!!activeProfile.googleBusinessToken_enc);

      // Only set these if they are different to avoid unnecessary re-renders
      if (activeProfile.name !== brandName) setBrandName(activeProfile.name || "");
      if (activeProfile.website !== website) setWebsite(activeProfile.website || "");

      if (activeProfile.rubro !== rubro) setRubro(activeProfile.rubro || "");
      if (activeProfile.businessDescription !== businessDescription) setBusinessDescription(activeProfile.businessDescription || "");
      if (activeProfile.promotions !== promotions) setPromotions(activeProfile.promotions || "");
      if (activeProfile.bannerStyle && activeProfile.bannerStyle !== bannerStyle) setBannerStyle(activeProfile.bannerStyle);
      if (activeProfile.photoTreatment && activeProfile.photoTreatment !== photoTreatment) setPhotoTreatment(activeProfile.photoTreatment);
      
      if (activeProfile.includeWebsiteInCopy !== undefined && activeProfile.includeWebsiteInCopy !== includeWebsiteInCopy) setIncludeWebsiteInCopy(activeProfile.includeWebsiteInCopy);
      if (activeProfile.includeEmailInCopy !== undefined && activeProfile.includeEmailInCopy !== includeEmailInCopy) setIncludeEmailInCopy(activeProfile.includeEmailInCopy);
      if (activeProfile.includePhoneInCopy !== undefined && activeProfile.includePhoneInCopy !== includePhoneInCopy) setIncludePhoneInCopy(activeProfile.includePhoneInCopy);

      if (activeProfile.facebookUrl !== facebookUrl) setFacebookUrl(activeProfile.facebookUrl || "");
      if (activeProfile.instagramUrl !== instagramUrl) setInstagramUrl(activeProfile.instagramUrl || "");
      if (activeProfile.tiktokUrl !== tiktokUrl) setTiktokUrl(activeProfile.tiktokUrl || "");
      if (activeProfile.linkedinUrl !== linkedinUrl) setLinkedinUrl(activeProfile.linkedinUrl || "");
      if (activeProfile.email !== email) setEmail(activeProfile.email || "");
      if (activeProfile.phone !== phone) setPhone(activeProfile.phone || "");
      if (activeProfile.logoUrl !== logoUrl) setLogoUrl(activeProfile.logoUrl || "");
      if (activeProfile.logoPrompt !== logoPrompt) setLogoPrompt(activeProfile.logoPrompt || "");
      if (activeProfile.alwaysIncludeLogo !== undefined && activeProfile.alwaysIncludeLogo !== alwaysIncludeLogo) setAlwaysIncludeLogo(activeProfile.alwaysIncludeLogo);
      if (activeProfile.visualIdentity) setVisualIdentity(activeProfile.visualIdentity);
    }
  }, [activeProfile]); // Only depend on activeProfile for data syncing

  // Evitar que usuarios sin Marketing queden en pestañas exclusivas de redes sociales
  useEffect(() => {
    if (!contractedModules.marketing && (activeTab === 'conexiones' || activeTab === 'identidad-visual')) {
      setActiveTab('marca');
    }
  }, [contractedModules.marketing, activeTab]);

  // Separate effect for one-time URL parameter handling
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    const allowedTabs = contractedModules.marketing
      ? ['marca', 'identidad-visual', 'contacto', 'conexiones']
      : ['marca', 'contacto'];
    if (tabParam && allowedTabs.includes(tabParam)) {
      setActiveTab(tabParam as any);
    }

    if (!activeProfile) return;

    const metaParam = searchParams.get('meta');
    const linkedinParam = searchParams.get('linkedin');
    const tiktokParam = searchParams.get('tiktok');
    const gbpParam = searchParams.get('google-business');
    let shouldReplace = false;

    if (metaParam) {
      setActiveTab('conexiones');
      loadProfiles();

      if (metaParam === 'updated') {
        setMessage({ type: 'success', text: "¡Conexión de Meta (Facebook e Instagram) renovada con éxito!" });
        shouldReplace = true;
      } else if (metaParam === 'select' || (metaParam === 'success' && !activeProfile.facebookToken_enc)) {
        setShowMetaModal(true);
        shouldReplace = true;
      } else if (metaParam === 'success') {
        setMessage({ type: 'success', text: "¡Conexión de Meta (Facebook e Instagram) actualizada con éxito!" });
        shouldReplace = true;
      } else if (metaParam === 'error') {
        setErrorMsg("Hubo un error al conectar con Meta. Verifica los permisos de tu cuenta.");
        shouldReplace = true;
      }
    }
    
    if (linkedinParam === 'success' && activeProfile.linkedinUserToken_enc) {
        setShowLinkedInModal(true);
        shouldReplace = true;
    }
    
    if (tiktokParam === 'success') {
        setActiveTab('conexiones');
        setShowTikTokModal(true);
        setMessage({ type: 'success', text: "¡TikTok conectado correctamente! Ajusta tus preferencias predeterminadas." });
        shouldReplace = true;
    }

    if (tiktokParam === 'locked') {
        setMessage({ type: 'error', text: "🔒 Tu cuenta ya está vinculada a otro perfil de TikTok. Para gestionar múltiples cuentas, actualiza al Plan Business." });
        shouldReplace = true;
    }

    if (gbpParam === 'success') {
        setMessage({ type: 'success', text: "¡Google Business Profile conectado correctamente!" });
        shouldReplace = true;
    }
    
    if (linkedinParam === 'error' || tiktokParam === 'error' || gbpParam === 'error') {
        setErrorMsg("Hubo un error al conectar la red social.");
        shouldReplace = true;
    }

    if (shouldReplace) {
        // Clear params from URL to prevent re-processing on next render
        const newUrl = `${pathname}?tab=conexiones`;
        router.replace(newUrl, { scroll: false });
        if (typeof window !== 'undefined' && window.location.hash) {
          window.history.replaceState(null, '', newUrl);
        }
    }
  }, [searchParams, activeProfile, pathname, router, loadProfiles]);


  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0] || !user) return;
    const file = e.target.files[0];
    
    if (!file.type.startsWith('image/')) {
        setErrorMsg("El archivo debe ser una imagen.");
        return;
    }
    if (file.size > 2 * 1024 * 1024) {
        setErrorMsg("La imagen no debe pesar más de 2MB.");
        return;
    }

    setIsUploadingLogo(true);
    setErrorMsg("");
    try {
        const profileId = activeProfile?.id || 'default';
        const storageRef = ref(storage, `users/${user.uid}/profiles/${profileId}/logo`);
        await uploadBytes(storageRef, file);
        const url = await getDownloadURL(storageRef);
        setLogoUrl(url);

        // Analizar logo con Gemini Vision para generar prompt de recreación
        setIsAnalyzingLogo(true);
        let analyzedPrompt = '';
        try {
          const analyzeRes = await fetch('/api/analyze-logo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              logoUrl: url,
              rubro: rubro,
              businessDescription: businessDescription,
            }),
          });
          if (analyzeRes.ok) {
            const analyzeData = await analyzeRes.json();
            analyzedPrompt = analyzeData.logoPrompt || '';
            setLogoPrompt(analyzedPrompt);
          }
        } catch (analyzeErr) {
          console.warn('[Logo] Error analizando logo con IA:', analyzeErr);
        } finally {
          setIsAnalyzingLogo(false);
        }
        
        const userDocRef = doc(db, "users", user.uid);
        const userDoc = await getDoc(userDocRef);
        if (userDoc.exists() && activeProfile) {
            const data = userDoc.data();
            const updatedProfiles = (data.profiles || []).map((p: any) => 
               p.id === activeProfile.id ? { ...p, logoUrl: url, logoPrompt: analyzedPrompt } : p
            );
            await updateDoc(userDocRef, { profiles: updatedProfiles });
            await loadProfiles();
        }
        
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
    } catch (error) {
        console.error("Error uploading logo:", error);
        setErrorMsg("Error al subir el logo corporativo.");
    } finally {
        setIsUploadingLogo(false);
    }
  };

  const handleRemoveLogoBg = async () => {
    if (!logoUrl) return;
    setIsRemovingLogoBg(true);
    setErrorMsg("");
    try {
      const transparentDataUrl = await removeLogoBackground(logoUrl, {
        tolerance: 40,
        mode: "contiguous",
        feather: true,
      });
      setProcessedLogoPreview(transparentDataUrl);
    } catch (err: any) {
      console.error("Error al remover fondo del logo:", err);
      setErrorMsg("No se pudo remover el fondo automáticamente. Verifica que la imagen sea accesible.");
    } finally {
      setIsRemovingLogoBg(false);
    }
  };

  const handleSaveProcessedLogo = async () => {
    if (!processedLogoPreview || !user || !activeProfile) return;
    setIsSavingLogoNoBg(true);
    setErrorMsg("");
    try {
      // Convertir dataUrl a Blob PNG
      const blob = await (await fetch(processedLogoPreview)).blob();
      const profileId = activeProfile.id || "default";
      const storageRef = ref(storage, `users/${user.uid}/profiles/${profileId}/logo_nobg_${Date.now()}.png`);
      await uploadBytes(storageRef, blob, { contentType: "image/png" });
      const newUrl = await getDownloadURL(storageRef);

      setLogoUrl(newUrl);
      setProcessedLogoPreview(null);

      // Actualizar en Firestore
      const userDocRef = doc(db, "users", user.uid);
      const userDoc = await getDoc(userDocRef);
      if (userDoc.exists()) {
        const data = userDoc.data();
        const updatedProfiles = (data.profiles || []).map((p: any) =>
          p.id === activeProfile.id ? { ...p, logoUrl: newUrl } : p
        );
        await updateDoc(userDocRef, { profiles: updatedProfiles });
        await loadProfiles();
      }

      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      console.error("Error al guardar logo sin fondo:", err);
      setErrorMsg("Error al guardar el logo transparente en la nube.");
    } finally {
      setIsSavingLogoNoBg(false);
    }
  };

  const handleCancelProcessedLogo = () => {
    setProcessedLogoPreview(null);
  };

  const handleSaveData = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeProfile) return;
    
    if (!rubro.trim() || !businessDescription.trim()) {
      setErrorMsg("El Rubro y la Descripción del Negocio son obligatorios.");
      return;
    }

    setSaving(true);
    setSuccess(false);
    setErrorMsg("");

    try {
      const userDocRef = doc(db, "users", user.uid);
      const userDoc = await getDoc(userDocRef);
      if (userDoc.exists()) {
          const data = userDoc.data();
          const trimmedBrandName = brandName.trim();
          const updatedProfiles = (data.profiles || []).map((p: any) => 
             p.id === activeProfile.id ? {
                ...p,
                name: trimmedBrandName || p.name,
                businessName: trimmedBrandName || p.businessName || p.name,
                website,
                rubro,
                businessDescription,
                includeWebsiteInCopy,
                includeEmailInCopy,
                includePhoneInCopy,
                facebookUrl,
                instagramUrl,
                tiktokUrl,
                linkedinUrl,
                email,
                phone,
                alwaysIncludeLogo,
                promotions,
                bannerStyle,
                photoTreatment,
                visualIdentity
             } : p
          );
          await updateDoc(userDocRef, { profiles: updatedProfiles });
          await loadProfiles();
      }

      setSuccess(true);
      setTimeout(() => setSuccess(false), 5000);

    } finally {
      setSaving(false);
    }
  };

  const handleSaveVisualIdentity = async () => {
    if (!user || !activeProfile) return;
    setSaving(true);
    setSuccess(false);
    setErrorMsg("");
    try {
      const userDocRef = doc(db, "users", user.uid);
      const userDoc = await getDoc(userDocRef);
      if (userDoc.exists()) {
        const data = userDoc.data();
        const updatedProfiles = (data.profiles || []).map((p: any) =>
          p.id === activeProfile.id
            ? {
                ...p,
                visualIdentity: {
                  ...visualIdentity,
                  websiteUrl: visualIdentity.websiteUrl || website || "",
                  setupAt: new Date().toISOString(),
                },
                ...(visualIdentity.websiteUrl && !website ? { website: visualIdentity.websiteUrl } : {}),
              }
            : p
        );
        await updateDoc(userDocRef, { profiles: updatedProfiles });
        await loadProfiles();
      }
      setSuccess(true);
      setTimeout(() => setSuccess(false), 5000);
    } catch (err: any) {
      console.error("Error guardando identidad visual:", err);
      setErrorMsg("Error al guardar la Identidad Visual.");
    } finally {
      setSaving(false);
    }
  };

  const handleConnectMeta = async () => {
    if (!user || !activeProfile) return;
    try {
        const idToken = await user.getIdToken();
        const origin = window.location.origin;
        const res = await fetch(`/api/auth/meta?profileId=${activeProfile.id}&origin=${encodeURIComponent(origin)}`, {
            headers: { "Authorization": `Bearer ${idToken}` }
        });
        const data = await res.json();
        if (data.url) {
            window.location.href = data.url;
        } else {
            throw new Error(data.error || "No se pudo generar la URL de Meta");
        }
    } catch (e: any) {
        setErrorMsg(e.message);
    }
  };

  const handleConnectLinkedIn = async () => {
    if (!user || !activeProfile) return;
    try {
        const idToken = await user.getIdToken();
        const origin = window.location.origin;
        const res = await fetch(`/api/linkedin/auth?profileId=${activeProfile.id}&origin=${encodeURIComponent(origin)}`, {
            headers: { "Authorization": `Bearer ${idToken}` }
        });
        const data = await res.json();
        if (data.url) {
            window.location.href = data.url;
        } else {
            throw new Error(data.error || "No se pudo generar la URL de LinkedIn");
        }
    } catch (e: any) {
        setErrorMsg(e.message);
    }
  };

  const handleConnectGBP = async () => {
    if (!user || !activeProfile) return;
    try {
        const idToken = await user.getIdToken();
        const origin = window.location.origin;
        const res = await fetch(`/api/auth/google-business?profileId=${activeProfile.id}&origin=${encodeURIComponent(origin)}`, {
            headers: { "Authorization": `Bearer ${idToken}` }
        });
        const data = await res.json();
        if (data.url) {
            window.location.href = data.url;
        } else {
            throw new Error(data.error || "No se pudo generar la URL de Google Business Profile");
        }
    } catch (e: any) {
        setErrorMsg(e.message);
    }
  };

  const handleDisconnectGBP = async () => {
    showModal("confirm", "Desconectar Google Business Profile", "¿Seguro que quieres desconectar Google Business Profile?", async () => {
        setModal(prev => ({ ...prev, isOpen: false }));
        setSaving(true);
        try {
            const idToken = await user.getIdToken();
            await fetch("/api/social-auth", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ idToken, uid: user.uid, profileId: activeProfile.id, setAccounts: { googleBusiness: { disconnect: true } } })
            });
            await loadProfiles();
            showModal("success", "Desconectado", "Google Business Profile desconectado.");
        } catch (e) { 
            showModal("error", "Error", "No se pudo desconectar Google Business Profile.");
        }
        setSaving(false);
    });
  };

  const handleTestGBP = async () => {
    if (!user || !activeProfile) return;
    setTestingGBP(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/auth/google-business/test", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify({ profileId: activeProfile.id })
      });
      const data = await res.json();
      if (data.ok) {
        await loadProfiles();
        showModal("success", "Google Business Profile Activo", data.message);
      } else {
        showModal("info", "Diagnóstico de Google Business Profile", data.message || data.error || "No se pudo verificar la conexión.");
      }
    } catch (e: any) {
      showModal("error", "Error de Diagnóstico", e.message || "Error al conectar con el servidor.");
    } finally {
      setTestingGBP(false);
    }
  };

  const handleVerifyTokens = async (silent: boolean = false) => {
    if (!user || !activeProfile) return;
    if (!silent) setVerifyingTokens(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/social-auth/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify({ profileId: activeProfile.id })
      });
      const data = await res.json();
      if (data.ok) {
        await loadProfiles();
        if (!silent) {
          if (data.hasExpiredTokens) {
            showModal(
              "error",
              "Tokens Expirados Detectados",
              `Las siguientes conexiones caducaron y requieren que vuelvas a iniciar sesión:\n\n• ${data.expiredNetworks.join("\n• ")}\n\nHaz clic en "Reconectar ahora" en la tarjeta correspondiente.`
            );
          } else {
            const autoRefreshedNote = data.results?.tiktok?.autoRefreshed
              ? "\n(El token de 24h de TikTok fue renovado automáticamente)."
              : "";
            showModal(
              "success",
              "Conexiones Vigentes",
              `Todas tus cuentas conectadas están activas y con sus tokens vigentes.${autoRefreshedNote}`
            );
          }
        } else if (data.hasExpiredTokens) {
          setErrorMsg(
            `⚠️ Atención: Tu conexión con ${data.expiredNetworks.join(" y ")} expiró. Haz clic en "Reconectar ahora" para seguir publicando.`
          );
        }
      }
    } catch (e) {
      if (!silent) {
        showModal("error", "Error", "No se pudo verificar el estado de los tokens.");
      }
    } finally {
      if (!silent) setVerifyingTokens(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'conexiones' && user && activeProfile?.id) {
      handleVerifyTokens(true);
    }
  }, [activeTab, user?.uid, activeProfile?.id]);

  const handleConnectTikTok = async () => {
    if (!user || !activeProfile) return;
    try {
        const idToken = await user.getIdToken();
        const origin = window.location.origin;
        const res = await fetch(`/api/auth/tiktok?profileId=${activeProfile.id}&origin=${encodeURIComponent(origin)}`, {
            headers: { "Authorization": `Bearer ${idToken}` }
        });
        const data = await res.json();
        if (data.url) {
            window.location.href = data.url;
        } else {
            throw new Error(data.error || "No se pudo generar la URL de TikTok");
        }
    } catch (e: any) {
        setErrorMsg(e.message);
    }
  };

  const handleConnectYouTube = () => {
    if (!user || !activeProfile) return;
    const redirectUrl = `/api/social-auth/youtube/redirect?profileId=${activeProfile.id}&userId=${user.uid}`;
    window.location.href = redirectUrl;
  };

  const handleDisconnectYouTube = async () => {
    showModal("confirm", "Desconectar YouTube", "¿Seguro que quieres desconectar YouTube Shorts?", async () => {
      setModal(prev => ({ ...prev, isOpen: false }));
      setSaving(true);
      try {
        const idToken = await user.getIdToken();
        await fetch("/api/social-auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            idToken,
            uid: user.uid,
            profileId: activeProfile.id,
            setAccounts: { youtube: { connected: false, disconnect: true } }
          })
        });
        await loadProfiles();
        showModal("success", "Desconectado", "Canal de YouTube desconectado exitosamente.");
      } catch (e) {
        showModal("error", "Error", "No se pudo desconectar YouTube.");
      }
      setSaving(false);
    });
  };

  const handleConnectX = () => {
    if (!user || !activeProfile) return;
    const redirectUrl = `/api/social-auth/x/redirect?profileId=${activeProfile.id}&userId=${user.uid}`;
    window.location.href = redirectUrl;
  };

  const handleDisconnectX = async () => {
    showModal("confirm", "Desconectar X", "¿Seguro que quieres desconectar X (Twitter)?", async () => {
      setModal(prev => ({ ...prev, isOpen: false }));
      setSaving(true);
      try {
        const idToken = await user.getIdToken();
        await fetch("/api/social-auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            idToken,
            uid: user.uid,
            profileId: activeProfile.id,
            setAccounts: { x: { connected: false, disconnect: true } }
          })
        });
        await loadProfiles();
        showModal("success", "Desconectado", "Cuenta de X desconectada exitosamente.");
      } catch (e) {
        showModal("error", "Error", "No se pudo desconectar X.");
      }
      setSaving(false);
    });
  };

  const saveMetaSelection = async (page: any) => {
    if (!user || !activeProfile) return;
    setShowMetaModal(false);
    setSaving(true);
    try {
      const idToken = await user.getIdToken();
      const payload = {
        idToken,
        uid: user.uid,
        profileId: activeProfile.id,
        setAccounts: {
          facebook: { 
            token: page.access_token, 
            pageId: page.id,
            name: page.name,
            metaTokenExpiresAt: Date.now() + 60 * 24 * 60 * 60 * 1000
          },
          instagram: page.instagram_business_account ? { 
            token: page.access_token, 
            accountId: page.instagram_business_account.id,
            username: page.instagram_business_account.username
          } : null
        }
      };

      const res = await fetch("/api/social-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error("Error guardando cuentas");
      
      await loadProfiles();
      setMessage({ type: 'success', text: "¡Meta conectado correctamente!" });
    } catch (e: any) {
      setErrorMsg("Error guardando conexión de Meta.");
    } finally {
      setSaving(false);
    }
  };

  const saveLinkedInSelection = async (page: any) => {
    if (!user || !activeProfile) return;
    setShowLinkedInModal(false);
    setSaving(true);
    try {
      const idToken = await user.getIdToken();
      const payload = {
        idToken,
        uid: user.uid,
        profileId: activeProfile.id,
        setAccounts: {
          linkedin: { companyUrn: page ? page.urn : null }
        }
      };

      const res = await fetch("/api/social-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error("Error guardando cuentas");
      
      await loadProfiles();
      setMessage({ type: 'success', text: "¡LinkedIn configurado correctamente!" });
    } catch (e: any) {
      setErrorMsg("Error guardando conexión de LinkedIn.");
    } finally {
      setSaving(false);
    }
  };

  const saveTikTokDefaults = async (settings: TikTokSettingsState) => {
    if (!user || !activeProfile) return;
    setSaving(true);
    try {
      const userDocRef = doc(db, "users", user.uid);
      const userSnap = await getDoc(userDocRef);
      if (userSnap.exists()) {
        const uData = userSnap.data();
        if (activeProfile.id === 'default') {
          await updateDoc(userDocRef, {
            tiktokDefaults: settings
          });
        }
        if (Array.isArray(uData.profiles)) {
          const updatedProfiles = uData.profiles.map((p: any) =>
            p.id === activeProfile.id ? { ...p, tiktokDefaults: settings } : p
          );
          await updateDoc(userDocRef, { profiles: updatedProfiles });
        }
        await loadProfiles();
        showModal("success", "Preferencias Guardadas", "Se han actualizado las preferencias predeterminadas de TikTok Direct Post para esta marca.");
      }
    } catch (e: any) {
      showModal("error", "Error", "No se pudieron guardar las preferencias de TikTok: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnectFb = async () => {
    showModal("confirm", "Desconectar Facebook", "¿Estás seguro de que deseas desconectar Meta?", async () => {
        setModal(prev => ({ ...prev, isOpen: false }));
        setSaving(true);
        try {
            const idToken = await user.getIdToken();
            await fetch("/api/social-auth", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ idToken, uid: user.uid, profileId: activeProfile.id, setAccounts: { facebook: { token: "", pageId: "" }, instagram: { token: "", accountId: "" } } })
            });
            await loadProfiles();
            showModal("success", "Desconectado", "Meta ha sido desconectado exitosamente.");
        } catch (e) { 
            showModal("error", "Error", "No se pudo desconectar la cuenta.");
        }
        setSaving(false);
    });
  };

  const handleDisconnectLi = async () => {
    showModal("confirm", "Desconectar LinkedIn", "¿Seguro que quieres desconectar LinkedIn?", async () => {
        setModal(prev => ({ ...prev, isOpen: false }));
        setSaving(true);
        try {
            const idToken = await user.getIdToken();
            await fetch("/api/social-auth", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ idToken, uid: user.uid, profileId: activeProfile.id, setAccounts: { linkedin: { disconnect: true } } })
            });
            await loadProfiles();
            showModal("success", "Desconectado", "LinkedIn desconectado.");
        } catch (e) { 
            showModal("error", "Error", "No se pudo desconectar.");
        }
        setSaving(false);
    });
  };

  const handleDisconnectTt = async () => {
    showModal("confirm", "Desconectar TikTok", "¿Seguro que quieres desconectar TikTok?", async () => {
        setModal(prev => ({ ...prev, isOpen: false }));
        setSaving(true);
        try {
            const idToken = await user.getIdToken();
            await fetch("/api/social-auth", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ idToken, uid: user.uid, profileId: activeProfile.id, setAccounts: { tiktok: { disconnect: true } } })
            });
            await loadProfiles();
            showModal("success", "Desconectado", "TikTok desconectado.");
        } catch (e) { 
            showModal("error", "Error", "No se pudo desconectar TikTok.");
        }
        setSaving(false);
    });
  };

  const [preferredFormats, setPreferredFormats] = useState<string[]>(['Post Fijo', 'Carrusel', 'Historia', 'Reel']);
  const [savingFormats, setSavingFormats] = useState(false);

  useEffect(() => {
    const saved = (activeProfile as any)?.preferredFormats;
    if (Array.isArray(saved) && saved.length > 0) {
      setPreferredFormats(saved);
    } else {
      setPreferredFormats(['Post Fijo', 'Carrusel', 'Historia', 'Reel']);
    }
  }, [activeProfile?.id]);

  const connectedNetworksCount = [
    fbStatus,
    igStatus,
    liStatus,
    ttStatus,
    gbpStatus,
    Boolean((activeProfile as any)?.youtubeTokens || (activeProfile as any)?.youtubeConnected),
    Boolean((activeProfile as any)?.xTokens || (activeProfile as any)?.xConnected),
  ].filter(Boolean).length;

  const currentPlanId = (
    planConfig?.planId ||
    (activeProfile as any)?.plan ||
    (isBusiness ? 'piloto_automatico' : 'esencial')
  ).toLowerCase();
  const currentPlanMeta = getPlanConfig(currentPlanId);
  const maxNetworksAllowed = getMaxConnectedNetworks(currentPlanId);
  const canConnectMore = canConnectMoreNetworks(connectedNetworksCount, currentPlanId, isAdmin);

  const hasAnyConnectedNetwork = connectedNetworksCount > 0;
  const hasStoriesNetwork = !hasAnyConnectedNetwork || fbStatus || igStatus;
  const hasReelNetwork = !hasAnyConnectedNetwork || fbStatus || igStatus || ttStatus || Boolean((activeProfile as any)?.youtubeTokens);

  const ensureNetworkSlotAvailable = (alreadyConnected: boolean): boolean => {
    if (alreadyConnected || canConnectMore) return true;
    setMessage({
      type: 'error',
      text: `Alcanzaste el límite de ${maxNetworksAllowed} redes conectadas de tu ${currentPlanMeta.name}. Mejora tu plan para conectar más cuentas.`,
    });
    return false;
  };

  const handleTogglePreferredFormat = async (fmt: string) => {
    if (!user || !activeProfile) return;
    const nextFormats = preferredFormats.includes(fmt)
      ? preferredFormats.length > 1
        ? preferredFormats.filter((f) => f !== fmt)
        : preferredFormats
      : [...preferredFormats, fmt];

    setPreferredFormats(nextFormats);
    setSavingFormats(true);
    try {
      const userDocRef = doc(db, "users", user.uid);
      const userDoc = await getDoc(userDocRef);
      if (userDoc.exists()) {
        const data = userDoc.data();
        const updatedProfiles = (data.profiles || []).map((p: any) =>
          p.id === activeProfile.id ? { ...p, preferredFormats: nextFormats } : p
        );
        await updateDoc(userDocRef, { profiles: updatedProfiles });
      }
    } catch (err) {
      console.error("Error guardando preferredFormats:", err);
    } finally {
      setSavingFormats(false);
    }
  };

  if (loadingInitial) return <div className="animate-pulse space-y-4 max-w-2xl"><div className="h-10 bg-slate-200 rounded w-1/3"></div><div className="h-64 bg-slate-200 rounded"></div></div>;

  const tabs = contractedModules.marketing
    ? [
        { id: 'marca' as const, label: 'Marca', icon: '🏢' },
        { id: 'identidad-visual' as const, label: 'Identidad Visual', icon: '🎨' },
        { id: 'contacto' as const, label: 'Datos & Contacto', icon: '📋' },
        { id: 'conexiones' as const, label: 'Conexiones', icon: '🔗' },
      ]
    : [
        { id: 'marca' as const, label: 'Mi Negocio', icon: '🏢' },
        { id: 'contacto' as const, label: 'Datos & Contacto', icon: '📋' },
      ];

  return (
    <div className="max-w-4xl mx-auto lg:mx-0 pb-20">
      <div className="mb-10">
        <h1 className="text-4xl font-black text-slate-900 tracking-tight leading-tight">
          Configuración de <span className="text-indigo-600">{contractedModules.marketing ? "Marca." : "Mi Negocio."}</span>
        </h1>
        <p className="text-slate-500 mt-4 text-lg font-medium leading-relaxed">
          {contractedModules.marketing ? (
            <>Completa la identidad de <strong className="text-indigo-500">{activeProfile?.name}</strong> para alimentar a nuestros agentes estratégicos y administrar tus conexiones.</>
          ) : (
            <>Administra el nombre, logo, dirección y WhatsApp de <strong className="text-indigo-500">{activeProfile?.name}</strong> visibles para tus clientes en tus módulos activos.</>
          )}
        </p>
      </div>

      {errorMsg && <div className="mb-8 p-5 bg-rose-50 text-rose-600 rounded-[24px] font-black text-sm border border-rose-100 animate-in fade-in slide-in-from-top-2">⚠️ {errorMsg}</div>}
      {success && <div className="mb-8 p-5 bg-emerald-50 text-emerald-600 rounded-[24px] font-black text-sm border border-emerald-100 animate-in fade-in slide-in-from-top-2">✅ ¡Configuración guardada exitosamente!</div>}

      {message && (
        <div className={`mb-8 p-5 rounded-[24px] font-black text-sm flex items-center gap-3 animate-in fade-in slide-in-from-top-2 ${
          message.type === 'error' ? 'bg-rose-50 text-rose-600 border border-rose-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
        }`}>
          <span>{message.type === 'error' ? '⚠️' : '✅'}</span>
          {message.text}
        </div>
      )}

      {contractedModules.marketing && !isBusiness && activeProfile?.accountLocks && Object.keys((activeProfile as any).accountLocks).length > 0 && (
        <div className="mb-6">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 font-medium">
            <span>ℹ️ ¿Necesitas gestionar más cuentas o marcas?</span>
            <button
              type="button"
              onClick={() => setShowMultiAccountInfo((prev) => !prev)}
              className="text-indigo-600 hover:text-indigo-700 font-bold underline underline-offset-2 cursor-pointer transition-colors"
            >
              {showMultiAccountInfo ? 'Ocultar información' : 'Haz clic aquí'}
            </button>
          </div>
          {showMultiAccountInfo && (
            <div className="mt-2.5 p-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-600 space-y-2.5 animate-in fade-in slide-in-from-top-1">
              <p className="leading-relaxed">
                Tu plan actual (<strong>{currentPlanMeta.name}</strong>) permite <strong>una sola cuenta por red social</strong> para esta marca. Las siguientes cuentas quedaron vinculadas a este perfil porque ya publicaste con ellas:
              </p>
              <div className="flex flex-wrap gap-2">
                {(activeProfile as any).accountLocks?.facebook && <span className="bg-blue-50 text-blue-700 border border-blue-100 text-[10px] font-bold px-2.5 py-0.5 rounded-full">📘 Facebook: {activeProfile.facebookPageName || (activeProfile as any).accountLocks.facebook}</span>}
                {(activeProfile as any).accountLocks?.instagram && <span className="bg-pink-50 text-pink-700 border border-pink-100 text-[10px] font-bold px-2.5 py-0.5 rounded-full">📸 Instagram: @{activeProfile.instagramUsername || (activeProfile as any).accountLocks.instagram}</span>}
                {(activeProfile as any).accountLocks?.tiktok && <span className="bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold px-2.5 py-0.5 rounded-full">🎵 TikTok: {(activeProfile as any).accountLocks.tiktok}</span>}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/80">
                <p className="text-slate-600">
                  Si necesitas manejar <strong>múltiples negocios o sucursales</strong> con redes independientes, puedes cambiar a un plan multi-marca.
                </p>
                <Link
                  href="/panel/planes"
                  className="text-indigo-600 hover:text-indigo-700 font-bold whitespace-nowrap"
                >
                  Ver planes →
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB BAR */}
      <div className="flex gap-2 mb-8 p-1.5 bg-slate-100 border border-slate-200/80 rounded-2xl">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm transition-all cursor-pointer ${
              activeTab === tab.id
                ? 'bg-slate-900 text-white shadow-md shadow-slate-900/15'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white'
            }`}
          >
            <span>{tab.icon}</span>
            <span className="hidden sm:block">{tab.label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'identidad-visual' ? (
        <TabIdentidadVisual
          visualIdentity={visualIdentity}
          setVisualIdentity={setVisualIdentity}
          logoUrl={logoUrl}
          rubro={rubro}
          brandName={brandName}
          businessDescription={businessDescription}
          onSave={handleSaveVisualIdentity}
          saving={saving}
        />
      ) : activeTab !== 'conexiones' ? (
        <form onSubmit={handleSaveData} className="space-y-6">
          {activeTab === 'marca' && (
            <TabMarca
              logoUrl={logoUrl}
              isUploadingLogo={isUploadingLogo}
              isAnalyzingLogo={isAnalyzingLogo}
              isRemovingLogoBg={isRemovingLogoBg}
              isSavingLogoNoBg={isSavingLogoNoBg}
              processedLogoPreview={processedLogoPreview}
              alwaysIncludeLogo={alwaysIncludeLogo}
              brandName={brandName}
              rubro={rubro}
              businessDescription={businessDescription}
              activeProfileName={activeProfile?.name}
              setAlwaysIncludeLogo={setAlwaysIncludeLogo}
              setBrandName={setBrandName}
              setRubro={setRubro}
              setBusinessDescription={setBusinessDescription}
              handleLogoUpload={handleLogoUpload}
              handleRemoveLogoBg={handleRemoveLogoBg}
              handleSaveProcessedLogo={handleSaveProcessedLogo}
              handleCancelProcessedLogo={handleCancelProcessedLogo}
            />
          )}
          {activeTab === 'contacto' && (
            <div className="space-y-6">
              <TabContacto
                website={website}
                includeWebsiteInCopy={includeWebsiteInCopy}
                email={email}
                includeEmailInCopy={includeEmailInCopy}
                phone={phone}
                includePhoneInCopy={includePhoneInCopy}
                promotions={promotions}
                bannerStyle={bannerStyle}
                photoTreatment={photoTreatment}
                setWebsite={setWebsite}
                setIncludeWebsiteInCopy={setIncludeWebsiteInCopy}
                setEmail={setEmail}
                setIncludeEmailInCopy={setIncludeEmailInCopy}
                setPhone={setPhone}
                setIncludePhoneInCopy={setIncludePhoneInCopy}
                setPromotions={setPromotions}
                setBannerStyle={setBannerStyle}
                setPhotoTreatment={setPhotoTreatment}
              />
              <CollaboratorsManager />
            </div>
          )}
          <div className="sticky bottom-6 z-50 flex justify-end">
            <button disabled={saving} type="submit" className="w-full md:w-auto bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-black text-lg py-5 px-14 rounded-[28px] transition-all shadow-2xl shadow-indigo-900/40 flex items-center justify-center gap-4 hover:-translate-y-1">
              {saving ? <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin" /> : <><span>💾</span> Guardar Información</>}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-6">
          {/* Cupo de Redes Conectadas según Plan */}
          <div className={`p-5 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            !canConnectMore
              ? 'bg-amber-50 border-amber-200'
              : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 block">
                Límite de Cuentas · {currentPlanMeta.name}
              </span>
              <p className="text-sm font-black text-slate-900 mt-0.5">
                {isAdmin
                  ? `${connectedNetworksCount} redes conectadas (Acceso Administrador sin límite)`
                  : `${connectedNetworksCount} de ${maxNetworksAllowed} redes conectadas en tu plan actual`}
              </p>
              {!canConnectMore && (
                <p className="text-xs text-amber-800 mt-1 font-medium">
                  Alcanzaste el tope de redes de tu plan. Desconecta una o mejora tu plan para sumar más canales.
                </p>
              )}
            </div>
            {!isAdmin && (
              <Link
                href="/panel/planes"
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black shrink-0 text-center"
              >
                {canConnectMore ? 'Ver planes' : 'Ampliar límite →'}
              </Link>
            )}
          </div>

          {/* Selector de Formatos Preferidos según Cuentas Conectadas */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  🎨 Formatos preferidos para tu planificación
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Por defecto activamos variedad completa según tus redes conectadas. Nuestros agentes usarán esta selección al generar estrategias.
                </p>
              </div>
              {savingFormats && (
                <span className="text-[11px] font-bold text-indigo-600">Guardando...</span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'Post Fijo', label: '🖼️ Post Fijo', supported: true },
                { id: 'Carrusel', label: '🎠 Carrusel', supported: true },
                { id: 'Historia', label: '📱 Historia', supported: hasStoriesNetwork },
                { id: 'Reel', label: '🎬 Reel / Video', supported: hasReelNetwork },
              ].map((fmt) => {
                const active = preferredFormats.includes(fmt.id) && fmt.supported;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    disabled={!fmt.supported}
                    onClick={() => handleTogglePreferredFormat(fmt.id)}
                    title={!fmt.supported ? 'Conecta Instagram, Facebook o TikTok para habilitar este formato' : ''}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                      !fmt.supported
                        ? 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed'
                        : active
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs cursor-pointer'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400 cursor-pointer'
                    }`}
                  >
                    {fmt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <TabConexiones
            activeProfile={activeProfile}
            fbStatus={fbStatus}
            liStatus={liStatus}
            ttStatus={ttStatus}
            gbpStatus={gbpStatus}
            isAdmin={isAdmin}
            isBusiness={isBusiness}
            handleConnectMeta={() => {
              if (!ensureNetworkSlotAvailable(fbStatus || igStatus)) return;
              handleConnectMeta();
            }}
            handleDisconnectFb={handleDisconnectFb}
            handleConnectLinkedIn={() => {
              if (!ensureNetworkSlotAvailable(liStatus)) return;
              handleConnectLinkedIn();
            }}
            handleDisconnectLi={handleDisconnectLi}
            handleConnectTikTok={() => {
              if (!ensureNetworkSlotAvailable(ttStatus)) return;
              handleConnectTikTok();
            }}
            handleDisconnectTt={handleDisconnectTt}
            handleConnectYouTube={() => {
              if (!ensureNetworkSlotAvailable(Boolean((activeProfile as any)?.youtubeTokens))) return;
              handleConnectYouTube();
            }}
            handleDisconnectYouTube={handleDisconnectYouTube}
            handleConnectX={() => {
              if (!ensureNetworkSlotAvailable(Boolean((activeProfile as any)?.xTokens))) return;
              handleConnectX();
            }}
            handleDisconnectX={handleDisconnectX}
            handleConnectGBP={() => {
              if (!ensureNetworkSlotAvailable(gbpStatus)) return;
              handleConnectGBP();
            }}
            handleDisconnectGBP={handleDisconnectGBP}
            handleTestGBP={handleTestGBP}
            testingGBP={testingGBP}
            handleVerifyTokens={() => handleVerifyTokens(false)}
            verifyingTokens={verifyingTokens}
            setShowMetaModal={setShowMetaModal}
            setShowLinkedInModal={setShowLinkedInModal}
            setShowTikTokModal={setShowTikTokModal}
          />
        </div>
      )}

      <StatusModal
        {...modal}
        onCancel={() => setModal(prev => ({ ...prev, isOpen: false }))}
      />
      <MetaSelectionModal isOpen={showMetaModal} onClose={() => setShowMetaModal(false)} profileId={activeProfile?.id} onSelect={saveMetaSelection} />
      <LinkedInSelectionModal isOpen={showLinkedInModal} onClose={() => setShowLinkedInModal(false)} profileId={activeProfile?.id} onSelect={saveLinkedInSelection} />
      <TikTokDefaultSettingsModal 
        isOpen={showTikTokModal} 
        onClose={() => setShowTikTokModal(false)} 
        initialSettings={activeProfile?.tiktokDefaults || DEFAULT_TIKTOK_SETTINGS} 
        onSave={saveTikTokDefaults} 
      />
    </div>
  );
}

export default function RrssConfig() {
  return (
    <Suspense fallback={<div className="animate-pulse h-96 bg-slate-100 rounded-3xl"></div>}>
      <ConfigContent />
    </Suspense>
  );
}
