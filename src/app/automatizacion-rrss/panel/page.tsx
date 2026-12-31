"use client";

import { useState, useEffect, useMemo } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { format } from "date-fns";
import { CalendarDays, LayoutGrid } from "lucide-react";
import { auth, db } from "../../../lib/firebase";
import { deleteDoc, doc } from "firebase/firestore";
import { useProfile } from "../../../contexts/ProfileContext";

// Hooks
import { useQuota } from "../../../hooks/useQuota";
import { useDashboardPosts } from "../../../hooks/useDashboardPosts";
import { usePostActions } from "../../../hooks/usePostActions";

// Componentes de UI
import DashboardHeader from "../../../components/panel/DashboardHeader";
import EcosystemClientHub from "../../../components/panel/EcosystemClientHub";
import QrHomeWidget from "../../../components/panel/QrHomeWidget";
import FidelizaHomeWidget from "../../../components/panel/FidelizaHomeWidget";
import OnboardingChecklist from "../../../components/panel/OnboardingChecklist";
import UpcomingTimeline from "../../../components/panel/UpcomingTimeline";
import CalendarView from "../../../components/panel/CalendarView";
import PostGrid from "../../../components/panel/PostGrid";
import BulkActionBar from "../../../components/panel/BulkActionBar";

// Modales
import PostDetailModal from "../../../components/panel/modals/PostDetailModal";
import UpgradeModal from "../../../components/panel/modals/UpgradeModal";
import ConfirmModal from "../../../components/panel/modals/ConfirmModal";
import RescheduleModal from "../../../components/panel/modals/RescheduleModal";
import PublishResultModal from "../../../components/panel/modals/PublishResultModal";
import StoryFormatModal from "../../../components/panel/modals/StoryFormatModal";

// Tipos
import { SocialPost, getPostNetworks } from "../../../types/dashboard";
import { getPostStatusBucket } from "../../../lib/dashboard-posts";

// ---------------------------------------------------------------------------
// Tipos de estado de modales
// ---------------------------------------------------------------------------

interface ConfirmModalState {
  isOpen: boolean;
  title: string;
  desc: string;
  confirmText: string;
  cancelText: string;
  isDanger: boolean;
  onConfirm: () => void;
  secondaryAction?: { text: string; onClick: () => void };
}

interface PublishResult {
  isOpen: boolean;
  success: boolean;
  published: string[];
  errors: string | null;
}

interface StoryFormatWarning {
  isOpen: boolean;
  post: SocialPost;
  imageUrl: string;
}

// ---------------------------------------------------------------------------
// Componente principal — orquestador liviano
// ---------------------------------------------------------------------------

export default function RrssDashboard() {
  // --- Auth ---
  const [user, setUser] = useState<any>(null);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  const { activeProfile, contractedModules, effectiveUserId } = useProfile();

  // --- Hooks de datos (solo ejecutan lecturas de Marketing cuando Marketing está contratado) ---
  const quota = useQuota(activeProfile?.id, contractedModules.marketing);
  const dashboard = useDashboardPosts(effectiveUserId || user?.uid, activeProfile?.id, "upcoming", contractedModules.marketing);

  // --- Estado de UI / modales ---
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [selectedPostIds, setSelectedPostIds] = useState<string[]>([]);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"calendar" | "grid">("calendar");

  // Modales
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [confirmModalState, setConfirmModalState] = useState<ConfirmModalState | null>(null);
  const [rescheduleData, setRescheduleData] = useState<{ id: string; date: string } | null>(null);
  const [publishResult, setPublishResult] = useState<PublishResult | null>(null);
  const [storyFormatWarning, setStoryFormatWarning] = useState<StoryFormatWarning | null>(null);

  // Loading states de acciones
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isConfirmingAll, setIsConfirmingAll] = useState(false);
  const [isCancellingAll, setIsCancellingAll] = useState(false);
  const [publishingPostId, setPublishingPostId] = useState<string | null>(null);
  const [isPublishingStory, setIsPublishingStory] = useState(false);
  const [isRegeneratingStoryMedia, setIsRegeneratingStoryMedia] = useState(false);
  const [isUploadingBaseImage, setIsUploadingBaseImage] = useState(false);
  const [isGeneratingStyledImage, setIsGeneratingStyledImage] = useState(false);

  // Posts para la vista de calendario: incluye siempre los publicados (respetando filtro de red)
  const calendarPosts = useMemo(() => {
    const seen = new Set<string>();
    const result: SocialPost[] = [];
    for (const p of dashboard.statusAndNetworkPosts) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        result.push(p);
      }
    }
    for (const p of dashboard.combinedPosts) {
      if (seen.has(p.id)) continue;
      if (getPostStatusBucket(p) !== "published") continue;
      if (dashboard.networkFilter !== "all") {
        const nets = getPostNetworks(p);
        if (!nets.includes(dashboard.networkFilter)) continue;
      }
      seen.add(p.id);
      result.push(p);
    }
    return result;
  }, [dashboard.statusAndNetworkPosts, dashboard.combinedPosts, dashboard.networkFilter]);

  // --- Hook de acciones ---
  const actions = usePostActions({
    posts: dashboard.posts,
    blogPosts: dashboard.blogPosts,
    selectedPost: dashboard.selectedPost,
    userPlan: quota.userPlan,
    quotaUsed: quota.quotaUsed,
    planLimit: quota.planLimit,
    activeProfile,
    filteredPosts: dashboard.filteredPosts,
    selectedPostIds,
    rescheduleData,
    storyFormatWarning,
    updatePostInCache: dashboard.updatePostInCache,
    removePostFromCache: dashboard.removePostFromCache,
    setQuotaUsed: quota.setQuotaUsed,
    setSelectedPost: dashboard.setSelectedPost,
    setMessage,
    setUpgradeModalOpen,
    setConfirmModalState,
    setRescheduleData,
    setPublishResult,
    setStoryFormatWarning,
    setSelectedPostIds,
    setIsUpdatingStatus,
    setIsConfirmingAll,
    setIsCancellingAll,
    setPublishingPostId,
    setIsPublishingStory,
    setIsRegeneratingStoryMedia,
    setIsUploadingBaseImage,
    setIsGeneratingStyledImage,
  });

  // Auto-dismiss message after 5s
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 5000);
    return () => clearTimeout(t);
  }, [message]);

  // --- Loading ---
  if (contractedModules.marketing && dashboard.loading) {
    return (
      <div className="animate-pulse space-y-4 max-w-4xl">
        <div className="h-10 bg-slate-200 rounded w-1/3" />
        <div className="h-64 bg-slate-200 rounded" />
      </div>
    );
  }

  const videosUsed = quota.getVideosUsed(dashboard.posts);

  return (
    <div className="w-full max-w-7xl mx-auto">

      {/* Toast */}
      {message && (
        <div className="fixed top-6 right-6 z-[9999] max-w-md w-full p-4 animate-in slide-in-from-right-10 fade-in duration-300 pointer-events-auto">
          <div
            className={`rounded-3xl p-4 shadow-2xl border flex items-center gap-3 bg-white/95 backdrop-blur-md ${
              message.type === "error"
                ? "border-rose-100 text-rose-800 shadow-rose-100/30"
                : "border-emerald-100 text-emerald-800 shadow-emerald-100/30"
            }`}
          >
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center text-lg shadow-sm ${
                message.type === "error" ? "bg-rose-50" : "bg-emerald-50"
              }`}
            >
              {message.type === "error" ? "⚠️" : "✅"}
            </div>
            <div className="flex-1">
              <p className="text-[10px] font-black tracking-tight uppercase text-slate-400">
                {message.type === "error" ? "Error del Sistema" : "Operación Exitosa"}
              </p>
              <p className="text-xs font-bold text-slate-700 mt-0.5 leading-tight">{message.text}</p>
            </div>
            <button
              onClick={() => setMessage(null)}
              className="text-slate-400 hover:text-slate-600 text-lg font-black px-2"
            >
              &times;
            </button>
          </div>
        </div>
      )}

      {/* Hub Central del Ecosistema TENVIKA (Negocio, Catálogo y Módulos Contratados) */}
      <EcosystemClientHub
        userUid={user?.uid}
        userEmail={user?.email}
        userPlan={quota.userPlan}
        activeProfile={activeProfile}
        contractedModules={contractedModules}
        postsCount={dashboard.posts.length}
      />

      {contractedModules.marketing ? (
        <>
          {/* Header de Marketing */}
          <DashboardHeader
            activeTab={dashboard.activeTab}
            displayName={user?.displayName}
            quotaUsed={quota.quotaUsed}
            planLimit={quota.planLimit}
            imagesUsed={quota.imagesUsed}
            imageLimit={quota.imageLimit}
            videosUsed={quota.videosUsed}
            videoLimit={quota.videoLimit}
            userPlan={quota.userPlan}
            onOpenUpgradeModal={() => setUpgradeModalOpen(true)}
          />

          {/* Checklist de Activación y Despegue para Nuevos Usuarios */}
          <OnboardingChecklist
            activeProfile={activeProfile}
            posts={dashboard.posts}
            onScrollToPosts={() => {
              const el = document.getElementById("post-grid-container");
              if (el) el.scrollIntoView({ behavior: "smooth" });
            }}
          />

          {/* Programación unificada: 7 días + Calendario mensual + Alerta errores + Filtros de estado y RRSS */}
          <UpcomingTimeline
            statusAndNetworkPosts={dashboard.statusAndNetworkPosts}
            statusFilter={dashboard.statusFilter}
            onSelectStatusFilter={(status) => {
              dashboard.setStatusFilter(status);
              setSelectedPostIds([]);
            }}
            statusCounts={dashboard.statusCounts}
            networkFilter={dashboard.networkFilter}
            onSelectNetworkFilter={dashboard.setNetworkFilter}
            selectedDateFilter={dashboard.selectedDateFilter}
            onSelectDateFilter={dashboard.setSelectedDateFilter}
            isCalendarOpen={isCalendarOpen}
            setIsCalendarOpen={setIsCalendarOpen}
            currentMonth={dashboard.currentMonth}
            nextMonth={dashboard.nextMonth}
            prevMonth={dashboard.prevMonth}
            daysInMonth={dashboard.daysInMonth}
            startDayIndex={dashboard.startDayIndex}
            getDotsForDate={dashboard.getDotsForDate}
          />

          {/* Selector de vista: Calendario (Drag & Drop) vs Tarjetas */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5 px-1">
            <div className="inline-flex items-center bg-slate-100/90 p-1 rounded-2xl border border-slate-200/80 shadow-2xs">
              <button
                type="button"
                onClick={() => setViewMode("calendar")}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black tracking-tight transition-all ${
                  viewMode === "calendar"
                    ? "bg-white text-indigo-700 shadow-sm border border-slate-200/70"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <CalendarDays className="w-4 h-4" />
                Calendario
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black tracking-tight transition-all ${
                  viewMode === "grid"
                    ? "bg-white text-indigo-700 shadow-sm border border-slate-200/70"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                Tarjetas
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {(() => {
                const pendingOrErrorPosts = dashboard.posts.filter(
                  (p) => p.status !== "published"
                );
                if (pendingOrErrorPosts.length === 0) return null;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmModalState({
                        title: "Limpiar programados y con error",
                        message: `¿Seguro que quieres eliminar las ${pendingOrErrorPosts.length} publicaciones programadas sin ejecutar y con error? Las publicaciones ya publicadas no se verán afectadas.`,
                        type: "error",
                        confirmText: `Eliminar (${pendingOrErrorPosts.length})`,
                        onConfirm: async () => {
                          setConfirmModalState(null);
                          try {
                            await Promise.all(
                              pendingOrErrorPosts.map((p) =>
                                deleteDoc(doc(db, "social_posts", p.id))
                              )
                            );
                            pendingOrErrorPosts.forEach((p) =>
                              dashboard.removePostFromCache(p.id, false)
                            );
                            setMessage({
                              type: "success",
                              text: `Se eliminaron ${pendingOrErrorPosts.length} publicaciones pendientes/con error.`,
                            });
                          } catch (err) {
                            console.error("Error cleaning pending/error posts:", err);
                            setMessage({
                              type: "error",
                              text: "No se pudieron eliminar algunas publicaciones. Intenta nuevamente.",
                            });
                          }
                        },
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-black transition-all cursor-pointer"
                  >
                    <span>🗑️</span>
                    Limpiar pendientes / con error ({pendingOrErrorPosts.length})
                  </button>
                );
              })()}
              <span className="text-[11px] font-bold text-slate-400">
                {viewMode === "calendar"
                  ? "Arrastra tus posts entre fechas o edita la hora directamente"
                  : `${dashboard.filteredPosts.length} ${dashboard.filteredPosts.length === 1 ? "publicación" : "publicaciones"}`}
              </span>
            </div>
          </div>

          {/* Vista Calendario o Grid único de posts */}
          <div id="post-grid-container">
            {viewMode === "calendar" ? (
              <CalendarView
                posts={calendarPosts}
                onClickPost={dashboard.setSelectedPost}
                onRescheduleDirect={async (postId, newDateStr) => {
                  await actions.handleSaveReschedule({ id: postId, date: newDateStr });
                }}
                onOpenRescheduleModal={(post) => {
                  const dateObj = post.scheduledFor?.toDate ? post.scheduledFor.toDate() : new Date();
                  setRescheduleData({ id: post.id, date: format(dateObj, "yyyy-MM-dd'T'HH:mm") });
                }}
              />
            ) : (
              <PostGrid
                filteredPosts={dashboard.filteredPosts}
                paginatedPosts={dashboard.paginatedPosts}
                totalPages={dashboard.totalPages}
                currentPage={dashboard.currentPage}
                selectedPostIds={selectedPostIds}
                activeTab={dashboard.activeTab}
                statusFilter={dashboard.statusFilter}
                networkFilter={dashboard.networkFilter}
                selectedDateFilter={dashboard.selectedDateFilter}
                nextUpPostId={dashboard.nextUpPostId}
                errorCount={dashboard.statusCounts.error}
                userPlan={quota.userPlan}
                onSelectPost={actions.toggleSelectPost}
                onToggleSelectAll={actions.toggleSelectAll}
                onClickPost={dashboard.setSelectedPost}
                onUnconfirm={actions.handleUnconfirm}
                onReschedule={(post) => {
                  const dateObj = post.scheduledFor?.toDate ? post.scheduledFor.toDate() : new Date();
                  setRescheduleData({ id: post.id, date: format(dateObj, "yyyy-MM-dd'T'HH:mm") });
                }}
                onDelete={actions.handleDelete}
                onGenerateMedia={actions.handleGenerateMedia}
                onResetGenerating={actions.handleResetGeneratingState}
                onClearDateFilter={() => dashboard.setSelectedDateFilter(null)}
                onClearAllFilters={() => {
                  dashboard.setSelectedDateFilter(null);
                  dashboard.setNetworkFilter("all");
                }}
                onSwitchToError={() => {
                  dashboard.setStatusFilter("error");
                  dashboard.setSelectedDateFilter(null);
                  setSelectedPostIds([]);
                }}
                onPageChange={dashboard.setCurrentPage}
              />
            )}
          </div>

          {/* Bulk action bar */}
          <BulkActionBar
            selectedCount={selectedPostIds.length}
            onConfirm={actions.handleBulkConfirm}
            onUnconfirm={actions.handleBulkUnconfirm}
            onDelete={actions.handleBulkDelete}
            onClear={() => setSelectedPostIds([])}
          />
        </>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {contractedModules.qr && (
            <QrHomeWidget userUid={user?.uid} activeProfile={activeProfile} />
          )}
          {contractedModules.fideliza && (
            <FidelizaHomeWidget userUid={user?.uid} activeProfile={activeProfile} />
          )}
        </div>
      )}

      {/* Full-screen loading overlay mientras publica */}
      {publishingPostId && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xl flex flex-col items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="text-center text-white max-w-sm animate-bounce">
            <div className="w-24 h-24 bg-indigo-600 rounded-[32px] flex items-center justify-center mx-auto mb-8 shadow-2xl shadow-indigo-500/40 border border-indigo-400">
              <div className="w-10 h-10 border-4 border-white/30 border-t-white animate-spin rounded-full" />
            </div>
            <h3 className="text-2xl font-black tracking-tight mb-2">Publicando Contenido...</h3>
            <p className="text-indigo-200/80 font-medium text-sm leading-relaxed">
              Estamos conectándonos con los servidores de Meta y enviando tus imágenes. Esto puede tardar unos segundos. 🚀
            </p>
          </div>
        </div>
      )}

      {/* ── Modales ── */}

      <PostDetailModal
        post={dashboard.selectedPost}
        userPlan={quota.userPlan}
        activeProfile={activeProfile}
        isUpdatingStatus={isUpdatingStatus}
        publishingPostId={publishingPostId}
        isPublishingStory={isPublishingStory}
        isGeneratingStyledImage={isGeneratingStyledImage}
        isUploadingBaseImage={isUploadingBaseImage}
        onClose={() => dashboard.setSelectedPost(null)}
        onToggleNetwork={actions.toggleNetwork}
        onChangeType={actions.handleChangeType}
        onChangeCarouselCount={actions.handleChangeCarouselCount}
        onUploadBaseImage={actions.handleUploadBaseImage}
        onRemoveBaseImage={actions.handleRemoveBaseImage}
        onGenerateStyledImage={actions.handleGenerateStyledImage}
        onGenerateMedia={actions.handleGenerateMedia}
        onResetGeneratingState={actions.handleResetGeneratingState}
        onPublishNow={actions.handlePublishNow}
        onPublishStory={actions.handlePublishStory}
        onUpdateStatus={actions.handleUpdateStatus}
        onDeletePost={actions.handleDeletePost}
      />

      <UpgradeModal
        isOpen={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
      />

      <ConfirmModal
        isOpen={!!confirmModalState?.isOpen}
        title={confirmModalState?.title ?? ""}
        desc={confirmModalState?.desc ?? ""}
        confirmText={confirmModalState?.confirmText ?? "Confirmar"}
        cancelText={confirmModalState?.cancelText ?? "Cancelar"}
        isDanger={confirmModalState?.isDanger ?? false}
        onConfirm={confirmModalState?.onConfirm ?? (() => {})}
        onCancel={() => setConfirmModalState(null)}
        secondaryAction={confirmModalState?.secondaryAction}
      />

      <RescheduleModal
        isOpen={!!rescheduleData}
        date={rescheduleData?.date ?? ""}
        isSaving={isUpdatingStatus}
        onDateChange={(date) => rescheduleData && setRescheduleData({ ...rescheduleData, date })}
        onSave={() => rescheduleData && actions.handleSaveReschedule(rescheduleData)}
        onClose={() => setRescheduleData(null)}
      />

      <PublishResultModal
        isOpen={!!publishResult?.isOpen}
        success={publishResult?.success ?? false}
        published={publishResult?.published ?? []}
        errors={publishResult?.errors ?? null}
        onClose={() => {
          setPublishResult(null);
          dashboard.setSelectedPost(null);
        }}
      />

      <StoryFormatModal
        isOpen={!!storyFormatWarning?.isOpen}
        isRegenerating={isRegeneratingStoryMedia}
        onAdapt={() => storyFormatWarning && actions.handleRegenerateStoryImage(storyFormatWarning.post)}
        onPublishAsIs={() => {
          if (storyFormatWarning) {
            const postId = storyFormatWarning.post.id;
            setStoryFormatWarning(null);
            actions.handlePublishStory(postId, true);
          }
        }}
        onClose={() => setStoryFormatWarning(null)}
      />

    </div>
  );
}
