"use client";

import Link from "next/link";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import PostCard from "./PostCard";
import { SocialPost } from "../../types/dashboard";
import { PostStatusFilter } from "../../lib/dashboard-posts";

interface PostGridProps {
  filteredPosts: SocialPost[];
  paginatedPosts: SocialPost[];
  totalPages: number;
  currentPage: number;
  selectedPostIds: string[];
  activeTab: "upcoming" | "published";
  statusFilter?: PostStatusFilter;
  networkFilter?: string;
  selectedDateFilter: Date | null;
  nextUpPostId?: string | null;
  errorCount?: number;
  userPlan: string;
  onSelectPost: (id: string, e: React.MouseEvent) => void;
  onToggleSelectAll: (filteredPosts: SocialPost[]) => void;
  onClickPost: (post: SocialPost) => void;
  onUnconfirm: (post: SocialPost, e: React.MouseEvent) => void;
  onReschedule: (post: SocialPost) => void;
  onDelete: (postId: string, e: React.MouseEvent) => void;
  onGenerateMedia: (postId: string, e: React.MouseEvent) => void;
  onResetGenerating: (postId: string, e: React.MouseEvent) => void;
  onClearDateFilter: () => void;
  onClearAllFilters?: () => void;
  onSwitchToError?: () => void;
  onPageChange: (page: number) => void;
}

/**
 * PostGrid
 * Orquestador que renderiza el grid de PostCards con paginación,
 * empty state contextual y la barra de selección/total.
 */
export default function PostGrid({
  filteredPosts,
  paginatedPosts,
  totalPages,
  currentPage,
  selectedPostIds,
  activeTab,
  statusFilter,
  networkFilter = "all",
  selectedDateFilter,
  nextUpPostId = null,
  errorCount = 0,
  userPlan,
  onSelectPost,
  onToggleSelectAll,
  onClickPost,
  onUnconfirm,
  onReschedule,
  onDelete,
  onGenerateMedia,
  onResetGenerating,
  onClearDateFilter,
  onClearAllFilters,
  onSwitchToError,
  onPageChange,
}: PostGridProps) {
  const effectiveStatus: PostStatusFilter =
    statusFilter ?? (activeTab === "published" ? "published" : "scheduled");

  const hasActiveSubFilters = Boolean(selectedDateFilter || networkFilter !== "all");
  const allSelected =
    selectedPostIds.length === filteredPosts.length && filteredPosts.length > 0;

  const emptyConfig = (() => {
    if (hasActiveSubFilters) {
      return {
        icon: "🔎",
        title: "No hay publicaciones para este filtro",
        desc: selectedDateFilter
          ? `No encontramos piezas para el ${format(selectedDateFilter, "d 'de' MMMM", { locale: es })}${
              networkFilter !== "all" ? " en la red seleccionada" : ""
            }.`
          : "No encontramos piezas en la red social seleccionada para este estado.",
        showClearFilters: true,
        showCreate: false,
        showHistoryLink: false,
      };
    }

    switch (effectiveStatus) {
      case "drafts":
        return {
          icon: "📝",
          title: "No tienes borradores pendientes",
          desc: "Cuando guardes una idea sin programar o pauses una publicación agendada, aparecerá aquí.",
          showClearFilters: false,
          showCreate: true,
          showHistoryLink: false,
        };
      case "error":
        return {
          icon: "✅",
          title: "Sin errores de publicación",
          desc: "Todas tus publicaciones procesadas están al día. Si alguna red rechaza un envío, la verás aquí para corregirla o reagendarla.",
          showClearFilters: false,
          showCreate: false,
          showHistoryLink: false,
        };
      case "published":
        return {
          icon: "📭",
          title: "No hay publicaciones recientes",
          desc: "Cuando tus piezas programadas o manuales se publiquen en tus redes, aparecerán aquí automáticamente.",
          showClearFilters: false,
          showCreate: false,
          showHistoryLink: true,
        };
      default:
        return {
          icon: "📅",
          title: "No hay publicaciones en cola",
          desc: "Crea una nueva publicación o arma una estrategia con nuestros agentes para programar tu contenido en piloto automático.",
          showClearFilters: false,
          showCreate: true,
          showHistoryLink: false,
        };
    }
  })();

  return (
    <div className="flex flex-col items-start gap-5 w-full">
      {/* Selected date summary bar (compacto) */}
      {selectedDateFilter && (
        <div className="w-full bg-orange-50/70 rounded-2xl px-4 py-3 border border-orange-200/80 flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5">
            <span className="text-base">📅</span>
            <p className="text-xs sm:text-sm font-black tracking-tight text-slate-900">
              Filtrando día:{" "}
              <span className="text-orange-700 capitalize">
                {format(selectedDateFilter, "EEEE d 'de' MMMM", { locale: es })}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClearDateFilter}
            className="bg-white text-orange-700 border border-orange-200 hover:bg-orange-100 font-bold px-3.5 py-1.5 rounded-xl text-[11px] uppercase tracking-wider shadow-2xs transition-all"
          >
            Quitar filtro de fecha
          </button>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 w-full min-w-0">
        {/* Selection bar */}
        <div className="flex items-center justify-between mb-5 px-2">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onToggleSelectAll(filteredPosts)}
              className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-indigo-600 transition-colors"
            >
              <div
                className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${
                  allSelected
                    ? "bg-indigo-600 border-indigo-600 text-white"
                    : "border-slate-200 bg-white"
                }`}
              >
                {allSelected && <span>✓</span>}
              </div>
              {allSelected ? "Deseleccionar Todo" : "Seleccionar Todo"}
            </button>
            {selectedPostIds.length > 0 && (
              <span className="text-[10px] font-black text-indigo-400 animate-pulse">
                {selectedPostIds.length} seleccionados
              </span>
            )}
          </div>
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">
            Total: {filteredPosts.length} {filteredPosts.length === 1 ? "post" : "posts"}
          </div>
        </div>

        {/* Empty state único */}
        {filteredPosts.length === 0 ? (
          <div className="premium-card p-12 sm:p-14 text-center w-full">
            <div className="w-20 h-20 bg-slate-50 text-slate-600 rounded-3xl flex items-center justify-center text-4xl mx-auto mb-5 shadow-inner border border-slate-200/70">
              {emptyConfig.icon}
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {emptyConfig.title}
            </h3>
            <p className="text-slate-500 mt-3 max-w-md mx-auto text-sm leading-relaxed font-medium">
              {emptyConfig.desc}
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              {emptyConfig.showClearFilters && (
                <button
                  type="button"
                  onClick={onClearAllFilters ?? onClearDateFilter}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-7 rounded-2xl text-xs transition-all shadow-md"
                >
                  Limpiar filtros
                </button>
              )}

              {emptyConfig.showCreate && (
                <>
                  <Link
                    href="/automatizacion-rrss/panel/crear"
                    className="bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-7 rounded-2xl text-xs transition-all shadow-md"
                  >
                    Crear Publicación
                  </Link>
                  <Link
                    href="/automatizacion-rrss/panel/estrategia?duration=7"
                    className="bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-7 rounded-2xl text-xs transition-all shadow-md shadow-orange-500/20"
                  >
                    Generar Estrategia Semanal
                  </Link>
                </>
              )}

              {effectiveStatus === "scheduled" &&
                !hasActiveSubFilters &&
                errorCount > 0 &&
                onSwitchToError && (
                  <button
                    type="button"
                    onClick={onSwitchToError}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold py-3 px-6 rounded-2xl text-xs transition-all"
                  >
                    Ver {errorCount} con error →
                  </button>
                )}

              {emptyConfig.showHistoryLink && (
                <Link
                  href="/automatizacion-rrss/panel/publicados"
                  className="bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-7 rounded-2xl text-xs transition-all shadow-md"
                >
                  Ver historial completo →
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            {/* Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {paginatedPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  isSelected={selectedPostIds.includes(post.id)}
                  userPlan={userPlan}
                  activeTab={activeTab}
                  isNextUp={effectiveStatus === "scheduled" && nextUpPostId === post.id}
                  onSelect={onSelectPost}
                  onClick={onClickPost}
                  onUnconfirm={onUnconfirm}
                  onReschedule={onReschedule}
                  onDelete={onDelete}
                  onGenerateMedia={onGenerateMedia}
                  onResetGenerating={onResetGenerating}
                />
              ))}
            </div>

            {/* Paginación */}
            {totalPages > 1 && (
              <div className="flex justify-center items-center gap-4 mt-8 pt-6 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-slate-500 flex items-center justify-center font-black hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm transition-all"
                >
                  &lt;&lt;
                </button>
                <div className="text-xs font-black uppercase tracking-widest text-slate-500">
                  Página{" "}
                  <span className="text-slate-900">{currentPage}</span> de{" "}
                  <span className="text-slate-900">{totalPages}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-slate-500 flex items-center justify-center font-black hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm transition-all"
                >
                  &gt;&gt;
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
