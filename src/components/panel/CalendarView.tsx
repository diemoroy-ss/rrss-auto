"use client";

import { useState, useMemo } from "react";
import {
  format,
  isSameDay,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  addMonths,
  subMonths,
  setHours,
  setMinutes,
} from "date-fns";
import { es } from "date-fns/locale";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  GripVertical,
  Calendar as CalendarIcon,
  Check,
  X,
  Loader2,
} from "lucide-react";
import { SocialPost, getPostNetworks, getPostTypeLabel } from "../../types/dashboard";
import { getPostRelevantDate, getPostStatusBucket } from "../../lib/dashboard-posts";
import NetworkIcon from "./NetworkIcon";

interface CalendarViewProps {
  posts: SocialPost[];
  onClickPost: (post: SocialPost) => void;
  onRescheduleDirect: (postId: string, newDateStr: string) => Promise<void>;
  onOpenRescheduleModal: (post: SocialPost) => void;
  currentMonth?: Date;
  onMonthChange?: (date: Date) => void;
  selectedPostIds?: string[];
  onToggleSelectPost?: (postId: string) => void;
}

const WEEKDAYS = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];

function getPostFormatAccent(post: SocialPost): {
  dot: string;
  border: string;
  bg: string;
} {
  const type = (post.type || post.postType || "").toLowerCase();
  const fmt = (post.format || "").toLowerCase();
  const statusBucket = getPostStatusBucket(post);

  if (statusBucket === "error") {
    return { dot: "bg-rose-500", border: "border-rose-200", bg: "bg-rose-50/70" };
  }
  if (statusBucket === "published") {
    return { dot: "bg-emerald-500", border: "border-emerald-200", bg: "bg-emerald-50/60" };
  }
  if (statusBucket === "drafts") {
    return { dot: "bg-amber-500", border: "border-amber-200", bg: "bg-amber-50/60" };
  }
  if (type.includes("reel") || type.includes("video") || fmt.includes("reel") || fmt.includes("short")) {
    return { dot: "bg-pink-500", border: "border-pink-200/80", bg: "bg-white" };
  }
  if (type.includes("carrusel") || type.includes("carousel") || (post.imageUrls && post.imageUrls.length > 1)) {
    return { dot: "bg-purple-500", border: "border-purple-200/80", bg: "bg-white" };
  }
  if (type.includes("stor") || type.includes("historia")) {
    return { dot: "bg-amber-500", border: "border-amber-200/80", bg: "bg-white" };
  }
  return { dot: "bg-indigo-500", border: "border-slate-200", bg: "bg-white" };
}

function getPostTitle(post: SocialPost): string {
  return (
    post.title?.trim() ||
    post.idea?.trim() ||
    post.copy?.trim() ||
    post.text?.trim() ||
    post.postText?.trim() ||
    "Publicación sin título"
  );
}

function getPostThumbnail(post: SocialPost): string | null {
  if (post.imageUrl) return post.imageUrl;
  if (post.imageUrls && post.imageUrls.length > 0) return post.imageUrls[0];
  if (post.previewUrl) return post.previewUrl;
  return null;
}

/**
 * CalendarView
 * Vista de calendario mensual con Drag & Drop para mover posts entre fechas
 * y edición rápida de hora en línea.
 */
export default function CalendarView({
  posts,
  onClickPost,
  onRescheduleDirect,
  onOpenRescheduleModal,
  currentMonth: controlledMonth,
  onMonthChange,
  selectedPostIds = [],
  onToggleSelectPost,
}: CalendarViewProps) {
  const [internalMonth, setInternalMonth] = useState<Date>(() => new Date());
  const activeMonth = controlledMonth ?? internalMonth;

  const setMonth = (next: Date) => {
    if (onMonthChange) {
      onMonthChange(next);
    } else {
      setInternalMonth(next);
    }
  };

  // Drag & Drop state
  const [draggedPostId, setDraggedPostId] = useState<string | null>(null);
  const [expandedDateKey, setExpandedDateKey] = useState<string | null>(null);
  const MAX_VISIBLE_PER_DAY = 2;
  const [dragOverDateKey, setDragOverDateKey] = useState<string | null>(null);
  const [savingPostId, setSavingPostId] = useState<string | null>(null);

  // Inline time editor state
  const [editingTimePostId, setEditingTimePostId] = useState<string | null>(null);
  const [editingTimeValue, setEditingTimeValue] = useState<string>("12:00");

  // Compute Monday-first month grid
  const { daysInMonth, leadingEmptyDays } = useMemo(() => {
    const start = startOfMonth(activeMonth);
    const end = endOfMonth(activeMonth);
    const days = eachDayOfInterval({ start, end });
    // getDay: 0 = Sun, 1 = Mon, ..., 6 = Sat -> convert to Mon = 0, ..., Sun = 6
    const rawDay = getDay(start);
    const mondayFirstOffset = rawDay === 0 ? 6 : rawDay - 1;
    return { daysInMonth: days, leadingEmptyDays: mondayFirstOffset };
  }, [activeMonth]);

  // Index posts by yyyy-MM-dd
  const postsByDateKey = useMemo(() => {
    const map = new Map<string, SocialPost[]>();
    for (const post of posts) {
      const d = getPostRelevantDate(post);
      if (!d) continue;
      const key = format(d, "yyyy-MM-dd");
      const list = map.get(key) ?? [];
      list.push(post);
      map.set(key, list);
    }
    // Sort each day's posts chronologically
    map.forEach((list) => {
      list.sort((a, b) => {
        const da = getPostRelevantDate(a)?.getTime() ?? 0;
        const db = getPostRelevantDate(b)?.getTime() ?? 0;
        return da - db;
      });
    });
    return map;
  }, [posts]);

  const monthPostsCount = useMemo(() => {
    let total = 0;
    for (const day of daysInMonth) {
      const key = format(day, "yyyy-MM-dd");
      total += postsByDateKey.get(key)?.length ?? 0;
    }
    return total;
  }, [daysInMonth, postsByDateKey]);

  // Drag handlers
  const handleDragStart = (e: React.DragEvent, post: SocialPost) => {
    setDraggedPostId(post.id);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", post.id);
  };

  const handleDragEnd = () => {
    setDraggedPostId(null);
    setDragOverDateKey(null);
  };

  const handleDragOver = (e: React.DragEvent, dateKey: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverDateKey !== dateKey) {
      setDragOverDateKey(dateKey);
    }
  };

  const handleDragLeave = (e: React.DragEvent, dateKey: string) => {
    const related = e.relatedTarget as Node | null;
    if (related && e.currentTarget.contains(related)) return;
    if (dragOverDateKey === dateKey) {
      setDragOverDateKey(null);
    }
  };

  const handleDrop = async (e: React.DragEvent, targetDay: Date) => {
    e.preventDefault();
    setDragOverDateKey(null);

    const postId = e.dataTransfer.getData("text/plain") || draggedPostId;
    setDraggedPostId(null);
    if (!postId) return;

    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    if (getPostStatusBucket(post) === "published") return;

    const currentDate = getPostRelevantDate(post) ?? new Date();
    if (isSameDay(currentDate, targetDay)) return;

    // Preserve original hours & minutes, move to targetDay
    const updatedDate = setMinutes(
      setHours(targetDay, currentDate.getHours()),
      currentDate.getMinutes()
    );
    const formatted = format(updatedDate, "yyyy-MM-dd'T'HH:mm");

    setSavingPostId(post.id);
    try {
      await onRescheduleDirect(post.id, formatted);
    } finally {
      setSavingPostId(null);
    }
  };

  // Inline time edit handlers
  const openTimeEditor = (e: React.MouseEvent, post: SocialPost) => {
    e.stopPropagation();
    const d = getPostRelevantDate(post) ?? new Date();
    setEditingTimePostId(post.id);
    setEditingTimeValue(format(d, "HH:mm"));
  };

  const cancelTimeEditor = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingTimePostId(null);
  };

  const saveTimeEditor = async (e: React.MouseEvent | React.FormEvent, post: SocialPost) => {
    e.stopPropagation();
    e.preventDefault();

    const [hhStr, mmStr] = editingTimeValue.split(":");
    const hh = Number(hhStr);
    const mm = Number(mmStr);
    if (Number.isNaN(hh) || Number.isNaN(mm)) {
      setEditingTimePostId(null);
      return;
    }

    const baseDate = getPostRelevantDate(post) ?? new Date();
    const updatedDate = setMinutes(setHours(baseDate, hh), mm);
    const formatted = format(updatedDate, "yyyy-MM-dd'T'HH:mm");

    setEditingTimePostId(null);
    setSavingPostId(post.id);
    try {
      await onRescheduleDirect(post.id, formatted);
    } finally {
      setSavingPostId(null);
    }
  };

  const today = new Date();

  return (
    <div className="bg-white rounded-[28px] border border-slate-200/90 shadow-sm overflow-hidden">
      {/* Header del Calendario */}
      <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-50/80 via-white to-indigo-50/30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 capitalize tracking-tight leading-none">
              {format(activeMonth, "MMMM yyyy", { locale: es })}
            </h2>
            <p className="text-xs font-medium text-slate-500 mt-1">
              {monthPostsCount} {monthPostsCount === 1 ? "publicación" : "publicaciones"} en este mes · Arrastra para cambiar de día o haz clic en la hora
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            type="button"
            onClick={() => setMonth(new Date())}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-all shadow-2xs"
          >
            Hoy
          </button>
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setMonth(subMonths(activeMonth, 1))}
              aria-label="Mes anterior"
              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMonth(addMonths(activeMonth, 1))}
              aria-label="Mes siguiente"
              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Grilla mensual (con scroll horizontal en móviles) */}
      <div className="overflow-x-auto">
        <div className="min-w-[840px]">
          {/* Cabecera días de la semana */}
          <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/70">
            {WEEKDAYS.map((dayName) => (
              <div
                key={dayName}
                className="py-2.5 text-center text-[11px] font-black uppercase tracking-widest text-slate-400"
              >
                {dayName}
              </div>
            ))}
          </div>

          {/* Celdas de días */}
          <div className="grid grid-cols-7 auto-rows-fr">
            {Array.from({ length: leadingEmptyDays }).map((_, idx) => (
              <div
                key={`empty-${idx}`}
                className="min-h-[138px] bg-slate-50/40 border-b border-r border-slate-100"
              />
            ))}

            {daysInMonth.map((day) => {
              const dateKey = format(day, "yyyy-MM-dd");
              const dayPosts = postsByDateKey.get(dateKey) ?? [];
              const isToday = isSameDay(day, today);
              const isDragOver = dragOverDateKey === dateKey;

              return (
                <div
                  key={dateKey}
                  onDragOver={(e) => handleDragOver(e, dateKey)}
                  onDragLeave={(e) => handleDragLeave(e, dateKey)}
                  onDrop={(e) => handleDrop(e, day)}
                  className={`min-h-[138px] p-2 border-b border-r border-slate-100 flex flex-col gap-1.5 transition-colors relative ${
                    isDragOver
                      ? "bg-indigo-50/80 ring-2 ring-inset ring-indigo-400"
                      : isToday
                      ? "bg-indigo-50/25"
                      : "bg-white hover:bg-slate-50/40"
                  }`}
                >
                  {/* Número del día */}
                  <div className="flex items-center justify-between px-0.5 mb-0.5">
                    <span
                      className={`text-xs font-black w-6 h-6 rounded-full flex items-center justify-center ${
                        isToday
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "text-slate-600"
                      }`}
                    >
                      {format(day, "d")}
                    </span>
                    {dayPosts.length > 0 && (
                      <span className="text-[10px] font-bold text-slate-400">
                        {dayPosts.length}
                      </span>
                    )}
                  </div>

                  {/* Indicador de drop */}
                  {isDragOver && (
                    <div className="rounded-lg border border-dashed border-indigo-400 bg-indigo-100/60 py-1 px-2 text-center text-[10px] font-black text-indigo-700 uppercase tracking-wider">
                      Soltar aquí
                    </div>
                  )}

                  {/* Lista de posts del día (máx 2 visibles para no deformar la grilla) */}
                  <div className="flex flex-col gap-1.5 flex-1">
                    {dayPosts.slice(0, MAX_VISIBLE_PER_DAY).map((post) => {
                      const postDate = getPostRelevantDate(post);
                      const timeStr = postDate ? format(postDate, "HH:mm") : "--:--";
                      const statusBucket = getPostStatusBucket(post);
                      const isDraggable = statusBucket !== "published" && savingPostId !== post.id;
                      const isDragging = draggedPostId === post.id;
                      const isSaving = savingPostId === post.id;
                      const isEditingTime = editingTimePostId === post.id;
                      const accent = getPostFormatAccent(post);
                      const thumb = getPostThumbnail(post);
                      const networks = getPostNetworks(post);

                      return (
                        <div
                          key={post.id}
                          draggable={isDraggable}
                          onDragStart={(e) => isDraggable && handleDragStart(e, post)}
                          onDragEnd={handleDragEnd}
                          onClick={() => !isEditingTime && onClickPost(post)}
                          className={`group relative rounded-xl border p-2 transition-all shadow-2xs ${accent.border} ${accent.bg} ${
                            isDraggable ? "cursor-grab active:cursor-grabbing hover:shadow-md hover:border-indigo-300" : "cursor-pointer hover:shadow-sm"
                          } ${isDragging ? "opacity-40 scale-95" : "opacity-100"} ${
                            selectedPostIds.includes(post.id) ? "ring-2 ring-indigo-500 border-indigo-500" : ""
                          }`}
                        >
                          {/* Checkbox de selección para posts pendientes o con error */}
                          {onToggleSelectPost && getPostStatusBucket(post) !== "published" && (
                            <label
                              onClick={(e) => e.stopPropagation()}
                              className="absolute top-1.5 right-1.5 z-10 flex items-center justify-center w-5 h-5 rounded-md bg-white/95 border border-slate-300 shadow-xs cursor-pointer hover:border-indigo-500"
                              title="Seleccionar para eliminar o confirmar en lote"
                            >
                              <input
                                type="checkbox"
                                checked={selectedPostIds.includes(post.id)}
                                onChange={() => onToggleSelectPost(post.id)}
                                className="w-3.5 h-3.5 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                              />
                            </label>
                          )}
                          {/* Overlay de guardado */}
                          {isSaving && (
                            <div className="absolute inset-0 bg-white/80 backdrop-blur-[1px] rounded-xl flex items-center justify-center z-20">
                              <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
                            </div>
                          )}

                          {/* Fila superior: grip + hora editable + redes */}
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <div className="flex items-center gap-1 min-w-0">
                              {isDraggable && (
                                <GripVertical className="w-3 h-3 text-slate-300 group-hover:text-indigo-400 shrink-0 -ml-0.5" />
                              )}

                              {isEditingTime ? (
                                <form
                                  onSubmit={(e) => saveTimeEditor(e, post)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="flex items-center gap-1 z-10"
                                >
                                  <input
                                    type="time"
                                    value={editingTimeValue}
                                    onChange={(e) => setEditingTimeValue(e.target.value)}
                                    autoFocus
                                    className="w-[74px] text-[11px] font-bold text-slate-800 bg-white border border-indigo-400 rounded-md px-1 py-0.5 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                  />
                                  <button
                                    type="submit"
                                    title="Guardar hora"
                                    className="p-0.5 rounded bg-indigo-600 text-white hover:bg-indigo-700"
                                  >
                                    <Check className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={cancelTimeEditor}
                                    title="Cancelar"
                                    className="p-0.5 rounded bg-slate-200 text-slate-600 hover:bg-slate-300"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </form>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) =>
                                    isDraggable
                                      ? openTimeEditor(e, post)
                                      : e.stopPropagation()
                                  }
                                  title={
                                    isDraggable
                                      ? "Haz clic para cambiar la hora"
                                      : "Hora de publicación"
                                  }
                                  className={`inline-flex items-center gap-1 text-[10px] font-black px-1.5 py-0.5 rounded-md transition-colors ${
                                    isDraggable
                                      ? "bg-slate-100 text-slate-700 hover:bg-indigo-100 hover:text-indigo-700"
                                      : "bg-emerald-100/70 text-emerald-700"
                                  }`}
                                >
                                  <Clock className="w-2.5 h-2.5" />
                                  {timeStr}
                                </button>
                              )}
                            </div>

                            {/* Redes */}
                            {!isEditingTime && (
                              <div className="flex items-center gap-0.5 shrink-0">
                                {networks.slice(0, 2).map((net) => (
                                  <span key={net} className="scale-75 origin-right">
                                    <NetworkIcon network={net} postId={`cal-${post.id}-${net}`} />
                                  </span>
                                ))}
                                {networks.length > 2 && (
                                  <span className="text-[9px] font-black text-slate-400">
                                    +{networks.length - 2}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Cuerpo: miniatura + título */}
                          <div className="flex items-start gap-1.5">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt=""
                                className="w-8 h-8 rounded-lg object-cover shrink-0 border border-slate-100"
                              />
                            ) : (
                              <span
                                className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${accent.dot}`}
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-bold text-slate-800 leading-snug line-clamp-2">
                                {getPostTitle(post)}
                              </p>
                              <div className="flex items-center justify-between mt-1">
                                <span className="text-[9px] font-bold text-slate-400 truncate">
                                  {getPostTypeLabel(post)}
                                </span>
                                {isDraggable ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onOpenRescheduleModal(post);
                                    }}
                                    title="Cambiar fecha y hora"
                                    className="opacity-0 group-hover:opacity-100 text-[9px] font-black text-indigo-600 hover:underline transition-opacity"
                                  >
                                    Mover
                                  </button>
                                ) : statusBucket === "published" ? (
                                  <span className="text-[9px] font-black text-emerald-600">
                                    ✓ Publicado
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {dayPosts.length > MAX_VISIBLE_PER_DAY && (
                      <button
                        type="button"
                        onClick={() => setExpandedDateKey(dateKey)}
                        className="w-full py-1.5 px-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 text-indigo-700 text-[11px] font-black transition-colors cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                      >
                        +{dayPosts.length - MAX_VISIBLE_PER_DAY} más en este día
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Leyenda inferior */}
      <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-[10px] font-black uppercase tracking-widest text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          {[
            { color: "bg-emerald-500", label: "Publicado" },
            { color: "bg-pink-500", label: "Reel / Video" },
            { color: "bg-purple-500", label: "Carrusel" },
            { color: "bg-indigo-500", label: "Post" },
            { color: "bg-amber-500", label: "Historia / Borrador" },
            { color: "bg-rose-500", label: "Con error" },
          ].map(({ color, label }) => (
            <div key={label} className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${color}`} />
              <span>{label}</span>
            </div>
          ))}
        </div>
        <span className="text-slate-400 normal-case font-semibold tracking-normal">
          Tip: arrastra cualquier tarjeta a otro día para reagendar al instante
        </span>
      </div>

      {/* Modal de día expandido cuando hay más de 2 publicaciones */}
      {expandedDateKey && (() => {
        const modalPosts = postsByDateKey.get(expandedDateKey) ?? [];
        const [yr, mo, dy] = expandedDateKey.split("-").map(Number);
        const modalDateObj = new Date(yr, (mo || 1) - 1, dy || 1);
        return (
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
            onClick={() => setExpandedDateKey(null)}
          >
            <div
              className="w-full max-w-2xl max-h-[82vh] bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                    <CalendarIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 capitalize">
                      {format(modalDateObj, "EEEE d 'de' MMMM yyyy", { locale: es })}
                    </h3>
                    <p className="text-xs font-medium text-slate-500">
                      {modalPosts.length} {modalPosts.length === 1 ? "publicación" : "publicaciones"} · Haz clic en la hora para editar o en una tarjeta para abrir
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setExpandedDateKey(null)}
                  className="p-2 rounded-xl hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                  title="Cerrar"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
                {modalPosts.map((post) => {
                  const postDate = getPostRelevantDate(post);
                  const timeStr = postDate ? format(postDate, "HH:mm") : "--:--";
                  const statusBucket = getPostStatusBucket(post);
                  const isEditable = statusBucket !== "published" && savingPostId !== post.id;
                  const isSaving = savingPostId === post.id;
                  const isEditingTime = editingTimePostId === post.id;
                  const accent = getPostFormatAccent(post);
                  const thumb = getPostThumbnail(post);
                  const networks = getPostNetworks(post);

                  return (
                    <div
                      key={post.id}
                      onClick={() => !isEditingTime && onClickPost(post)}
                      className={`group relative rounded-2xl border p-3 transition-all shadow-2xs hover:shadow-md cursor-pointer ${accent.border} ${accent.bg} ${
                        selectedPostIds.includes(post.id) ? "ring-2 ring-indigo-500 border-indigo-500" : ""
                      }`}
                    >
                      {onToggleSelectPost && getPostStatusBucket(post) !== "published" && (
                        <label
                          onClick={(e) => e.stopPropagation()}
                          className="absolute top-2.5 right-2.5 z-10 flex items-center justify-center w-6 h-6 rounded-lg bg-white/95 border border-slate-300 shadow-xs cursor-pointer hover:border-indigo-500"
                          title="Seleccionar para eliminar o confirmar en lote"
                        >
                          <input
                            type="checkbox"
                            checked={selectedPostIds.includes(post.id)}
                            onChange={() => onToggleSelectPost(post.id)}
                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                          />
                        </label>
                      )}
                      {isSaving && (
                        <div className="absolute inset-0 bg-white/80 backdrop-blur-[1px] rounded-2xl flex items-center justify-center z-20">
                          <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 mb-2">
                        {isEditingTime ? (
                          <form
                            onSubmit={(e) => saveTimeEditor(e, post)}
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-1 z-10"
                          >
                            <input
                              type="time"
                              value={editingTimeValue}
                              onChange={(e) => setEditingTimeValue(e.target.value)}
                              autoFocus
                              className="w-[82px] text-xs font-bold text-slate-800 bg-white border border-indigo-400 rounded-md px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            />
                            <button
                              type="submit"
                              title="Guardar hora"
                              className="p-1 rounded bg-indigo-600 text-white hover:bg-indigo-700"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={cancelTimeEditor}
                              title="Cancelar"
                              className="p-1 rounded bg-slate-200 text-slate-600 hover:bg-slate-300"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) =>
                              isEditable ? openTimeEditor(e, post) : e.stopPropagation()
                            }
                            title={isEditable ? "Haz clic para cambiar la hora" : "Hora de publicación"}
                            className={`inline-flex items-center gap-1 text-xs font-black px-2 py-0.5 rounded-lg transition-colors ${
                              statusBucket === "published"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-white/90 text-slate-700 hover:bg-indigo-100 hover:text-indigo-700 border border-slate-200/70"
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {timeStr}
                          </button>
                        )}

                        <div className="flex items-center gap-1">
                          {networks.slice(0, 4).map((net) => (
                            <NetworkIcon key={net} network={net} postId={post.id} />
                          ))}
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        {thumb && (
                          <img
                            src={thumb}
                            alt=""
                            className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200/70 bg-slate-100"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-800 line-clamp-2 leading-snug">
                            {post.idea || post.title || post.postText || "Sin título"}
                          </p>
                          <div className="flex items-center justify-between mt-1.5">
                            <span className="text-[10px] font-bold text-slate-500">
                              {getPostTypeLabel(post)}
                            </span>
                            {isEditable ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenRescheduleModal(post);
                                }}
                                className="text-[10px] font-black text-indigo-600 hover:underline cursor-pointer"
                              >
                                Mover fecha
                              </button>
                            ) : statusBucket === "published" ? (
                              <span className="text-[10px] font-black text-emerald-600">
                                ✓ Publicado
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
