"use client";

import { useState, useEffect } from "react";
import { auth, db } from "../../../../lib/firebase";
import { doc, getDoc, collection, addDoc, query, where, getDocs, deleteDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import Link from "next/link";
import { FaInstagram, FaFacebook, FaTiktok, FaYoutube, FaGoogle } from "react-icons/fa";
import { useRouter } from "next/navigation";
import { useProfile } from "../../../../contexts/ProfileContext";
import { isUserAdmin, getPlanLimit, getVideoPlanLimit, getAiPlanLimit, getAiGenerationUsage, getVideoQuotaUsage, getQuotaUsage, fetchUserQuotas } from "../../../../lib/quota";
import StatusModal from "../../../../components/StatusModal";
import VoiceMic from "../../../../components/VoiceMic";
import PromptStyleSelector from "../../../../components/strategy/PromptStyleSelector";
import SharedStrategiesList from "../../../../components/strategy/SharedStrategiesList";
import PlanProductsSelector from "../../../../components/strategy/PlanProductsSelector";
import { PromptTemplate } from "../../../../lib/prompt-templates";
import { appendContactInfo } from "../../../../lib/contact-helper";
import { getScheduleContinuityFromList, ScheduleContinuityResult } from "../../../../lib/schedule-continuity";
import { getPlanConfig, computeStrategyPostBudget } from "../../../../lib/plans";
import InstagramFeedScanner from "../../../../components/strategy/InstagramFeedScanner";
import { FeedAuditDiagnosis } from "../../../../types/demo-plan";

interface StrategyGoal {
  id: string;
  title: string;
  description: string;
  icon: string;
}

interface StrategyPost {
  weekNumber: number;
  dayOffset: number;
  suggestedTime: string;
  format: string;
  hook: string;
  content: string;
  cta: string;
  visualStyle?: string;
  promptTemplateId?: string;
  previewUrl?: string;
  imageDirection?: string;
  productId?: string;
  productName?: string;
  productDescription?: string;
  productPrice?: string;
  productOfferPrice?: string;
  baseImageUrl?: string;
  hasProductImage?: boolean;
  isPromotion?: boolean;
  promoImageMode?: 'with_text' | 'without_text';
  isCommercialPoster?: boolean;
  layoutPosition?: 'split_left' | 'split_right' | 'top_banner' | 'recipe_ingredients';
  fontStyle?: 'bold_modern' | 'elegant_serif' | 'script_handwritten' | 'clean_minimal' | 'serif_script_mix';
  textFormatLabel?: string;
  artDirectionReasoning?: string;
  videoCommand?: string;
  videoTemplateName?: string;
  videoCategory?: string;
  videoMotionStyle?: string;
  videoPrompt?: string;
  needsBaseImageFirst?: boolean;
}

export default function EstrategiaPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [userPlan, setUserPlan] = useState("free");
  const [businessType, setBusinessType] = useState("");
  const [goals, setGoals] = useState<StrategyGoal[]>([]);
  const [selectedGoal, setSelectedGoal] = useState("");
  const [generating, setGenerating] = useState(false);
  const [strategyResult, setStrategyResult] = useState<StrategyPost[] | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const [expectations, setExpectations] = useState("");
  const [promoMode, setPromoMode] = useState<'profile' | 'custom'>('profile');
  const [strategyDuration, setStrategyDuration] = useState<'7' | '14'>('14');
  const [selectedFormats, setSelectedFormats] = useState<string[]>(['Post Fijo', 'Carrusel', 'Historia', 'Reel']);
  const [selectedNetworks, setSelectedNetworks] = useState<string[]>([]);
  const [restoredDraftAt, setRestoredDraftAt] = useState<string | null>(null);
  const [onlyNicheRadar, setOnlyNicheRadar] = useState<boolean>(false);

  const toggleStrategyFormat = (fmt: string) => {
    setSelectedFormats((prev) => {
      if (prev.includes(fmt)) {
        if (prev.length <= 1) return prev; // Mantener al menos 1 formato activo
        return prev.filter((f) => f !== fmt);
      }
      return [...prev, fmt];
    });
  };

  const toggleStrategyNetwork = (net: string) => {
    setSelectedNetworks((prev) => {
      if (prev.includes(net)) {
        if (prev.length <= 1) return prev; // Mantener al menos 1 red activa
        return prev.filter((n) => n !== net);
      }
      return [...prev, net];
    });
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const d = params.get('duration');
      if (d === '7' || d === '14' || d === 'month') {
        setStrategyDuration(d as any);
      }
      const g = params.get('goal');
      if (g) {
        setSelectedGoal(g);
      }
      const r = params.get('useRadar');
      if (r === 'true') {
        setUseRadarContext(true);
      }
    }
  }, []);
  const [customPromotions, setCustomPromotions] = useState("");
  const [radarAnalysis, setRadarAnalysis] = useState<any>(null);
  const [showRadarTopics, setShowRadarTopics] = useState(false);
  const [showEmailShareModal, setShowEmailShareModal] = useState(false);
  const [shareEmail, setShareEmail] = useState("");
  const [shareCustomMessage, setShareCustomMessage] = useState("");
  const [sharingChannel, setSharingChannel] = useState<null | "email" | "whatsapp">(null);
  const [lastShareUrl, setLastShareUrl] = useState<string | null>(null);
  const [shareModalError, setShareModalError] = useState("");
  const [useRadarContext, setUseRadarContext] = useState<boolean>(true);
  const [usePromptStyles, setUsePromptStyles] = useState<boolean>(false);
  const [selectedPromptStyles, setSelectedPromptStyles] = useState<PromptTemplate[]>([]);
  const [businessData, setBusinessData] = useState<any>({});
  const [postsThisMonth, setPostsThisMonth] = useState(0);
  const [planLimit, setPlanLimit] = useState(20);
  const [videoLimit, setVideoLimit] = useState(2);
  const [videosThisMonth, setVideosThisMonth] = useState(0);
  const [imageLimit, setImageLimit] = useState(20);
  const [imagesThisMonth, setImagesThisMonth] = useState(0);
  const [quotaInfo, setQuotaInfo] = useState<any>(null);
  const [hasNetworks, setHasNetworks] = useState(false);
  const [catalogoItems, setCatalogoItems] = useState<any[]>([]);
  const [selectedCatalogItemIds, setSelectedCatalogItemIds] = useState<string[]>([]);
  const [includePromotionsInStrategy, setIncludePromotionsInStrategy] = useState<boolean>(true);
  const [selectedPromotionIds, setSelectedPromotionIds] = useState<string[]>([]);
  const [promoImageMode, setPromoImageMode] = useState<'agent_auto' | 'with_text' | 'without_text' | 'mixed'>('agent_auto');
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(false);
  const [catalogUsage, setCatalogUsage] = useState<'mixed' | 'all' | 'none'>('mixed');
  const [isCommercialPosterOnly, setIsCommercialPosterOnly] = useState<boolean>(false);

  const regularCatalogItems = catalogoItems.filter((i: any) => i.type !== 'promocion');
  const catalogPromotions = catalogoItems.filter((i: any) => i.type === 'promocion');
  
  // Fecha y hora de inicio de la planificación
  const [startDate, setStartDate] = useState<string>(() => {
    const d = new Date();
    if (d.getHours() >= 18) d.setDate(d.getDate() + 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  });
  const [startTime, setStartTime] = useState<string>("10:00");
  const [scheduleContinuityInfo, setScheduleContinuityInfo] = useState<ScheduleContinuityResult | null>(null);

  const computePostDate = (startD: string, startT: string, dayOffset: number, suggestedTime?: string, postFormat?: string) => {
    const [y, m, d] = (startD || new Date().toISOString().split('T')[0]).split('-').map(Number);
    let baseDate = new Date(y, m - 1, d);

    // Si existen posts futuros agendados y la fecha seleccionada cae antes o igual a la última agendada,
    // garantizar que la estrategia continúe a partir del día siguiente al último agendado.
    if (scheduleContinuityInfo?.hasFuturePosts && scheduleContinuityInfo.lastScheduledDate) {
      if (baseDate.getTime() <= scheduleContinuityInfo.lastScheduledDate.getTime()) {
        const nextDay = new Date(scheduleContinuityInfo.lastScheduledDate);
        nextDay.setDate(nextDay.getDate() + 1);
        baseDate = nextDay;
      }
    }

    const targetDate = new Date(baseDate);
    targetDate.setDate(targetDate.getDate() + (dayOffset || 0));

    const isVideoFormat = typeof postFormat === 'string' && /reel|video/i.test(postFormat);
    // Para Reels/Videos respetar siempre el horario escalonado anti-colisión (suggestedTime) incluso en dayOffset === 0
    let timeStr =
      isVideoFormat && suggestedTime
        ? suggestedTime
        : (dayOffset === 0 && startT)
        ? startT
        : (suggestedTime || startT || "10:00");
    if (timeStr && timeStr.includes(':')) {
      const [h, min] = timeStr.split(':').map(Number);
      targetDate.setHours(h || 10, min || 0, 0, 0);
    } else {
      targetDate.setHours(10, 0, 0, 0);
    }

    const now = new Date();
    if (targetDate.getTime() <= now.getTime()) {
      targetDate.setTime(now.getTime() + 30 * 60 * 1000);
    }
    return targetDate;
  };

  const { activeProfile, updateProfileById, subscriptionExpiry, effectiveUserId, getAuthHeaders } = useProfile();

  const isYoutubeConnected = Boolean((activeProfile as any)?.accounts?.youtube?.connected || (activeProfile as any)?.youtubeConnected);
  const isXConnected = Boolean((activeProfile as any)?.accounts?.x?.connected || (activeProfile as any)?.xConnected);
  const isGbpConnected = Boolean((activeProfile as any)?.googleBusinessRefreshToken_enc || (activeProfile as any)?.googleBusinessToken_enc || (activeProfile as any)?.googleBusinessConnected || (activeProfile as any)?.googleBusinessName);

  const availableConnectedNetworks = [
    ...(activeProfile?.instagramToken_enc ? [{ id: 'instagram', label: 'Instagram', icon: <FaInstagram className="w-3.5 h-3.5 text-pink-500" /> }] : []),
    ...(activeProfile?.facebookToken_enc ? [{ id: 'facebook', label: 'Facebook', icon: <FaFacebook className="w-3.5 h-3.5 text-blue-500" /> }] : []),
    ...(activeProfile?.tiktokToken_enc ? [{ id: 'tiktok', label: 'TikTok', icon: <FaTiktok className="w-3.5 h-3.5" /> }] : []),
    ...(isYoutubeConnected ? [{ id: 'youtube', label: 'YouTube', icon: <FaYoutube className="w-3.5 h-3.5 text-red-500" /> }] : []),
    ...(isXConnected ? [{ id: 'x', label: 'X', icon: <span className="font-black text-xs leading-none">𝕏</span> }] : []),
    ...(isGbpConnected ? [{ id: 'googleBusiness', label: 'Google Business', icon: <FaGoogle className="w-3.5 h-3.5 text-amber-500" /> }] : []),
  ];

  useEffect(() => {
    const saved = (activeProfile as any)?.preferredFormats;
    if (Array.isArray(saved) && saved.length > 0) {
      setSelectedFormats(saved);
    }
    const connectedIds = [
      ...(activeProfile?.instagramToken_enc ? ['instagram'] : []),
      ...(activeProfile?.facebookToken_enc ? ['facebook'] : []),
      ...(activeProfile?.tiktokToken_enc ? ['tiktok'] : []),
      ...(isYoutubeConnected ? ['youtube'] : []),
      ...(isXConnected ? ['x'] : []),
      ...(isGbpConnected ? ['googleBusiness'] : []),
    ];
    setSelectedNetworks(connectedIds);

    // Restaurar borrador de planificación no confirmada para este perfil (las fechas se recalculan dinámicamente con startDate)
    try {
      const draftKey = `socialpilot_strategy_draft_${activeProfile?.id || 'default'}`;
      const rawDraft = localStorage.getItem(draftKey);
      if (rawDraft) {
        const parsed = JSON.parse(rawDraft);
        if (Array.isArray(parsed?.strategy) && parsed.strategy.length > 0) {
          setStrategyResult(parsed.strategy);
          if (parsed.goal) setSelectedGoal(parsed.goal);
          if (parsed.duration === '7' || parsed.duration === '14') setStrategyDuration(parsed.duration);
          setRestoredDraftAt(parsed.savedAt || new Date().toISOString());
        }
      }
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }, [activeProfile?.id, activeProfile?.instagramToken_enc, activeProfile?.facebookToken_enc, activeProfile?.tiktokToken_enc, activeProfile?.linkedinUserToken_enc, activeProfile?.linkedinToken_enc]);

  // Estados de Auditoría y Escaneo del Feed de Instagram
  const [feedAudit, setFeedAudit] = useState<FeedAuditDiagnosis | null>(null);
  const [feedScreenshotUrl, setFeedScreenshotUrl] = useState<string>("");
  const [useFeedAudit, setUseFeedAudit] = useState<boolean>(true);
  const [syncingRadar, setSyncingRadar] = useState<boolean>(false);

  useEffect(() => {
    if (activeProfile?.latestFeedAudit) {
      setFeedAudit(activeProfile.latestFeedAudit);
      if (activeProfile.feedScreenshotUrl) {
        setFeedScreenshotUrl(activeProfile.feedScreenshotUrl);
      }
    }
  }, [activeProfile?.id]);

  const handleFeedAuditComplete = async (audit: FeedAuditDiagnosis, screenshotUrl: string) => {
    setFeedAudit(audit);
    setFeedScreenshotUrl(screenshotUrl);
    setUseFeedAudit(true);
    if (activeProfile?.id && updateProfileById) {
      try {
        await updateProfileById(activeProfile.id, {
          latestFeedAudit: audit,
          feedScreenshotUrl: screenshotUrl,
        });
      } catch (err) {
        console.warn("No se pudo guardar la auditoría en el perfil:", err);
      }
    }
  };

  const handleSyncRadarWithFeedAudit = async () => {
    if (!feedAudit) return;
    setSyncingRadar(true);
    try {
      const u = auth.currentUser;
      if (!u) return;
      const token = await u.getIdToken();
      const currentRubro = activeProfile?.rubro || (activeProfile as any)?.businessType || businessType || "Comercio";
      const currentName = activeProfile?.name || businessData.businessName || "Mi Negocio";

      const radarRes = await fetch("/api/nicho/radar", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          forceRefresh: true,
          userId: u.uid,
          businessId: activeProfile?.id || "default",
          niche: currentRubro,
          businessName: currentName,
          feedAudit,
        }),
      });

      if (radarRes.ok) {
        const rData = await radarRes.json();
        if (rData.success && rData.analysis) {
          setRadarAnalysis(rData.analysis);
          setUseRadarContext(true);
          showModal("success", "Radar de Nicho Sincronizado", "Nuestros agentes sincronizaron el Radar de Nicho con el diagnóstico de tu feed. Las tendencias y ganchos ahora resuelven directamente las fugas detectadas.");
        }
      }
    } catch (err) {
      console.error("Error al sincronizar con radar:", err);
      showModal("error", "Error de Sincronización", "No se pudo actualizar el radar con el diagnóstico.");
    } finally {
      setSyncingRadar(false);
    }
  };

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
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const targetUid = effectiveUserId || u.uid;
        const isDelegated = Boolean(effectiveUserId && effectiveUserId !== u.uid);
        try {
          const userDoc = await getDoc(doc(db, "users", targetUid));
          if (userDoc.exists()) {
              const data = userDoc.data();
              const targetEmail = isDelegated ? (data.email || "") : (u.email || data.email || "");
              setUserPlan(data.plan || "free");
              
              // Phase 6: Aislamiento estricto de configuración de negocio
              const isDefault = activeProfile?.id === 'default';
              setBusinessType(activeProfile?.rubro || (isDefault ? data.rubro : "") || "");
              
              const prof = activeProfile as any;
              setBusinessData({
                  businessName: prof?.name || prof?.businessName || (isDefault ? data.businessName || data.name : "") || "",
                  website: prof?.website || (isDefault ? data.website : "") || "",
                  phone: prof?.phone || (isDefault ? data.phone : "") || "",
                  whatsapp: prof?.whatsapp || prof?.phone || (isDefault ? data.whatsapp || data.phone : "") || "",
                  email: prof?.email || (isDefault ? data.email : "") || "",
                  address: prof?.address || (isDefault ? data.address : "") || "",
                  facebookUrl: prof?.facebookUrl || (isDefault ? data.facebookUrl : "") || "",
                  instagramUrl: prof?.instagramUrl || (isDefault ? data.instagramUrl : "") || "",
                  tiktokUrl: prof?.tiktokUrl || (isDefault ? data.tiktokUrl : "") || "",
                  twitterUrl: prof?.twitterUrl || (isDefault ? data.twitterUrl : "") || "",
                  linkedinUrl: prof?.linkedinUrl || (isDefault ? data.linkedinUrl : "") || "",
              });
              
              const fbOK = !!activeProfile?.facebookToken_enc || (isDefault && !!data.facebookToken_enc);
              const igOK = !!activeProfile?.instagramToken_enc || (isDefault && !!data.instagramToken_enc);
              const ttOK = !!activeProfile?.tiktokToken_enc || (isDefault && !!data.tiktokToken_enc);
              const liOK = !!activeProfile?.linkedinUserToken_enc || !!activeProfile?.linkedinToken_enc || (isDefault && (!!data.linkedinUserToken_enc || !!data.linkedinToken_enc));
              
              setHasNetworks(fbOK || igOK || ttOK || liOK);
              
              // Cargar cuotas y límites reales del plan y consumo (de la cuenta efectiva)
              const plan = data.plan || "free";
              const serverQuotas = !isDelegated
                ? await fetchUserQuotas(activeProfile?.id || 'default')
                : null;
              
              if (serverQuotas) {
                  setPlanLimit(serverQuotas.postsLimit);
                  setVideoLimit(serverQuotas.videoLimit);
                  setImageLimit(serverQuotas.imageLimit);
                  setPostsThisMonth(serverQuotas.postsUsed);
                  setVideosThisMonth(serverQuotas.videosUsed);
                  setImagesThisMonth(serverQuotas.imagesUsed);
              } else {
                  const [pLimit, vLimit, iLimit, pUsed, vUsed, iUsed] = await Promise.all([
                      getPlanLimit(plan, targetEmail),
                      getVideoPlanLimit(plan, targetEmail),
                      getAiPlanLimit(plan, 'image', targetEmail),
                      getQuotaUsage(targetUid, activeProfile?.id || 'default'),
                      getVideoQuotaUsage(targetUid),
                      getAiGenerationUsage(targetUid, 'image')
                  ]);

                  setPlanLimit(pLimit);
                  setVideoLimit(vLimit);
                  setImageLimit(iLimit);
                  setPostsThisMonth(pUsed);
                  setVideosThisMonth(vUsed);
                  setImagesThisMonth(iUsed);
              }

              const qPosts = query(
                  collection(db, "social_posts"),
                  where("userId", "==", targetUid)
              );
              const querySnapshot = await getDocs(qPosts);
              const allPosts = querySnapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));

              const cont = getScheduleContinuityFromList(allPosts, activeProfile?.id, 10);
              setScheduleContinuityInfo(cont);
              if (cont.hasFuturePosts) {
                  setStartDate(cont.nextDateString);
              }
          }
          
          // Fetch goals from secure API instead of client-side Firestore
          const token = await u.getIdToken();
          const res = await fetch("/api/strategies", {
              headers: { Authorization: `Bearer ${token}` }
          });

          if (res.ok) {
              const data = await res.json();
              if (data.goals && Array.isArray(data.goals)) {
                  setGoals(data.goals);
              }
          } else {
              // Fallback default goals if API fails
              setGoals([
                  { id: 'ventas', title: 'Ventas & Conversión', description: 'Maximizar pedidos y ventas directas mediante contenido persuasivo.', icon: '💰' },
                  { id: 'autoridad', title: 'Autoridad & Marca', description: 'Posicionarte como el experto número 1 y referente de tu sector.', icon: '🎙️' },
                  { id: 'viralidad', title: 'Viralidad & Alcance', description: 'Contenido diseñado para ser compartido masivamente y llegar a miles.', icon: '🚀' },
                  { id: 'lealtad', title: 'Comunidad & Lealtad', description: 'Crear fans reales y embajadores que interactúen con cada publicación.', icon: '❤️' },
                  { id: 'prospectos', title: 'Captación de Prospectos', description: 'Atraer mensajes directos y registros de clientes altamente interesados.', icon: '📥' }
              ]);
          }

          // Phase 9: Connect Analytics with Strategy via localStorage
          const savedAnalytics = localStorage.getItem('metrics_ai_context');
          if (savedAnalytics) {
              // Strip HTML tags for the textarea
              const cleanText = savedAnalytics.replace(/<[^>]*>?/gm, '');
              setExpectations(cleanText);
              localStorage.removeItem('metrics_ai_context');
          }

          // Cargar último análisis del Radar de Nicho para este perfil
          const currentRubro = activeProfile?.rubro || (activeProfile as any)?.businessType || (userDoc.exists() ? userDoc.data()?.rubro : "") || businessType || "";
          if (currentRubro) {
              try {
                  const radarRes = await fetch("/api/nicho/radar", {
                      method: "POST",
                      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                      body: JSON.stringify({
                          checkCacheOnly: true,
                          userId: u.uid,
                          businessId: activeProfile?.id || 'default',
                          niche: currentRubro
                      })
                  });
                  if (radarRes.ok) {
                      const rData = await radarRes.json();
                      if (rData.success && rData.analysis) {
                          setRadarAnalysis(rData.analysis);
                      }
                  }
              } catch (rErr) {
                  console.warn("No se pudo cargar análisis previo del radar:", rErr);
              }
          }

          // Load catalog items for context
          setLoadingCatalog(true);
          try {
              const headers = await getAuthHeaders();
              const catRes = await fetch(`/api/catalogo?profileId=${activeProfile?.id || 'default'}`, {
                  headers,
              });
              const catData = await catRes.json();
              const items = catData.items || [];
              setCatalogoItems(items);
              const regItems = items.filter((i: any) => i.type !== 'promocion');
              const promItems = items.filter((i: any) => i.type === 'promocion');
              setSelectedCatalogItemIds(regItems.map((i: any) => i.id));
              setSelectedPromotionIds(promItems.map((i: any) => i.id));
          } catch (cErr) {
              console.warn("No se pudo cargar el catálogo:", cErr);
          } finally {
              setLoadingCatalog(false);
          }

        } catch (e) {
          console.error("Error fetching data:", e);
        }
      }
      setLoading(false);
    });
    return () => unsub();
  }, [activeProfile]);

  const handleGenerate = async () => {
      if (userPlan === 'free' && !isUserAdmin(user?.email)) return;
      if (!selectedGoal) {
          setError("Selecciona un objetivo para la estrategia.");
          return;
      }
      setGenerating(true);
      setError("");
      setStrategyResult(null);
      try {
         const activePromotions = includePromotionsInStrategy
             ? (promoMode === 'profile'
                 ? (activeProfile?.promotions || "")
                 : (customPromotions || activeProfile?.promotions || ""))
             : "";

         const itemsToUse = catalogUsage === 'none'
             ? []
             : regularCatalogItems.filter((item: any) => selectedCatalogItemIds.includes(item.id));

         const promosToUse = includePromotionsInStrategy
             ? catalogPromotions
                 .filter((p: any) => selectedPromotionIds.includes(p.id))
                 .map((promo: any) => {
                     const linkedProds = regularCatalogItems.filter((rp: any) =>
                         (promo.linkedProductIds || []).includes(rp.id)
                     );
                     const resolvedImg =
                         promo.imageUrl ||
                         linkedProds.find((rp: any) => rp.imageUrl)?.imageUrl ||
                         null;
                     return {
                         id: promo.id,
                         name: promo.name,
                         description: promo.description,
                         type: 'promocion',
                         price: promo.price || null,
                         offerPrice: promo.offerPrice || null,
                         imageUrl: resolvedImg,
                         hasImage: Boolean(resolvedImg && typeof resolvedImg === 'string' && (resolvedImg.startsWith('http') || resolvedImg.startsWith('/'))),
                         promoImageMode: promo.promoImageMode || 'both',
                         linkedProducts: linkedProds.map((lp: any) => ({
                             id: lp.id,
                             name: lp.name,
                             description: lp.description,
                             price: lp.price || null,
                             imageUrl: lp.imageUrl || null,
                         })),
                     };
                 })
             : [];

         const requestedDuration: 7 | 14 = strategyDuration === '7' ? 7 : 14;
         const postBudget = computeStrategyPostBudget({
           durationDays: requestedDuration,
           planPostsLimit: planLimit,
           postsUsedThisMonth: postsThisMonth,
         });

         if (!postBudget.canGenerate) {
           setGenerating(false);
           showModal(
             "error",
             "Cuota mensual de publicaciones alcanzada",
             `Esta cuenta ya utilizó ${postsThisMonth} de ${planLimit} publicaciones disponibles este mes según su plan. Mejora el plan o espera al próximo ciclo para generar una nueva estrategia.`
           );
           return;
         }

         const requestedPostsCount = postBudget.allowedPosts;

         let effectiveDuration: number = requestedDuration;
         let effectivePostsCount = requestedPostsCount;

         if (subscriptionExpiry?.endDate) {
           const startRef = new Date(`${startDate}T00:00:00`);
           const endRef = new Date(subscriptionExpiry.endDate.getTime());
           const availableDays = Math.floor((endRef.getTime() - startRef.getTime()) / (1000 * 60 * 60 * 24)) + 1;
           if (availableDays <= 0) {
             setGenerating(false);
             showModal(
               "error",
               "Fecha fuera de la vigencia de tu plan",
               `Tu suscripción actual está vigente hasta el ${subscriptionExpiry.formattedDate}. Elige una fecha de inicio anterior o renueva tu plan para seguir planificando.`
             );
             return;
           }
           effectiveDuration = Math.min(requestedDuration, availableDays);
           effectivePostsCount = Math.max(1, Math.min(requestedPostsCount, effectiveDuration));
         }

         const res = await fetch("/api/ai/generate-strategy", {
             method: "POST",
             headers: { "Content-Type": "application/json" },
             body: JSON.stringify({ 
                 goal: selectedGoal, 
                 goalName: goals.find(g => g.id === selectedGoal)?.title, 
                 businessType, 
                 expectations,
                 promotions: onlyNicheRadar ? "" : activePromotions,
                 includePromotions: onlyNicheRadar ? false : includePromotionsInStrategy,
                 promoImageMode,
                 selectedPromotions: onlyNicheRadar ? [] : promosToUse,
                  feedAudit: useFeedAudit ? feedAudit : null,
                 nicheContext: (useRadarContext || onlyNicheRadar) && radarAnalysis ? (radarAnalysis.summary || JSON.stringify(radarAnalysis.trends || [])) : "",
                 onlyNicheRadar,
                 businessData,
                 userId: effectiveUserId || user?.uid,
                 profileId: activeProfile?.id || 'default',
                 postsPerWeek: effectivePostsCount,
                 duration: effectiveDuration,
                 startDate,
                 startTime,
                 selectedFormats,
                 catalogUsage: onlyNicheRadar ? "none" : catalogUsage,
                 catalogoItems: onlyNicheRadar ? [] : itemsToUse.map((item: any) => ({
                     id: item.id,
                     name: item.name,
                     description: item.description,
                     type: item.type,
                     category: item.category || null,
                     price: item.price || null,
                     offerPrice: item.offerPrice || null,
                     imageUrl: item.imageUrl || null,
                     hasImage: Boolean(item.imageUrl && typeof item.imageUrl === 'string' && (item.imageUrl.startsWith('http') || item.imageUrl.startsWith('/')))
                  })),
                 usePromptStyles,
                 selectedPromptStyles: usePromptStyles ? selectedPromptStyles : [],
                 isCommercialPoster: isCommercialPosterOnly,
                 connectedPlatforms: {
                     facebook: !!activeProfile?.facebookToken_enc && (selectedNetworks.length === 0 || selectedNetworks.includes('facebook')),
                     instagram: !!activeProfile?.instagramToken_enc && (selectedNetworks.length === 0 || selectedNetworks.includes('instagram')),
                     tiktok: !!activeProfile?.tiktokToken_enc && (selectedNetworks.length === 0 || selectedNetworks.includes('tiktok')),
                     youtube: isYoutubeConnected && (selectedNetworks.length === 0 || selectedNetworks.includes('youtube')),
                     x: isXConnected && (selectedNetworks.length === 0 || selectedNetworks.includes('x')),
                     googleBusiness: isGbpConnected && (selectedNetworks.length === 0 || selectedNetworks.includes('googleBusiness'))
                 }
             })
         });
         const rawText = await res.text();
         let data: any = null;
         try {
             data = JSON.parse(rawText);
         } catch {
             if (res.status === 504 || res.status === 502) {
                 throw new Error("El servidor tardó demasiado en responder (504). Intenta nuevamente o elige una duración de 7 o 14 días.");
             }
             throw new Error(`Error del servidor (HTTP ${res.status}). Intenta nuevamente en unos segundos.`);
         }
         if (!res.ok) {
             throw new Error(data?.error || "Error al generar la estrategia");
         }
         const rawStrategy: StrategyPost[] = Array.isArray(data.strategy) ? data.strategy : [];
         const boundedStrategy = subscriptionExpiry?.endDate
           ? rawStrategy.filter((post) => {
               const postDate = computePostDate(startDate, startTime, post.dayOffset, post.suggestedTime, post.format);
               return postDate.getTime() <= subscriptionExpiry.endDate!.getTime();
             })
           : rawStrategy;

         setStrategyResult(boundedStrategy);
         setRestoredDraftAt(null);
         try {
             const draftKey = `socialpilot_strategy_draft_${activeProfile?.id || 'default'}`;
             localStorage.setItem(
                 draftKey,
                 JSON.stringify({
                     strategy: boundedStrategy,
                     goal: selectedGoal,
                     duration: strategyDuration,
                     savedAt: new Date().toISOString(),
                 })
             );
         } catch {
             // Ignorar error de almacenamiento local
         }
         if (data.quotaInfo) {
             setQuotaInfo(data.quotaInfo);
         }

         // Auto save entire JSON to history
         if (user) {
             const goalName = goals.find(g => g.id === selectedGoal)?.title || selectedGoal;
             await addDoc(collection(db, "user_strategies"), {
                 userId: user.uid,
                 profileId: activeProfile?.id || 'default',
                 goal: goalName,
                 businessType,
                 strategyJson: data.strategy,
                 createdAt: new Date()
             }).catch(e => console.error("Error saving strategy history:", e));
         }
      } catch (err: any) {
          setError(err.message || "Error al generar la estrategia.");
      } finally {
          setGenerating(false);
      }
  };

  const handleAcceptPlan = async () => {
    if (!strategyResult || !user) return;
    
    const strategyVideos = (strategyResult || []).filter(p => {
        const fmt = (p.format || '').toLowerCase();
        return fmt.includes('reel') || fmt.includes('video');
    }).length;

    if (!isUserAdmin(user?.email)) {
       if (postsThisMonth + strategyResult.length > planLimit) {
          setError(`¡Límite de publicaciones alcanzado! Tu plan ${userPlan.toUpperCase()} permite ${planLimit} posts al mes. Ya tienes ${postsThisMonth} agendados o publicados y esta estrategia suma ${strategyResult.length}.`);
          return;
       }
       if (videoLimit > 0 && (videosThisMonth + strategyVideos > videoLimit)) {
          setError(`¡Límite de videos alcanzado! Tu plan ${userPlan.toUpperCase()} permite ${videoLimit} videos al mes. Ya tienes ${videosThisMonth} usados o agendados y esta estrategia suma ${strategyVideos} video(s).`);
          return;
       }
    }

    const activeId = activeProfile?.id || 'default';
    
    // Phase 9: Check for previous strategy posts pending
    const qPendingAI = query(
        collection(db, "social_posts"),
        where("userId", "==", user.uid),
        where("profileId", "==", activeId),
        where("status", "==", "pending"),
        where("generatedBy", "==", "ai_strategy")
    );
    
    const pendingAISnapshot = await getDocs(qPendingAI);
    
    if (pendingAISnapshot.size > 0) {
        showModal("confirm", "Sustituir Estrategia", `Tienes ${pendingAISnapshot.size} posts sugeridos de tu estrategia anterior. Al aceptar esta nueva planificación, los anteriores serán descartados para evitar conflictos. ¿Deseas continuar?`, () => {
            setModal(prev => ({ ...prev, isOpen: false }));
            executeAcceptPlan(pendingAISnapshot);
        });
        return;
    }

    executeAcceptPlan(pendingAISnapshot);
  };

  const executeAcceptPlan = async (pendingAISnapshot: any) => {
    setAccepting(true);
    try {
        // Delete old AI strategy posts
        for (const docSnap of pendingAISnapshot.docs) {
           await deleteDoc(doc(db, "social_posts", docSnap.id));
        }

        const postsRef = collection(db, "social_posts");
        let scheduledCount = 0;
        for (const post of (strategyResult || [])) {
            const scheduledDate = computePostDate(startDate, startTime, post.dayOffset, post.suggestedTime, post.format);
            if (subscriptionExpiry?.endDate && scheduledDate.getTime() > subscriptionExpiry.endDate.getTime()) {
                continue;
            }
            scheduledCount++;

            // Determine format for database mapping
            const fmt = post.format?.toLowerCase() || "";
            const postType = fmt.includes('reel') || fmt.includes('video') ? 'Reel' : (fmt.includes('historia') || fmt.includes('story') ? 'Story' : 'Post');

            const postBaseText = `${post.content}\n\n${post.cta}`;
            const finalTextWithContact = appendContactInfo(postBaseText, activeProfile);

            const matchedItem = catalogoItems.find((it: any) => it.id === post.productId);
            const resolvedPrice = post.productPrice || matchedItem?.price || null;
            const resolvedOfferPrice = post.productOfferPrice || matchedItem?.offerPrice || null;
            const resolvedBaseImage = post.baseImageUrl || (matchedItem?.imageUrl && typeof matchedItem.imageUrl === 'string' && (matchedItem.imageUrl.startsWith('http') || matchedItem.imageUrl.startsWith('/')) ? matchedItem.imageUrl : null);
            const effectivePromoImgMode = post.promoImageMode || (post.isCommercialPoster ? 'with_text' : undefined);
            const effectiveIsCommercialPoster = effectivePromoImgMode
                ? effectivePromoImgMode === 'with_text'
                : Boolean(post.isCommercialPoster ?? isCommercialPosterOnly);

            const newPostRef = await addDoc(postsRef, {
                userId: user.uid,
                profileId: activeProfile?.id || 'default',
                text: finalTextWithContact,
                idea: post.hook,
                type: postType,
                status: 'confirmed', // DIRECTAMENTE AGENDADO Y CONFIRMADO
                scheduledFor: scheduledDate,
                createdAt: new Date(),
                networks: ['instagram', 'facebook'], // Default
                generatedBy: 'ai_strategy',
                visualStyle: post.visualStyle || null,
                promptTemplateId: post.promptTemplateId || null,
                previewUrl: post.previewUrl || null,
                imageDirection: post.imageDirection || null,
                productId: post.productId || null,
                productName: post.productName || matchedItem?.name || null,
                productDescription: post.productDescription || matchedItem?.description || null,
                productPrice: resolvedPrice,
                productOfferPrice: resolvedOfferPrice,
                baseImageUrl: resolvedBaseImage || null,
                hasProductImage: Boolean(resolvedBaseImage),
                imageUrl: resolvedBaseImage || null,
                imageUrls: resolvedBaseImage ? [resolvedBaseImage] : [],
                isPromotion: Boolean(post.isPromotion || matchedItem?.type === 'promocion'),
                promoImageMode: effectivePromoImgMode || null,
                isCommercialPoster: effectiveIsCommercialPoster,
                layoutPosition: post.layoutPosition || null,
                fontStyle: post.fontStyle || null,
                textFormatLabel: post.textFormatLabel || null,
                artDirectionReasoning: post.artDirectionReasoning || null,
                videoCommand: post.videoCommand || null,
                videoTemplateName: post.videoTemplateName || null,
                videoCategory: post.videoCategory || null,
                videoMotionStyle: post.videoMotionStyle || null,
                videoPrompt: post.videoPrompt || null,
                videoDuration: postType === 'Reel' ? 10 : null,
                needsBaseImageFirst: Boolean(postType === 'Reel' && (post.needsBaseImageFirst || !resolvedBaseImage))
            });

            try {
                const idToken = await auth.currentUser?.getIdToken();
                await fetch('/api/tasks/schedule', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${idToken}` },
                    body: JSON.stringify({ postId: newPostRef.id, scheduledFor: scheduledDate.toISOString() })
                });
            } catch (scheduleErr) {
                console.error("Warning: Could not schedule GCP task", scheduleErr);
            }
        }
        if (scheduledCount === 0 && subscriptionExpiry?.endDate) {
            showModal(
              "error",
              "Sin publicaciones dentro de la vigencia",
              `Todas las fechas superaban el vencimiento de tu plan (${subscriptionExpiry.formattedDate}). Ajusta la fecha de inicio o renueva tu suscripción.`
            );
            return;
        }
        showModal("success", "¡Planificación Agendada!", "Tus publicaciones han quedado inmediatamente agendadas y confirmadas en tu calendario de redes sociales.", () => {
            router.push("/automatizacion-rrss/panel");
        });
    } catch(err) {
        console.error("Error accepting plan:", err);
        setError("Error al guardar la planificación en tu calendario.");
        setAccepting(false);
    }
  };

  const buildShareablePosts = () => {
    const list = strategyResult || [];
    return list
      .map((post) => {
        const scheduledDate = computePostDate(startDate, startTime, post.dayOffset, post.suggestedTime, post.format);
        if (subscriptionExpiry?.endDate && scheduledDate.getTime() > subscriptionExpiry.endDate.getTime()) {
          return null;
        }
        const postBaseText = `${post.content}\n\n${post.cta}`;
        const finalTextWithContact = appendContactInfo(postBaseText, activeProfile);
        const matchedItem = catalogoItems.find((it: any) => it.id === post.productId);
        const resolvedBaseImage =
          post.baseImageUrl ||
          (matchedItem?.imageUrl && typeof matchedItem.imageUrl === 'string' && (matchedItem.imageUrl.startsWith('http') || matchedItem.imageUrl.startsWith('/'))
            ? matchedItem.imageUrl
            : null);
        const effectivePromoImgMode = post.promoImageMode || (post.isCommercialPoster ? 'with_text' : undefined);
        const effectiveIsCommercialPoster = effectivePromoImgMode
          ? effectivePromoImgMode === 'with_text'
          : Boolean(post.isCommercialPoster ?? isCommercialPosterOnly);

        return {
          ...post,
          scheduledForIso: scheduledDate.toISOString(),
          finalText: finalTextWithContact,
          productName: post.productName || matchedItem?.name || null,
          productDescription: post.productDescription || matchedItem?.description || null,
          productPrice: post.productPrice || matchedItem?.price || null,
          productOfferPrice: post.productOfferPrice || matchedItem?.offerPrice || null,
          baseImageUrl: resolvedBaseImage || null,
          isPromotion: Boolean(post.isPromotion || matchedItem?.type === 'promocion'),
          promoImageMode: effectivePromoImgMode || null,
          isCommercialPoster: effectiveIsCommercialPoster,
        };
      })
      .filter(Boolean);
  };

  const handleShareWhatsApp = async () => {
    if (!strategyResult || strategyResult.length === 0 || sharingChannel) return;
    setSharingChannel("whatsapp");
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const postsPayload = buildShareablePosts();
      const res = await fetch("/api/strategy/share", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          profileId: activeProfile?.id || "default",
          brandName: activeProfile?.name || businessData.businessName || "Tu Marca",
          brandLogo: activeProfile?.logoUrl || activeProfile?.logo || null,
          goalTitle: goals.find((g) => g.id === selectedGoal)?.title || "Planificación Estratégica",
          startDate,
          startTime,
          networks: selectedNetworks.length > 0 ? selectedNetworks : ["instagram", "facebook"],
          posts: postsPayload,
          channel: "whatsapp",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "No se pudo generar el enlace para WhatsApp.");
      }
      setLastShareUrl(data.shareUrl);
      const brandLabel = activeProfile?.name || businessData.businessName || "tu marca";
      const waText = `¡Hola! Ya está lista la planificación de contenidos para ${brandLabel} (${postsPayload.length} publicaciones). Puedes revisarla y aprobarla directamente aquí: ${data.shareUrl}`;
      const rawPhone = (activeProfile?.whatsapp || activeProfile?.phone || "").replace(/[^\d]/g, "");
      const waUrl = rawPhone
        ? `https://wa.me/${rawPhone}?text=${encodeURIComponent(waText)}`
        : `https://wa.me/?text=${encodeURIComponent(waText)}`;
      window.open(waUrl, "_blank", "noopener,noreferrer");
    } catch (err: any) {
      showModal("error", "Error al compartir por WhatsApp", err?.message || "Intenta nuevamente.");
    } finally {
      setSharingChannel(null);
    }
  };

  const openEmailShareModal = () => {
    setShareEmail(activeProfile?.email || user?.email || "");
    setShareCustomMessage("");
    setShareModalError("");
    setShowEmailShareModal(true);
  };

  const handleSendShareEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareEmail.trim() || !shareEmail.includes("@")) {
      setShareModalError("Ingresa un correo electrónico válido.");
      return;
    }
    setSharingChannel("email");
    setShareModalError("");
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const postsPayload = buildShareablePosts();
      const res = await fetch("/api/strategy/share", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          profileId: activeProfile?.id || "default",
          brandName: activeProfile?.name || businessData.businessName || "Tu Marca",
          brandLogo: activeProfile?.logoUrl || activeProfile?.logo || null,
          goalTitle: goals.find((g) => g.id === selectedGoal)?.title || "Planificación Estratégica",
          startDate,
          startTime,
          networks: selectedNetworks.length > 0 ? selectedNetworks : ["instagram", "facebook"],
          posts: postsPayload,
          channel: "email",
          recipientEmail: shareEmail.trim(),
          customMessage: shareCustomMessage.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "No se pudo enviar el correo.");
      }
      setLastShareUrl(data.shareUrl);
      setShowEmailShareModal(false);
      showModal(
        "success",
        "¡Planificación Enviada por Correo!",
        `Enviamos el enlace de revisión y aprobación a ${shareEmail.trim()}. Quien lo reciba podrá revisar todo el calendario y aprobarlo en un clic.`
      );
    } catch (err: any) {
      setShareModalError(err?.message || "No se pudo enviar el correo.");
    } finally {
      setSharingChannel(null);
    }
  };

  if (loading) return <div className="p-8 font-bold text-slate-400">Cargando Estrategia...</div>;

  return (
    <div className="space-y-8 animate-in fade-in duration-500 relative">
      <div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
          <span className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-2xl shadow-lg shadow-indigo-600/30 text-white">🚀</span>
          Estrategia de Contenidos con Agentes
        </h1>
        <p className="text-slate-500 font-medium mt-2 max-w-2xl leading-relaxed">
          Selecciona tu objetivo principal y nuestro equipo de agentes especializados diseñará un plan táctico de publicaciones a medida para tu negocio.
        </p>
      </div>

      {/* Planes enviados para aprobación del cliente */}
      <SharedStrategiesList />

      {/* Barra de Cuotas Disponibles del Plan */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 rounded-2xl border border-indigo-900/50 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-lg">
            📊
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase font-black tracking-wider text-indigo-300">
                {getPlanConfig(userPlan).name}
              </span>
              {isUserAdmin(user?.email) && <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-black px-2 py-0.5 rounded-full border border-emerald-500/30">ADMIN</span>}
            </div>
            <p className="text-xs text-slate-300 font-medium">Cuotas disponibles este mes (nuestros agentes adaptarán la estrategia a tu saldo):</p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
          <div className="bg-white/10 backdrop-blur-sm border border-white/10 px-3.5 py-2 rounded-xl flex items-center gap-2.5">
            <span className="text-base">📝</span>
            <div className="text-left">
              <div className="text-[10px] font-bold text-slate-300 uppercase">Posts Disponibles</div>
              <div className="text-xs font-black text-white">{isUserAdmin(user?.email) ? 'Ilimitados' : `${Math.max(0, planLimit - postsThisMonth)} / ${planLimit}`}</div>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-sm border border-white/10 px-3.5 py-2 rounded-xl flex items-center gap-2.5">
            <span className="text-base">🎬</span>
            <div className="text-left">
              <div className="text-[10px] font-bold text-slate-300 uppercase">Videos Disponibles</div>
              <div className="text-xs font-black text-white">{isUserAdmin(user?.email) ? 'Ilimitados' : `${Math.max(0, videoLimit - videosThisMonth)} / ${videoLimit}`}</div>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-sm border border-white/10 px-3.5 py-2 rounded-xl flex items-center gap-2.5">
            <span className="text-base">🖼️</span>
            <div className="text-left">
              <div className="text-[10px] font-bold text-slate-300 uppercase">Imágenes Disponibles</div>
              <div className="text-xs font-black text-white">{isUserAdmin(user?.email) ? 'Ilimitadas' : `${Math.max(0, imageLimit - imagesThisMonth)} / ${imageLimit}`}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Indicador de Empresa de Prueba Activa (Admin) */}
      {(activeProfile?.isTestProfile || (activeProfile?.id && activeProfile.id.startsWith('prof_test_'))) && (
        <div className="bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border-2 border-amber-300 p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-amber-950 animate-in fade-in">
          <div className="flex items-center gap-3">
            <span className="text-3xl p-2 bg-amber-100/80 rounded-xl">{activeProfile?.icon || '🧪'}</span>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-200 text-amber-900 border border-amber-300">
                  🧪 Modo Prueba
                </span>
                <h4 className="text-sm font-black text-slate-900">
                  Estrategia Piloto para &quot;{activeProfile?.name}&quot;
                </h4>
              </div>
              <p className="text-xs text-slate-600 font-medium mt-0.5">
                Rubro: <strong>{activeProfile?.rubro || 'General'}</strong> • Nuestros agentes redactarán los posts basándose en los {catalogoItems.length} productos y servicios de su catálogo.
              </p>
            </div>
          </div>
          <Link
            href="/automatizacion-rrss/panel/catalogo"
            className="px-4 py-2 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-black text-xs rounded-xl transition-all shadow-xs shrink-0 flex items-center gap-1.5"
          >
            <span>📦 Ver / Editar Productos ({catalogoItems.length})</span>
            <span>→</span>
          </Link>
        </div>
      )}

      <div className="bg-white p-6 md:p-8 rounded-[32px] border-2 border-slate-100 shadow-xl shadow-slate-200/50 relative overflow-hidden">
          {userPlan === 'free' && !isUserAdmin(user?.email) && (
              <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex flex-col items-center justify-center p-8 text-center rounded-[32px]">
                  <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center text-4xl mb-6 shadow-2xl border-4 border-slate-700">🔒</div>
                  <h3 className="text-3xl font-black text-white mb-3">Planifica el Mes con Agentes</h3>
                  <p className="text-slate-200 font-medium max-w-md mb-8 leading-relaxed">
                    El generador de calendario estratégico está disponible desde el <strong className="text-white">Plan PyME Esencial ($59.990)</strong> y <strong className="text-white">Plan PyME Crecimiento ($99.990)</strong>. Actívalo para tener tu mes completo de contenido listo en minutos.
                  </p>
                  <Link href="/confirmar-plan?plan=crecimiento" className="bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 px-10 rounded-2xl transition-all shadow-lg hover:shadow-indigo-500/50 hover:-translate-y-1">
                      Activar Plan PyME Crecimiento ($99.990)
                  </Link>
              </div>
          )}

          <div className={`space-y-6 ${userPlan === 'free' && !isUserAdmin(user?.email) ? 'opacity-30 pointer-events-none blur-sm' : ''}`}>
             {/* BANNER DEMOSTRACIÓN PLAN 14 DÍAS + RADAR DE NICHO */}
             <div className="p-4 bg-gradient-to-r from-rose-50 via-amber-50 to-orange-50 rounded-2xl border-2 border-rose-300/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
               <div className="flex items-center gap-3">
                 <span className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-600 to-orange-500 text-white flex items-center justify-center text-xl shrink-0 shadow-sm">
                   🍻
                 </span>
                 <div>
                   <div className="flex items-center gap-2">
                     <span className="text-[9px] font-black uppercase text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                       Ejemplo Real de 14 Días
                     </span>
                     <span className="text-xs font-black text-slate-900">Muestra Manía Restobar</span>
                   </div>
                   <p className="text-[11px] text-slate-600 font-medium mt-0.5">
                     Mira cómo nuestros agentes planificaron 14 días con Radar de Nicho, posteo diario + historias y balance con/sin texto.
                   </p>
                 </div>
               </div>
               <Link
                 href="/demo-plan-mania"
                 className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-xl transition-all shrink-0 shadow-sm flex items-center gap-1.5"
               >
                 <span>Ver Plan 14 Días</span>
                 <span>→</span>
               </Link>
             </div>

             {/* SELECTOR DE DURACIÓN DE ESTRATEGIA (Semanal vs 14 días vs Mes) */}
             <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
               <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                 <div>
                   <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                     <span>⏱️</span> Horizonte de Planificación
                   </h4>
                   <p className="text-[11px] text-slate-500 font-medium">
                     Selecciona cuántos días deseas planificar con nuestros agentes
                   </p>
                 </div>
                 <div className="inline-flex rounded-xl bg-white p-1 border border-slate-200 shadow-xs self-start sm:self-auto">
                   <button
                     type="button"
                     onClick={() => setStrategyDuration('7')}
                     className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                       strategyDuration === '7'
                         ? 'bg-slate-900 text-white shadow-xs'
                         : 'text-slate-600 hover:text-slate-900'
                     }`}
                   >
                     <span>📅 Semanal (7 días)</span>
                   </button>
                   <button
                     type="button"
                     onClick={() => setStrategyDuration('14')}
                     className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                       strategyDuration === '14'
                         ? 'bg-slate-900 text-white shadow-xs'
                         : 'text-slate-600 hover:text-slate-900'
                     }`}
                   >
                     <span>🚀 14 Días (Quincenal)</span>
                   </button>
                 </div>
               </div>

               {(() => {
                 const budget = computeStrategyPostBudget({
                   durationDays: strategyDuration === '7' ? 7 : 14,
                   planPostsLimit: planLimit,
                   postsUsedThisMonth: postsThisMonth,
                 });
                 return (
                   <div className="text-[11px] font-semibold text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
                     <div>
                       <span>
                         {!budget.canGenerate
                           ? `Sin cupo disponible este mes (${postsThisMonth}/${planLimit} piezas usadas).`
                           : strategyDuration === '7'
                           ? `Nuestros agentes diseñarán ${budget.allowedPosts} piezas estratégicas para los próximos 7 días según tu plan.`
                           : `Nuestros agentes diseñarán ${budget.allowedPosts} piezas estratégicas para cubrir 14 días según tu plan.`}
                       </span>
                       <span className="block text-[10px] text-slate-400 font-medium mt-0.5">
                         1 pieza = 1 post (publicarla en 2 o 4 redes sociales cuenta como 1 solo post).
                       </span>
                     </div>
                     <span
                       className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-md border shrink-0 self-start sm:self-auto ${
                         budget.canGenerate
                           ? "text-orange-700 bg-orange-100 border-orange-200"
                           : "text-rose-700 bg-rose-100 border-rose-200"
                       }`}
                     >
                       {budget.allowedPosts} {budget.allowedPosts === 1 ? "Post" : "Posts"}
                     </span>
                   </div>
                 );
               })()}

               {/* Selector de Tipos de Formato */}
               <div className="pt-3 border-t border-slate-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                 <div>
                   <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 block">
                     🎨 Formatos a planificar
                   </span>
                   <span className="text-[11px] text-slate-500">
                     Por defecto incluimos variedad completa; desmarca los que no quieras usar.
                   </span>
                 </div>
                 <div className="flex flex-wrap gap-1.5">
                   {[
                     { id: 'Post Fijo', label: '🖼️ Post Fijo' },
                     { id: 'Carrusel', label: '🎠 Carrusel' },
                     { id: 'Historia', label: '📱 Historia' },
                     { id: 'Reel', label: '🎬 Reel / Video' },
                   ].map((fmt) => {
                     const active = selectedFormats.includes(fmt.id);
                     return (
                       <button
                         key={fmt.id}
                         type="button"
                         onClick={() => toggleStrategyFormat(fmt.id)}
                         className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                           active
                             ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                             : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-800'
                         }`}
                       >
                         {fmt.label}
                       </button>
                     );
                   })}
                 </div>
               </div>

               {/* Selector de Redes Sociales Conectadas */}
               <div className="pt-3 border-t border-slate-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                 <div>
                   <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 block">
                     🌐 Redes sociales a publicar
                   </span>
                   <span className="text-[11px] text-slate-500">
                     Elige en cuáles de tus cuentas conectadas quieres agendar esta planificación.
                   </span>
                 </div>
                 {availableConnectedNetworks.length > 0 ? (
                   <div className="flex flex-wrap gap-1.5">
                     {availableConnectedNetworks.map((net) => {
                       const active = selectedNetworks.includes(net.id);
                       return (
                         <button
                           key={net.id}
                           type="button"
                           onClick={() => toggleStrategyNetwork(net.id)}
                           className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                             active
                               ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                               : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-800'
                           }`}
                         >
                           {net.icon}
                           <span>{net.label}</span>
                         </button>
                       );
                     })}
                   </div>
                 ) : (
                   <Link
                     href="/automatizacion-rrss/panel/configuracion"
                     className="text-xs font-bold text-slate-600 hover:text-slate-900 underline"
                   >
                     Conectar redes en Configuración →
                   </Link>
                 )}
               </div>
             </div>

                          {/* 1. ESCANEO Y DIAGNÓSTICO DE FEED DE INSTAGRAM CON NUESTROS AGENTES */}
             <InstagramFeedScanner
               businessName={activeProfile?.name || businessData.businessName || "Mi Negocio"}
               rubro={activeProfile?.rubro || (activeProfile as any)?.businessType || businessType || "Comercio"}
               feedAudit={feedAudit}
               feedScreenshotUrl={feedScreenshotUrl}
               useFeedAuditInStrategy={useFeedAudit}
               onToggleUseFeedAudit={setUseFeedAudit}
               onAuditComplete={handleFeedAuditComplete}
               onSyncRadar={handleSyncRadarWithFeedAudit}
               isSyncingRadar={syncingRadar}
             />

<div className="flex items-center justify-between">
               <h3 className="text-base font-black text-slate-900 tracking-tight">2. ¿Qué deseas lograr?</h3>
               {selectedGoal && (
                 <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 border border-indigo-100 px-3 py-1 rounded-full uppercase tracking-widest">
                   ✓ {goals.find(g => g.id === selectedGoal)?.title}
                 </span>
               )}
             </div>
             {error && <div className="p-3 bg-red-50 text-red-600 rounded-xl border border-red-100 font-bold text-sm">{error}</div>}
             
             {/* Horizontal scrollable carousel */}
             <div className="relative">
               <div className="flex flex-col sm:flex-row gap-3 sm:overflow-x-auto sm:py-2 sm:px-1 sm:hide-scrollbar sm:snap-x sm:snap-mandatory">
                 {goals.map(g => (
                   <button
                     key={g.id}
                     type="button"
                     onClick={() => setSelectedGoal(g.id)}
                     className={`sm:snap-start shrink-0 flex items-center gap-3 px-4 py-3.5 rounded-2xl border-2 transition-all text-left w-full sm:w-[210px] cursor-pointer ${
                       selectedGoal === g.id
                       ? 'border-indigo-500 bg-indigo-50/90 shadow-md shadow-indigo-100 ring-2 ring-indigo-500/15'
                       : 'border-slate-200/80 bg-slate-50/70 hover:border-indigo-300 hover:bg-white'
                     }`}
                   >
                     <span className={`text-xl shrink-0 w-9 h-9 rounded-xl flex items-center justify-center ${selectedGoal === g.id ? 'bg-white shadow-sm' : 'bg-white/80'}`}>
                       {g.icon || '🎯'}
                     </span>
                     <div className="min-w-0">
                       <div className={`font-black text-xs leading-tight ${selectedGoal === g.id ? 'text-indigo-900' : 'text-slate-800'}`}>
                         {g.title}
                       </div>
                       <div className="text-[10px] text-slate-400 font-medium mt-0.5 leading-snug line-clamp-2">
                         {g.description}
                       </div>
                     </div>
                   </button>
                 ))}
               </div>
               {goals.length > 4 && (
                 <div className="absolute right-0 top-0 bottom-2 w-12 bg-gradient-to-l from-white to-transparent pointer-events-none" />
               )}
             </div>

              {/* NIVEL 2: PROMOCIONES EN LA ESTRATEGIA */}
              <div className="p-6 bg-gradient-to-br from-rose-500/5 via-amber-500/5 to-orange-500/5 rounded-3xl border-2 border-rose-300/60 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                     <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-rose-600 to-orange-500 text-white flex items-center justify-center text-xl shadow-sm shrink-0">🔥</span>
                        <div>
                           <h3 className="text-sm md:text-base font-black text-slate-900 tracking-tight">2. Promociones para esta Estrategia</h3>
                           <p className="text-xs font-medium text-slate-500">Elige si deseas incluir promociones en este calendario y cómo se diseñarán sus imágenes.</p>
                        </div>
                     </div>

                     <div className="flex items-center gap-3 self-start sm:self-center">
                        <Link
                          href="/automatizacion-rrss/panel/catalogo"
                          className="text-xs font-bold text-rose-600 hover:text-rose-800 hover:underline shrink-0"
                        >
                          + Crear / Editar Promociones →
                        </Link>
                        <label className="flex items-center gap-2 cursor-pointer bg-white px-3.5 py-2 rounded-xl border-2 border-rose-200 shadow-xs">
                          <input
                            type="checkbox"
                            checked={includePromotionsInStrategy}
                            onChange={(e) => setIncludePromotionsInStrategy(e.target.checked)}
                            className="w-4 h-4 accent-rose-600 rounded cursor-pointer"
                          />
                          <span className="text-xs font-black text-slate-800">
                            {includePromotionsInStrategy ? '🔥 Incluir Promociones' : 'No incluir promociones'}
                          </span>
                        </label>
                     </div>
                  </div>

                  {includePromotionsInStrategy && (
                    <div className="space-y-5 pt-2 border-t border-rose-200/50 animate-in fade-in duration-300">
                      {/* A. Selector de Estilo de Imagen para las Promociones (CON TEXTO vs SIN TEXTO vs AMBOS) */}
                      <div className="bg-white p-4 rounded-2xl border border-rose-200/80 shadow-xs space-y-3">
                        <div>
                          <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                            <span>🎨</span> ¿Cómo deseas las imágenes de tus Promociones?
                          </h4>
                          <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                            Define si las publicaciones promocionales llevarán texto publicitario superpuesto o fotografía limpia.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                          <button
                            type="button"
                            onClick={() => setPromoImageMode('agent_auto')}
                            className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                              promoImageMode === 'agent_auto'
                                ? 'border-rose-600 bg-rose-50/50 shadow-xs'
                                : 'border-slate-100 bg-slate-50 hover:border-rose-200 hover:bg-white'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-black text-slate-900">🤖 Automático por Agentes</span>
                              <input type="radio" checked={promoImageMode === 'agent_auto'} onChange={() => setPromoImageMode('agent_auto')} className="accent-rose-600" />
                            </div>
                            <p className="text-[10px] text-slate-500 leading-snug">
                              Nuestros agentes analizan cada imagen y deciden el mejor formato de texto (o foto limpia).
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPromoImageMode('with_text')}
                            className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                              promoImageMode === 'with_text'
                                ? 'border-rose-600 bg-rose-50/50 shadow-xs'
                                : 'border-slate-100 bg-slate-50 hover:border-rose-200 hover:bg-white'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-black text-slate-900">🏷️ Imágenes CON Texto</span>
                              <input type="radio" checked={promoImageMode === 'with_text'} onChange={() => setPromoImageMode('with_text')} className="accent-rose-600" />
                            </div>
                            <p className="text-[10px] text-slate-500 leading-snug">
                              Diseño tipo cartel comercial con titular, oferta y precio integrados en la imagen.
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPromoImageMode('without_text')}
                            className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                              promoImageMode === 'without_text'
                                ? 'border-rose-600 bg-rose-50/50 shadow-xs'
                                : 'border-slate-100 bg-slate-50 hover:border-rose-200 hover:bg-white'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-black text-slate-900">📸 Imágenes SIN Texto</span>
                              <input type="radio" checked={promoImageMode === 'without_text'} onChange={() => setPromoImageMode('without_text')} className="accent-rose-600" />
                            </div>
                            <p className="text-[10px] text-slate-500 leading-snug">
                              Fotografía pura y limpia del plato o producto; toda la promoción y precio van en el copy.
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPromoImageMode('mixed')}
                            className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                              promoImageMode === 'mixed'
                                ? 'border-rose-600 bg-rose-50/50 shadow-xs'
                                : 'border-slate-100 bg-slate-50 hover:border-rose-200 hover:bg-white'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-black text-slate-900">🔄 Ambos (50/50)</span>
                              <input type="radio" checked={promoImageMode === 'mixed'} onChange={() => setPromoImageMode('mixed')} className="accent-rose-600" />
                            </div>
                            <p className="text-[10px] text-slate-500 leading-snug">
                              Nuestros agentes alternan carteles con texto y fotografías limpias para dar dinamismo al feed.
                            </p>
                          </button>
                        </div>
                      </div>

                      {/* B. Promociones creadas en la viñeta Promociones de Productos & Servicios */}
                      {catalogPromotions.length > 0 ? (
                        <div className="bg-white p-4 rounded-2xl border border-rose-200/80 shadow-xs space-y-3">
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                                🔥 Tus Promociones del Catálogo ({selectedPromotionIds.length} de {catalogPromotions.length} seleccionadas)
                              </h4>
                              <p className="text-[11px] text-slate-500 font-medium">
                                Marca las promociones que quieres que nuestros agentes programen en este plan:
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedPromotionIds(catalogPromotions.map((p: any) => p.id))}
                                className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] rounded-lg transition-colors cursor-pointer"
                              >
                                ✓ Todas
                              </button>
                              {selectedPromotionIds.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedPromotionIds([])}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-[11px] rounded-lg transition-colors cursor-pointer"
                                >
                                  Limpiar
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
                            {catalogPromotions.map((promo: any) => {
                              const isSelected = selectedPromotionIds.includes(promo.id);
                              const linkedProds = regularCatalogItems.filter((rp: any) =>
                                (promo.linkedProductIds || []).includes(rp.id)
                              );
                              const displayImg =
                                promo.imageUrl ||
                                linkedProds.find((rp: any) => rp.imageUrl)?.imageUrl ||
                                null;

                              return (
                                <div
                                  key={promo.id}
                                  onClick={() => {
                                    if (isSelected) {
                                      setSelectedPromotionIds(selectedPromotionIds.filter((id) => id !== promo.id));
                                    } else {
                                      setSelectedPromotionIds([...selectedPromotionIds, promo.id]);
                                    }
                                  }}
                                  className={`p-3 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-3 select-none ${
                                    isSelected
                                      ? 'border-rose-500 bg-rose-50/40 shadow-xs'
                                      : 'border-slate-100 bg-slate-50/60 hover:border-slate-200'
                                  }`}
                                >
                                  <div
                                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold ${
                                      isSelected
                                        ? 'bg-rose-600 text-white'
                                        : 'border border-slate-300 bg-white text-transparent'
                                    }`}
                                  >
                                    ✓
                                  </div>
                                  <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                                    {displayImg ? (
                                      <img src={displayImg} alt={promo.name} className="w-full h-full object-cover" />
                                    ) : (
                                      <span className="text-lg">🔥</span>
                                    )}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-1.5">
                                      <h5 className="text-xs font-black text-slate-900 truncate">{promo.name}</h5>
                                      {(promo.offerPrice || promo.price) && (
                                        <span className="text-[10px] font-black text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full shrink-0">
                                          {promo.offerPrice || promo.price}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">{promo.description}</p>
                                    {linkedProds.length > 0 && (
                                      <div className="flex items-center gap-1 flex-wrap mt-1">
                                        <span className="text-[9px] font-bold text-slate-400">Incluye:</span>
                                        {linkedProds.map((lp: any) => (
                                          <span
                                            key={lp.id}
                                            className="text-[9px] font-bold bg-indigo-50 text-indigo-700 px-1.5 py-0.2 rounded border border-indigo-100 truncate max-w-[110px]"
                                          >
                                            {lp.name}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="p-4 bg-white rounded-2xl border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="text-xs text-slate-600 font-medium">
                            💡 Puedes crear promociones con productos vinculados en la viñeta <strong>🔥 Promociones</strong> de Productos & Servicios.
                          </div>
                          <Link
                            href="/automatizacion-rrss/panel/catalogo"
                            className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs rounded-xl transition-all shrink-0 text-center"
                          >
                            + Ir a Crear Promociones
                          </Link>
                        </div>
                      )}

                      {/* C. Texto adicional de promociones del perfil o rápidas */}
                      <div className="space-y-2">
                        {activeProfile?.promotions && (
                          <label 
                            onClick={() => setPromoMode('profile')}
                            className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${promoMode === 'profile' ? 'bg-white border-amber-500 shadow-sm' : 'bg-white/60 border-slate-100 hover:bg-white'}`}
                          >
                            <input type="radio" name="promoMode" checked={promoMode === 'profile'} onChange={() => setPromoMode('profile')} className="accent-amber-600" />
                            <div className="text-left">
                              <span className="text-xs font-bold text-slate-800 block">Incluir también las promociones generales de mi perfil</span>
                              <span className="text-[11px] text-slate-500 line-clamp-1">{activeProfile.promotions}</span>
                            </div>
                          </label>
                        )}

                        <label 
                          onClick={() => setPromoMode('custom')}
                          className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${promoMode === 'custom' || !activeProfile?.promotions ? 'bg-white border-amber-500 shadow-sm' : 'bg-white/60 border-slate-100 hover:bg-white'}`}
                        >
                          <input type="radio" name="promoMode" checked={promoMode === 'custom' || !activeProfile?.promotions} onChange={() => setPromoMode('custom')} className="mt-0.5 accent-amber-600" />
                          <div className="flex-1">
                            <span className="text-xs font-bold text-slate-800">
                              Escribir una nota u oferta adicional rápida para este plan (Opcional)
                            </span>
                            {(promoMode === 'custom' || !activeProfile?.promotions) && (
                              <textarea
                                value={customPromotions}
                                onChange={e => setCustomPromotions(e.target.value)}
                                placeholder="Ej: Este fin de semana 3x2 en postres, o 20% OFF adicional..."
                                rows={2}
                                className="w-full mt-2 bg-slate-50 border border-amber-200/60 p-3 rounded-xl text-xs font-bold text-slate-700 outline-none focus:bg-white focus:ring-2 focus:ring-amber-400 resize-none"
                              />
                            )}
                          </div>
                        </label>
                      </div>
                    </div>
                  )}
              </div>

              {/* RADAR DE NICHO VINCULADO */}
              {radarAnalysis ? (
                <div
                  onClick={() => setShowRadarTopics((prev) => !prev)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setShowRadarTopics((prev) => !prev);
                    }
                  }}
                  className="p-5 bg-gradient-to-r from-sky-500/10 via-indigo-500/10 to-purple-500/10 rounded-3xl border-2 border-sky-400/30 hover:border-sky-400/60 transition-all cursor-pointer animate-in fade-in space-y-4"
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                       <span className="text-3xl">📡</span>
                       <div>
                          <div className="flex flex-wrap items-center gap-2">
                             <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">Radar de Nicho Activo: {radarAnalysis.niche || activeProfile?.rubro}</h4>
                             <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                             <span className="text-[10px] font-bold text-indigo-700 bg-white/80 border border-indigo-200 px-2 py-0.5 rounded-full">
                               {showRadarTopics ? 'Ocultar temas ▴' : 'Ver temas ▾'}
                             </span>
                          </div>
                          <p className="text-[11px] text-slate-600 font-medium mt-0.5">
                            Se detectaron {radarAnalysis.trends?.length || 0} temas candentes y {(radarAnalysis.contentIdeas || radarAnalysis.ideas)?.length || 0} ideas que alimentarán esta estrategia.
                          </p>
                       </div>
                    </div>
                    <div
                      className="flex flex-wrap items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-xs">
                         <input 
                           type="checkbox" 
                           checked={useRadarContext} 
                           onChange={e => {
                             setUseRadarContext(e.target.checked);
                             if (!e.target.checked) setOnlyNicheRadar(false);
                           }} 
                           className="w-4 h-4 accent-slate-900 rounded" 
                         />
                         <span className="text-xs font-bold text-slate-800">Conectar Radar</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !onlyNicheRadar;
                          setOnlyNicheRadar(next);
                          if (next) {
                            setUseRadarContext(true);
                            setIncludePromotionsInStrategy(false);
                            setCatalogUsage("none");
                          }
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          onlyNicheRadar
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {onlyNicheRadar ? '✓ Solo Radar de Nicho' : '🎯 Usar Solo Radar'}
                      </button>
                    </div>
                  </div>

                  {showRadarTopics && (
                    <div
                      className="pt-4 border-t border-sky-200/70 space-y-4 animate-in fade-in slide-in-from-top-1 cursor-default"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {radarAnalysis.summary && (
                        <p className="text-xs text-slate-700 bg-white/80 border border-slate-200/80 rounded-2xl p-3.5 leading-relaxed font-medium">
                          {radarAnalysis.summary}
                        </p>
                      )}

                      {Array.isArray(radarAnalysis.trends) && radarAnalysis.trends.length > 0 && (
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-wider text-indigo-700 mb-2">
                            🔥 Temas Candentes Detectados ({radarAnalysis.trends.length})
                          </p>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                            {radarAnalysis.trends.map((trend: any, idx: number) => {
                              const title = typeof trend === 'string'
                                ? trend
                                : trend?.topic || trend?.title || trend?.name || `Tema #${idx + 1}`;
                              const desc = typeof trend === 'object'
                                ? trend?.description || trend?.reason || trend?.insight || trend?.hook || ''
                                : '';
                              return (
                                <div key={idx} className="bg-white/90 border border-sky-200/80 rounded-2xl p-3 space-y-1">
                                  <p className="text-xs font-black text-slate-900 leading-snug">{title}</p>
                                  {desc && <p className="text-[11px] text-slate-600 leading-relaxed">{desc}</p>}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {Array.isArray(radarAnalysis.contentIdeas || radarAnalysis.ideas) &&
                        (radarAnalysis.contentIdeas || radarAnalysis.ideas).length > 0 && (
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-wider text-purple-700 mb-2">
                            💡 Ideas de Contenido ({(radarAnalysis.contentIdeas || radarAnalysis.ideas).length})
                          </p>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                            {(radarAnalysis.contentIdeas || radarAnalysis.ideas).map((idea: any, idx: number) => {
                              const title = typeof idea === 'string'
                                ? idea
                                : idea?.title || idea?.topic || idea?.idea || idea?.hook || `Idea #${idx + 1}`;
                              const desc = typeof idea === 'object'
                                ? idea?.description || idea?.angle || idea?.hook || ''
                                : '';
                              const format = typeof idea === 'object' ? idea?.format || idea?.type : '';
                              return (
                                <div key={idx} className="bg-white/90 border border-purple-200/80 rounded-2xl p-3 space-y-1">
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-xs font-black text-slate-900 leading-snug">{title}</p>
                                    {format && (
                                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 shrink-0">
                                        {format}
                                      </span>
                                    )}
                                  </div>
                                  {desc && desc !== title && (
                                    <p className="text-[11px] text-slate-600 leading-relaxed">{desc}</p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (!activeProfile?.rubro && !businessType) ? (
                <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-left">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">⚠️</span>
                    <p className="text-xs text-amber-800 font-medium">
                      Para que nuestros agentes analicen tendencias con el <strong>Radar de Nicho</strong>, necesitas configurar el <strong>rubro</strong> de tu negocio.
                    </p>
                  </div>
                  <Link 
                    href="/automatizacion-rrss/panel/configuracion" 
                    className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl transition-all shrink-0"
                  >
                    Configurar Rubro
                  </Link>
                </div>
              ) : null}

              {/* INTEGRACIÓN DEL CATÁLOGO DE PRODUCTOS/SERVICIOS */}
              {regularCatalogItems.length > 0 && (
                <div className="p-6 bg-white rounded-3xl border-2 border-slate-100 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">🛍️</span>
                      <div>
                        <h3 className="text-sm font-black text-slate-900 tracking-tight">3. Catálogo de Productos y Servicios</h3>
                        <p className="text-xs font-medium text-slate-500">
                          Tienes {regularCatalogItems.length} {regularCatalogItems.length === 1 ? 'producto/servicio' : 'productos/servicios'} en tu catálogo. ¿Cómo quieres integrarlos en este plan?
                        </p>
                      </div>
                    </div>
                    <Link href="/automatizacion-rrss/panel/catalogo" className="text-xs font-bold text-indigo-600 hover:underline">
                      Ver Catálogo
                    </Link>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <label 
                      onClick={() => setCatalogUsage('all')}
                      className={`flex-1 flex flex-col p-3 rounded-xl border-2 cursor-pointer transition-all ${catalogUsage === 'all' ? 'bg-indigo-50 border-indigo-500' : 'bg-slate-50 border-slate-100 hover:border-indigo-200'}`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <input type="radio" checked={catalogUsage === 'all'} onChange={() => setCatalogUsage('all')} className="accent-indigo-600" />
                        <span className="text-xs font-black text-slate-800">100% Catálogo</span>
                      </div>
                      <span className="text-[10px] text-slate-500 pl-5">Toda la estrategia se basará en tus productos, servicios y promociones.</span>
                    </label>

                    <label 
                      onClick={() => setCatalogUsage('mixed')}
                      className={`flex-1 flex flex-col p-3 rounded-xl border-2 cursor-pointer transition-all ${catalogUsage === 'mixed' ? 'bg-indigo-50 border-indigo-500' : 'bg-slate-50 border-slate-100 hover:border-indigo-200'}`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <input type="radio" checked={catalogUsage === 'mixed'} onChange={() => setCatalogUsage('mixed')} className="accent-indigo-600" />
                        <span className="text-xs font-black text-slate-800">A medias (Recomendado)</span>
                      </div>
                      <span className="text-[10px] text-slate-500 pl-5">Mezcla tus productos/servicios y promociones con contenido general y de valor.</span>
                    </label>

                    <label 
                      onClick={() => setCatalogUsage('none')}
                      className={`flex-1 flex flex-col p-3 rounded-xl border-2 cursor-pointer transition-all ${catalogUsage === 'none' ? 'bg-indigo-50 border-indigo-500' : 'bg-slate-50 border-slate-100 hover:border-indigo-200'}`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <input type="radio" checked={catalogUsage === 'none'} onChange={() => setCatalogUsage('none')} className="accent-indigo-600" />
                        <span className="text-xs font-black text-slate-800">No usar productos individuales</span>
                      </div>
                      <span className="text-[10px] text-slate-500 pl-5">Solo usar las promociones marcadas arriba o contenido general.</span>
                    </label>
                  </div>

                  {/* SELECCIÓN DE PRODUCTOS Y SERVICIOS ESPECÍFICOS PARA ESTA PLANIFICACIÓN */}
                  {catalogUsage !== 'none' && (
                    <div className="pt-2 border-t border-slate-100">
                      <PlanProductsSelector
                        items={regularCatalogItems}
                        selectedItemIds={selectedCatalogItemIds}
                        onChangeSelectedIds={setSelectedCatalogItemIds}
                        loading={loadingCatalog}
                        title="Selecciona qué Productos o Servicios incluir en este Plan"
                        subtitle="Nuestros agentes generarán publicaciones destacando específicamente los ítems seleccionados."
                      />
                    </div>
                  )}
                </div>
              )}

              {/* INTEGRACIÓN DE ESTILOS VISUALES DE PROMPTS IA */}
              <PromptStyleSelector
                enabled={usePromptStyles}
                onToggleEnabled={setUsePromptStyles}
                selectedStyles={selectedPromptStyles}
                onChangeSelectedStyles={setSelectedPromptStyles}
                isCommercialPosterOnly={isCommercialPosterOnly}
                onToggleCommercialPosterOnly={setIsCommercialPosterOnly}
              />

              {/* FECHA Y HORA DE INICIO DE LA PLANIFICACIÓN */}
              <div className="p-6 bg-gradient-to-br from-indigo-50/70 via-purple-50/50 to-white rounded-3xl border-2 border-indigo-100/80 shadow-xs space-y-4">
                  <div className="flex items-center gap-3">
                      <span className="text-2xl">📅</span>
                      <div>
                          <h3 className="text-sm font-black text-slate-900 tracking-tight">Fecha y Hora de Inicio del Plan</h3>
                          <p className="text-xs font-medium text-slate-500">Define a partir de qué día y hora comenzará a publicarse esta estrategia.</p>
                      </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                          <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                            Fecha de Inicio (Primer Post)
                          </label>
                          <input 
                            type="date"
                            value={startDate}
                            min={new Date().toISOString().split('T')[0]}
                            max={subscriptionExpiry?.endDateIso || undefined}
                            onChange={e => setStartDate(e.target.value)}
                            className="w-full bg-white border-2 border-slate-200 px-4 py-3 rounded-2xl font-bold text-slate-800 outline-none focus:border-indigo-500 transition-all text-sm shadow-xs"
                          />
                      </div>

                      <div>
                          <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                            Hora Preferida
                          </label>
                          <input 
                            type="time"
                            value={startTime}
                            onChange={e => setStartTime(e.target.value)}
                            className="w-full bg-white border-2 border-slate-200 px-4 py-3 rounded-2xl font-bold text-slate-800 outline-none focus:border-indigo-500 transition-all text-sm shadow-xs"
                          />
                      </div>
                  </div>

                  {scheduleContinuityInfo?.hasFuturePosts && (
                    <div className="p-4 bg-emerald-50/90 border border-emerald-200 rounded-2xl flex items-start gap-3">
                      <span className="text-xl shrink-0">🗓️</span>
                      <div className="text-xs text-emerald-900 leading-relaxed font-medium">
                        <strong className="font-black text-emerald-950 block mb-0.5">Continuación Inteligente de Calendario</strong>
                        Tienes publicaciones agendadas hasta el <strong>{scheduleContinuityInfo.lastScheduledDate?.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong>. Nuestros agentes han configurado el inicio de esta nueva estrategia para continuar el <strong>{new Date(startDate + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong> evitando cualquier solapamiento.
                      </div>
                    </div>
                  )}

                  {subscriptionExpiry?.formattedDate && (
                    <div className={`p-3.5 rounded-2xl border flex items-start gap-2.5 text-xs font-medium ${
                      subscriptionExpiry.isExpired
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : subscriptionExpiry.isExpiringSoon
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}>
                      <span className="shrink-0">{subscriptionExpiry.isExpired ? '⛔' : subscriptionExpiry.isExpiringSoon ? '⚠️' : '📅'}</span>
                      <span>
                        {subscriptionExpiry.isExpired ? (
                          <>Tu plan venció el <strong>{subscriptionExpiry.formattedDate}</strong>. Renueva tu suscripción para continuar planificando.</>
                        ) : (
                          <>
                            Tu plan actual vence el <strong>{subscriptionExpiry.formattedDate}</strong> (te quedan <strong>{subscriptionExpiry.daysRemaining} {subscriptionExpiry.daysRemaining === 1 ? 'día' : 'días'}</strong>). La planificación se ajustará automáticamente para no superar esa fecha límite.
                          </>
                        )}
                      </span>
                    </div>
                  )}

                  <div className="p-3 bg-indigo-50/80 rounded-2xl border border-indigo-100 flex items-center gap-2.5 text-xs text-indigo-900 font-semibold">
                      <span>💡</span>
                      <span>
                        El primer contenido se programará para el <strong className="text-indigo-950 font-black">{new Date(startDate + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong> a las <strong className="text-indigo-950 font-black">{startTime} hrs</strong>, distribuyendo las siguientes publicaciones de forma progresiva.
                      </span>
                  </div>
              </div>

              <div>
                  <h3 className="text-sm font-black text-slate-900 tracking-tight mb-3">Expectativas u Objetivos Especiales <span className="text-slate-400 font-medium">(Opcional)</span></h3>
                  <div className="relative">
                      <textarea 
                         value={expectations}
                         onChange={e => setExpectations(e.target.value)}
                         placeholder="Ej: Quiero enfocarme en vender zapatos rojos de verano... o lanzamos una nueva sucursal en Madrid..."
                         className="w-full bg-slate-50 border-2 border-slate-100 pl-4 pr-12 py-4 rounded-[20px] font-medium text-slate-700 outline-none focus:border-indigo-500 transition-colors resize-none mb-2 text-sm"
                         rows={3}
                      />
                      <VoiceMic 
                         onResult={(text) => setExpectations(prev => prev + (prev ? " " : "") + text)} 
                         className="absolute right-4 top-4 z-20"
                      />
                  </div>
                  <p className="text-xs text-slate-400 font-bold px-2">Combinado con tus <Link href="/automatizacion-rrss/panel/configuracion" className="text-indigo-500 underline">Datos de Negocio</Link>, nuestros agentes serán mucho más precisos.</p>
              </div>

             <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-4">
                 <p className="text-slate-400 font-bold text-xs">Negocio: <span className="text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg">{businessType || 'General'}</span></p>
                 
                 {!hasNetworks ? (
                    <Link href="/automatizacion-rrss/panel/configuracion" className="w-full sm:w-auto bg-amber-50 hover:bg-amber-100 border-2 border-amber-200 text-amber-700 font-black py-3 px-8 rounded-[24px] transition-all flex items-center justify-center gap-2 shadow-sm hover:-translate-y-1 text-sm">
                       ⚠️ Vincula una Red Social para Planificar
                    </Link>
                 ) : (
                     <button
                        onClick={handleGenerate}
                        disabled={generating || !selectedGoal}
                        className="w-full sm:w-auto bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-black py-3 px-8 rounded-[24px] transition-all shadow-xl shadow-slate-900/20 hover:-translate-y-1 disabled:hover:translate-y-0 disabled:shadow-none flex items-center justify-center gap-3 text-sm"
                     >
                         {generating ? <><div className="w-5 h-5 border-2 border-slate-400 border-t-white rounded-full animate-spin" /> Diseñando Plan con Agentes...</> : 'Generar Estrategia con Agentes 🚀'}
                     </button>
                 )}
             </div>
          </div>
      </div>

      {strategyResult && strategyResult.length > 0 && (
          <div className="bg-white border-2 border-slate-100 p-8 md:p-12 rounded-[32px] shadow-xl shadow-slate-200/50 animate-in slide-in-from-bottom-8 duration-700 space-y-12 relative overflow-hidden mt-8">
              <div className="absolute top-0 right-0 p-8 opacity-5 text-9xl pointer-events-none font-black text-indigo-500">
                  {goals.find(g => g.id === selectedGoal)?.icon || '✨'}
              </div>
              
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10 border-b border-slate-100 pb-8">
                 <div className="flex items-center gap-5">
                     <span className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center text-2xl border border-slate-200">🎯</span>
                     <div>
                        <h2 className="text-3xl font-black tracking-tight text-slate-900 mb-1">Plan Táctico de Contenidos</h2>
                        <div className="flex items-center gap-3 flex-wrap">
                           <p className="text-slate-600 font-bold tracking-widest text-xs uppercase flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Generado para {goals.find(g => g.id === selectedGoal)?.title}
                           </p>
                           <span className="bg-slate-100 text-slate-700 text-xs font-bold px-3 py-1 rounded-full border border-slate-200">
                              Plan {userPlan.toUpperCase()}: {strategyResult.length} publicaciones ({strategyResult.filter(p => (p.format || '').toLowerCase().includes('reel') || (p.format || '').toLowerCase().includes('video')).length} videos, {strategyResult.filter(p => !(p.format || '').toLowerCase().includes('reel') && !(p.format || '').toLowerCase().includes('video')).length} con imagen)
                           </span>
                        </div>
                     </div>
                 </div>
                 <div className="flex flex-wrap items-center gap-2.5">
                   <button
                     type="button"
                     onClick={handleShareWhatsApp}
                     disabled={accepting || sharingChannel !== null}
                     className="bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3.5 px-4 rounded-2xl transition-all shadow-sm flex items-center gap-2 text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                     title="Generar enlace y enviar por WhatsApp para aprobación"
                   >
                     {sharingChannel === "whatsapp" ? (
                       <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                     ) : (
                       <span>📲</span>
                     )}
                     <span>Enviar por WhatsApp</span>
                   </button>
                   <button
                     type="button"
                     onClick={openEmailShareModal}
                     disabled={accepting || sharingChannel !== null}
                     className="bg-indigo-600 hover:bg-indigo-700 text-white font-black py-3.5 px-4 rounded-2xl transition-all shadow-sm flex items-center gap-2 text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                     title="Enviar enlace por correo para revisión y aprobación"
                   >
                     <span>📧</span>
                     <span>Enviar por Correo</span>
                   </button>
                   <button
                      onClick={handleAcceptPlan}
                      disabled={accepting || sharingChannel !== null}
                      className="bg-slate-900 hover:bg-slate-800 text-white font-black py-3.5 px-6 rounded-2xl transition-all shadow-md flex items-center gap-2.5 hover:-translate-y-0.5 group disabled:opacity-50 disabled:pointer-events-none text-xs sm:text-sm cursor-pointer"
                   >
                       {accepting ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Guardando y Agendando...</> : <><span>✅</span> Aceptar y Agendar Planificación</>}
                   </button>
                 </div>
              </div>

              {lastShareUrl && (
                <div className="relative z-10 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-900">
                  <span className="font-medium">
                    🔗 <strong>Enlace de aprobación generado:</strong>{' '}
                    <a
                      href={lastShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-bold text-emerald-700 break-all"
                    >
                      {lastShareUrl}
                    </a>
                  </span>
                  <button
                    type="button"
                    onClick={() => window.open(lastShareUrl, "_blank", "noopener,noreferrer")}
                    className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-emerald-800 font-bold hover:bg-emerald-100 shrink-0 cursor-pointer"
                  >
                    Abrir página →
                  </button>
                </div>
              )}

              {restoredDraftAt && (
                <div className="relative z-10 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
                  <span>
                    💾 <strong>Planificación guardada recuperada:</strong> las fechas se ajustaron automáticamente a partir del{' '}
                    <strong>{new Date(startDate + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</strong>.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStrategyResult(null);
                      setRestoredDraftAt(null);
                      try {
                        localStorage.removeItem(`socialpilot_strategy_draft_${activeProfile?.id || 'default'}`);
                      } catch {}
                    }}
                    className="text-slate-500 hover:text-slate-900 font-bold underline shrink-0 cursor-pointer"
                  >
                    Descartar borrador
                  </button>
                </div>
              )}

              <div className="space-y-12 relative z-10">
                  {/* Group posts by weekNumber */}
                  {[...Array.from(new Set(strategyResult.map(p => p.weekNumber)))].sort().map(week => (
                      <div key={week} className="space-y-6">
                          <h3 className="text-slate-900 font-black text-2xl flex items-center gap-3">
                              <span className="bg-slate-100 text-slate-700 border border-slate-200 px-4 py-1.5 rounded-full text-xs tracking-widest uppercase">Semana {week}</span>
                          </h3>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                              {strategyResult.filter(p => p.weekNumber === week).map((post, index) => {
                                  const postDate = computePostDate(startDate, startTime, post.dayOffset, post.suggestedTime, post.format);
                                  const dateStr = postDate.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' });
                                  const timeStr = postDate.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) + ' hrs';
                                  const formatColor = 'bg-slate-100 text-slate-700 border border-slate-200';

                                  return (
                                     <div key={index} className="bg-slate-50/70 border border-slate-200/80 rounded-3xl p-6 hover:bg-white hover:border-slate-300 transition-all group relative overflow-hidden flex flex-col h-full shadow-xs hover:shadow-md">
                                         <div className="flex items-center justify-between mb-4 relative z-10">
                                            <div className="flex flex-col">
                                                <span className="text-slate-900 font-black capitalize text-lg tracking-tight">{dateStr}</span>
                                                <span className="text-slate-500 font-bold tracking-widest uppercase text-[10px] flex items-center gap-2">
                                                    <svg className="w-3 h-3 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                                    {timeStr}
                                                </span>
                                            </div>
                                            <span className={`${formatColor} font-bold text-[10px] uppercase tracking-widest px-3 py-1.5 rounded-xl`}>{post.format}</span>
                                         </div>

                                         {/* Product or Promotion badge if assigned */}
                                         {(post.productName || post.isPromotion) && (
                                            <div className={`flex flex-col gap-2 p-3.5 rounded-2xl border mb-3 relative z-10 bg-white ${post.isPromotion ? 'border-orange-200' : 'border-slate-200'}`}>
                                              <div className="flex items-center gap-2.5">
                                                {post.baseImageUrl ? (
                                                  <img 
                                                    src={post.baseImageUrl} 
                                                    alt={post.productName || 'Promo'} 
                                                    className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0" 
                                                  />
                                                ) : (
                                                  <span className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-base shrink-0">
                                                    {post.isPromotion ? '🔥' : '🛍️'}
                                                  </span>
                                                )}
                                                <div className="min-w-0 flex-1">
                                                  <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className={`text-[9px] font-black uppercase tracking-wider ${post.isPromotion ? 'text-orange-600' : 'text-slate-500'}`}>
                                                      {post.isPromotion ? 'Promoción' : 'Producto'}
                                                    </span>
                                                    {(post.productOfferPrice || post.productPrice) && (
                                                      <span className="text-[9px] font-bold bg-slate-900 text-white px-2 py-0.5 rounded-full">
                                                        {post.productOfferPrice || post.productPrice}
                                                      </span>
                                                    )}
                                                    <span className={`text-[8px] font-bold uppercase px-2 py-0.5 rounded-full ${post.baseImageUrl ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600 border border-slate-200'}`}>
                                                      {post.baseImageUrl ? '✓ Foto Lista' : 'Foto a Generar'}
                                                    </span>
                                                  </div>
                                                  <div className="text-xs font-black truncate mt-0.5 text-slate-900">
                                                    {post.productName || 'Oferta Especial'}
                                                  </div>
                                                  {post.productDescription && (
                                                    <div className="text-[10px] font-medium line-clamp-1 mt-0.5 text-slate-500">
                                                      {post.productDescription}
                                                    </div>
                                                  )}
                                                </div>
                                              </div>

                                              {/* Selector rápido por post: Imagen CON texto vs SIN texto + Formato Tipográfico de Agentes */}
                                              {!post.format.toLowerCase().includes('reel') && !post.format.toLowerCase().includes('video') && (
                                                <div className="space-y-2 pt-2 border-t border-black/5">
                                                  <div className="flex items-center justify-between gap-2">
                                                    <span className="text-[10px] font-bold text-slate-600">Formato de imagen:</span>
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        const currentWithText = post.promoImageMode ? post.promoImageMode === 'with_text' : Boolean(post.isCommercialPoster);
                                                        const nextMode = currentWithText ? 'without_text' : 'with_text';
                                                        setStrategyResult((prev) =>
                                                          (prev || []).map((item) =>
                                                            item === post
                                                              ? {
                                                                  ...item,
                                                                  promoImageMode: nextMode,
                                                                  isCommercialPoster: nextMode === 'with_text',
                                                                }
                                                              : item
                                                          )
                                                        );
                                                      }}
                                                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer border ${
                                                        (post.promoImageMode ? post.promoImageMode === 'with_text' : Boolean(post.isCommercialPoster))
                                                          ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                                                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                                      }`}
                                                      title="Haz clic para cambiar entre Imagen CON Texto y SIN Texto"
                                                    >
                                                      {(post.promoImageMode ? post.promoImageMode === 'with_text' : Boolean(post.isCommercialPoster))
                                                        ? '🏷️ Imagen CON Texto'
                                                        : '📸 Imagen SIN Texto'}
                                                    </button>
                                                  </div>

                                                  {(post.promoImageMode ? post.promoImageMode === 'with_text' : Boolean(post.isCommercialPoster)) && (
                                                    <div className="p-2.5 rounded-xl bg-white/90 border border-slate-200/80 space-y-2">
                                                      <div className="flex items-start justify-between gap-1.5">
                                                        <div>
                                                          <span className="text-[9px] font-black uppercase tracking-wider text-indigo-600 block">
                                                            🎯 Formato sugerido por nuestros agentes
                                                          </span>
                                                          <span className="text-[11px] font-black text-slate-900">
                                                            {post.textFormatLabel || 'Cabecera Superior · Bold Impacto'}
                                                          </span>
                                                        </div>
                                                      </div>
                                                      {post.artDirectionReasoning && (
                                                        <p className="text-[10px] text-slate-600 leading-snug italic">
                                                          "{post.artDirectionReasoning}"
                                                        </p>
                                                      )}
                                                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                                                        <div>
                                                          <label className="block text-[8px] font-black uppercase text-slate-400 mb-0.5">
                                                            Posición del Texto
                                                          </label>
                                                          <select
                                                            value={post.layoutPosition || 'top_banner'}
                                                            onChange={(e) => {
                                                              const newLayout = e.target.value as any;
                                                              const layoutLabels: Record<string, string> = {
                                                                split_left: 'Split Lateral Izquierdo',
                                                                split_right: 'Split Lateral Derecho',
                                                                top_banner: 'Cabecera Superior',
                                                                recipe_ingredients: 'Ficha Editorial / Atributos',
                                                              };
                                                              const fontLabels: Record<string, string> = {
                                                                bold_modern: 'Bold Impacto',
                                                                elegant_serif: 'Serif Elegante',
                                                                script_handwritten: 'Script Artesanal',
                                                                clean_minimal: 'Minimalista Limpio',
                                                                serif_script_mix: 'Mix Editorial',
                                                              };
                                                              const curFont = post.fontStyle || 'bold_modern';
                                                              setStrategyResult((prev) =>
                                                                (prev || []).map((item) =>
                                                                  item === post
                                                                    ? {
                                                                        ...item,
                                                                        layoutPosition: newLayout,
                                                                        textFormatLabel: `${layoutLabels[newLayout] || 'Cabecera Superior'} · ${fontLabels[curFont] || 'Bold Impacto'}`,
                                                                      }
                                                                    : item
                                                                )
                                                              );
                                                            }}
                                                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px] font-bold text-slate-800 outline-none focus:border-indigo-500"
                                                          >
                                                            <option value="split_left">◧ Split Izquierdo</option>
                                                            <option value="split_right">◨ Split Derecho</option>
                                                            <option value="top_banner">⬆️ Cabecera Superior</option>
                                                            <option value="recipe_ingredients">📋 Ficha Editorial</option>
                                                          </select>
                                                        </div>
                                                        <div>
                                                          <label className="block text-[8px] font-black uppercase text-slate-400 mb-0.5">
                                                            Tipografía
                                                          </label>
                                                          <select
                                                            value={post.fontStyle || 'bold_modern'}
                                                            onChange={(e) => {
                                                              const newFont = e.target.value as any;
                                                              const layoutLabels: Record<string, string> = {
                                                                split_left: 'Split Lateral Izquierdo',
                                                                split_right: 'Split Lateral Derecho',
                                                                top_banner: 'Cabecera Superior',
                                                                recipe_ingredients: 'Ficha Editorial / Atributos',
                                                              };
                                                              const fontLabels: Record<string, string> = {
                                                                bold_modern: 'Bold Impacto',
                                                                elegant_serif: 'Serif Elegante',
                                                                script_handwritten: 'Script Artesanal',
                                                                clean_minimal: 'Minimalista Limpio',
                                                                serif_script_mix: 'Mix Editorial',
                                                              };
                                                              const curLayout = post.layoutPosition || 'top_banner';
                                                              setStrategyResult((prev) =>
                                                                (prev || []).map((item) =>
                                                                  item === post
                                                                    ? {
                                                                        ...item,
                                                                        fontStyle: newFont,
                                                                        textFormatLabel: `${layoutLabels[curLayout] || 'Cabecera Superior'} · ${fontLabels[newFont] || 'Bold Impacto'}`,
                                                                      }
                                                                    : item
                                                                )
                                                              );
                                                            }}
                                                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px] font-bold text-slate-800 outline-none focus:border-indigo-500"
                                                          >
                                                            <option value="bold_modern">🔥 Bold Impacto</option>
                                                            <option value="elegant_serif">✨ Serif Elegante</option>
                                                            <option value="script_handwritten">✍️ Script Artesanal</option>
                                                            <option value="clean_minimal">💎 Minimalista</option>
                                                            <option value="serif_script_mix">📰 Mix Editorial</option>
                                                          </select>
                                                        </div>
                                                      </div>
                                                    </div>
                                                  )}
                                                </div>
                                              )}
                                            </div>
                                         )}

                                         {/* Formato de imagen y texto para posts generales (sin producto/promo específica) */}
                                         {!(post.productName || post.isPromotion) && !post.format.toLowerCase().includes('reel') && !post.format.toLowerCase().includes('video') && (
                                            <div className="p-3 rounded-2xl bg-slate-100/70 border border-slate-200/80 mb-3 relative z-10 space-y-2">
                                              <div className="flex items-center justify-between gap-2">
                                                <span className="text-[10px] font-bold text-slate-600">Formato de imagen:</span>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const currentWithText = post.promoImageMode ? post.promoImageMode === 'with_text' : Boolean(post.isCommercialPoster);
                                                    const nextMode = currentWithText ? 'without_text' : 'with_text';
                                                    setStrategyResult((prev) =>
                                                      (prev || []).map((item) =>
                                                        item === post
                                                          ? {
                                                              ...item,
                                                              promoImageMode: nextMode,
                                                              isCommercialPoster: nextMode === 'with_text',
                                                            }
                                                          : item
                                                      )
                                                    );
                                                  }}
                                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer border ${
                                                    (post.promoImageMode ? post.promoImageMode === 'with_text' : Boolean(post.isCommercialPoster))
                                                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                                                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                                  }`}
                                                >
                                                  {(post.promoImageMode ? post.promoImageMode === 'with_text' : Boolean(post.isCommercialPoster))
                                                    ? '🏷️ Imagen CON Texto'
                                                    : '📸 Imagen SIN Texto'}
                                                </button>
                                              </div>
                                              {(post.promoImageMode ? post.promoImageMode === 'with_text' : Boolean(post.isCommercialPoster)) && (
                                                <div className="p-2 rounded-xl bg-white border border-slate-200/80 space-y-1">
                                                  <span className="text-[9px] font-black uppercase tracking-wider text-indigo-600 block">
                                                    🎯 Formato sugerido: {post.textFormatLabel || 'Cabecera Superior · Mix Editorial'}
                                                  </span>
                                                  {post.artDirectionReasoning && (
                                                    <p className="text-[10px] text-slate-500 leading-snug italic">
                                                      "{post.artDirectionReasoning}"
                                                    </p>
                                                  )}
                                                </div>
                                              )}
                                            </div>
                                         )}

                                         {/* Video Template badge if assigned */}
                                          {(post.videoTemplateName || post.videoCommand) && (
                                             <div className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-purple-50/80 border border-purple-100/90 mb-4 relative z-10">
                                               <span className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center text-base shrink-0">🎬</span>
                                               <div className="min-w-0 flex-1">
                                                 <div className="flex items-center gap-1.5 flex-wrap">
                                                   <span className="text-[9px] font-black text-purple-600 uppercase tracking-widest">Plantilla Oficial de Video</span>
                                                   <span className="text-[8px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
                                                     Máx 10s
                                                   </span>
                                                   {post.needsBaseImageFirst && (
                                                     <span className="text-[8px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                                                       📸 Foto previa por agentes
                                                     </span>
                                                   )}
                                                 </div>
                                                 <div className="text-xs font-black text-purple-950 truncate mt-0.5">{post.videoTemplateName || post.videoCommand}</div>
                                                 {post.videoMotionStyle && (
                                                   <div className="text-[10px] text-purple-700/80 font-medium line-clamp-1 mt-0.5">🎥 {post.videoMotionStyle}</div>
                                                 )}
                                               </div>
                                             </div>
                                          )}

                                          {/* Style badge if assigned */}
                                         {post.visualStyle && (
                                            <div className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-indigo-50/80 border border-indigo-100/90 mb-4 relative z-10">
                                              {post.previewUrl ? (
                                                <img 
                                                  src={post.previewUrl} 
                                                  alt={post.visualStyle} 
                                                  className="w-10 h-10 rounded-xl object-cover border border-indigo-200/80 shadow-xs shrink-0" 
                                                />
                                              ) : (
                                                <span className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center text-base shrink-0">🎨</span>
                                              )}
                                              <div className="min-w-0 flex-1">
                                                <div className="text-[9px] font-black text-indigo-500 uppercase tracking-widest">Estilo Visual de Agentes</div>
                                                <div className="text-xs font-black text-indigo-950 truncate">{post.visualStyle}</div>
                                                {post.imageDirection && (
                                                  <div className="text-[10px] text-slate-500 font-medium line-clamp-1 mt-0.5">{post.imageDirection}</div>
                                                )}
                                              </div>
                                            </div>
                                         )}
                                         
                                         <div className="flex-1 space-y-4 relative z-10">
                                            <div>
                                                <h4 className="text-indigo-900 font-black text-xl leading-tight mb-2">"{post.hook}"</h4>
                                                <p className="text-slate-600 text-sm font-medium leading-relaxed">{post.content}</p>
                                            </div>
                                         </div>

                                         <div className="mt-6 pt-4 border-t border-slate-200 relative z-10">
                                            <span className="absolute -top-3 left-4 bg-slate-50 group-hover:bg-white transition-colors text-slate-400 text-[9px] font-black uppercase tracking-widest px-2">Llamado a la acción</span>
                                            <p className="text-indigo-600 font-bold text-sm italic">🔸 {post.cta}</p>
                                         </div>
                                     </div>
                                  );
                              })}
                          </div>
                      </div>
                  ))}
              </div>
              
              <div className="flex justify-end pt-8 border-t border-slate-100 relative z-10">
                 <p className="text-slate-500 font-medium text-sm text-right max-w-md">Al Aceptar la Planificación, estos contenidos se enviarán a tu calendario de <strong className="text-slate-900">Próximos Posts</strong> como borradores. Podrás editarlos individualmente antes de publicar.</p>
              </div>
          </div>
      )}
      {showEmailShareModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          onClick={() => !sharingChannel && setShowEmailShareModal(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-200 space-y-5 animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-slate-900">📧 Enviar Planificación por Correo</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Confirma el correo del destinatario. Recibirá un enlace para revisar todo el calendario y aprobarlo en un clic.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !sharingChannel && setShowEmailShareModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center font-bold shrink-0 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSendShareEmail} className="space-y-4">
              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  required
                  value={shareEmail}
                  onChange={(e) => setShareEmail(e.target.value)}
                  placeholder="cliente@empresa.cl"
                  className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Por defecto mostramos el correo registrado por el cliente. Puedes cambiarlo si deseas enviarlo a otra persona.
                </p>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                  Mensaje opcional
                </label>
                <textarea
                  rows={3}
                  value={shareCustomMessage}
                  onChange={(e) => setShareCustomMessage(e.target.value)}
                  placeholder="Ej: Hola, te comparto la planificación de esta semana para tu aprobación."
                  className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 text-sm text-slate-800 outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              {shareModalError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  ⚠️ {shareModalError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={sharingChannel === "email"}
                  onClick={() => setShowEmailShareModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={sharingChannel === "email"}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-2 cursor-pointer"
                >
                  {sharingChannel === "email" ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Enviando...</span>
                    </>
                  ) : (
                    <>
                      <span>📨</span>
                      <span>Confirmar y Enviar</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <StatusModal 
        {...modal} 
        onCancel={() => setModal(prev => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
