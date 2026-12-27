"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

interface SharedPost {
  dayOffset?: number;
  suggestedTime?: string;
  scheduledForIso?: string;
  format?: string;
  hook?: string;
  content?: string;
  cta?: string;
  productName?: string | null;
  visualStyle?: string | null;
  videoTemplateName?: string | null;
  isCommercialPoster?: boolean;
  promoImageMode?: string | null;
  [key: string]: any;
}

interface SharedStrategy {
  token: string;
  brandName: string;
  brandLogo?: string | null;
  goalTitle: string;
  startDate?: string;
  startTime?: string;
  networks: string[];
  posts: SharedPost[];
  status: "pending" | "approving" | "approved";
  createdAt?: string | null;
  approvedAt?: string | null;
  approvedByName?: string | null;
  feedback?: string | null;
  scheduledCount?: number;
  customMessage?: string | null;
}

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const FORMAT_OPTIONS = ["Post Fijo", "Carrusel", "Historia", "Reel"];

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getDateKeyFromIso(iso?: string): string {
  if (!iso) return toDateKey(new Date());
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return toDateKey(new Date());
  return toDateKey(d);
}

function getTimeFromIso(iso?: string): string {
  if (!iso) return "10:00";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "10:00";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function combineDateAndTimeToIso(dateKey: string, timeStr: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const [hh, mm] = (timeStr || "10:00").split(":").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 10, mm || 0, 0, 0);
  return dt.toISOString();
}

function formatScheduledDate(iso?: string): { dayLabel: string; timeLabel: string } {
  if (!iso) return { dayLabel: "Fecha por definir", timeLabel: "" };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { dayLabel: "Fecha por definir", timeLabel: "" };
  const dayLabel = d.toLocaleDateString("es-CL", {
    weekday: "long",
    day: "numeric",
    month: "short",
  });
  const timeLabel = d.toLocaleTimeString("es-CL", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return {
    dayLabel: dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1),
    timeLabel: `${timeLabel} HRS`,
  };
}

function getFormatBadgeClass(format?: string): string {
  const f = (format || "").toLowerCase();
  if (f.includes("reel") || f.includes("video")) return "bg-[#E07A5F]/15 text-[#B84A2F] border-[#E07A5F]/35";
  if (f.includes("historia") || f.includes("story")) return "bg-[#F2CC8F]/35 text-[#8A5A12] border-[#E0B166]/50";
  if (f.includes("carrusel")) return "bg-[#81B29A]/20 text-[#2E6B4E] border-[#81B29A]/45";
  return "bg-[#3D405B]/12 text-[#3D405B] border-[#3D405B]/25";
}

function getFormatCardAccent(format?: string): string {
  const f = (format || "").toLowerCase();
  if (f.includes("reel") || f.includes("video")) return "border-t-4 border-t-[#E07A5F]";
  if (f.includes("historia") || f.includes("story")) return "border-t-4 border-t-[#F2CC8F]";
  if (f.includes("carrusel")) return "border-t-4 border-t-[#81B29A]";
  return "border-t-4 border-t-[#3D405B]";
}

export default function AprobarPlanPage() {
  const params = useParams();
  const token = String(params?.token || "");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [strategy, setStrategy] = useState<SharedStrategy | null>(null);
  const [posts, setPosts] = useState<SharedPost[]>([]);
  const [hasEdits, setHasEdits] = useState(false);

  const [viewMode, setViewMode] = useState<"calendar" | "cards">("calendar");
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverDateKey, setDragOverDateKey] = useState<string | null>(null);

  // Modal de edición / agentes
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<{
    hook: string;
    content: string;
    cta: string;
    format: string;
    dateKey: string;
    time: string;
  }>({
    hook: "",
    content: "",
    cta: "",
    format: "Post Fijo",
    dateKey: "",
    time: "10:00",
  });
  const [agentInstruction, setAgentInstruction] = useState("");
  const [regenerating, setRegenerating] = useState(false);
  const [regenError, setRegenError] = useState("");

  // Aprobación
  const [approverName, setApproverName] = useState("");
  const [feedback, setFeedback] = useState("");
  const [approving, setApproving] = useState(false);
  const [approveError, setApproveError] = useState("");

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    fetch(`/api/strategy/shared/${encodeURIComponent(token)}`)
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok || !data?.success) {
          throw new Error(data?.error || "No se encontró esta planificación.");
        }
        setStrategy(data.strategy);
        setPosts(Array.isArray(data.strategy.posts) ? data.strategy.posts : []);
      })
      .catch((err) => setError(err.message || "Error al cargar la planificación."))
      .finally(() => setLoading(false));
  }, [token]);

  const isApproved = strategy?.status === "approved";

  // Construir rango de días desde la primera hasta la última fecha planificada
  const calendarDays = useMemo(() => {
    const validDates = posts
      .map((p) => (p.scheduledForIso ? new Date(p.scheduledForIso) : null))
      .filter((d): d is Date => Boolean(d && !Number.isNaN(d.getTime())));

    const minDate = validDates.length > 0
      ? new Date(Math.min(...validDates.map((d) => d.getTime())))
      : new Date();
    const maxDate = validDates.length > 0
      ? new Date(Math.max(...validDates.map((d) => d.getTime())))
      : new Date(Date.now() + 13 * 86400000);

    const start = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate());
    const end = new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate());

    const days: Date[] = [];
    const cursor = new Date(start.getTime());
    while (cursor <= end) {
      days.push(new Date(cursor.getTime()));
      cursor.setDate(cursor.getDate() + 1);
    }
    return days;
  }, [posts]);

  const postsByDateKey = useMemo(() => {
    const map: Record<string, { post: SharedPost; index: number }[]> = {};
    posts.forEach((post, index) => {
      const key = getDateKeyFromIso(post.scheduledForIso);
      if (!map[key]) map[key] = [];
      map[key].push({ post, index });
    });
    return map;
  }, [posts]);

  const movePostToDate = (postIdx: number, targetDateKey: string) => {
    if (isApproved) return;
    setPosts((prev) => {
      const next = [...prev];
      const current = next[postIdx];
      if (!current) return prev;
      const currentTime = getTimeFromIso(current.scheduledForIso);
      const newIso = combineDateAndTimeToIso(targetDateKey, currentTime);
      next[postIdx] = {
        ...current,
        scheduledForIso: newIso,
      };
      return next;
    });
    setHasEdits(true);
  };

  const openCreateModal = (dateKey?: string) => {
    if (isApproved) return;
    setEditingIdx(-1);
    setEditForm({
      hook: "",
      content: "",
      cta: "",
      format: "Post Fijo",
      dateKey: dateKey || toDateKey(new Date()),
      time: "12:00",
    });
    setAgentInstruction("");
    setRegenError("");
  };

  const openEditModal = (idx: number) => {
    const p = posts[idx];
    if (!p) return;
    setEditingIdx(idx);
    setEditForm({
      hook: p.hook || "",
      content: p.content || "",
      cta: p.cta || "",
      format: p.format || "Post Fijo",
      dateKey: getDateKeyFromIso(p.scheduledForIso),
      time: getTimeFromIso(p.scheduledForIso),
    });
    setAgentInstruction("");
    setRegenError("");
  };

  const handleSaveEdit = () => {
    if (editingIdx === null) return;
    if (editingIdx === -1) {
      const newPost: SharedPost = {
        hook: editForm.hook.trim() || "Nueva publicación",
        content: editForm.content.trim(),
        cta: editForm.cta.trim(),
        format: editForm.format,
        scheduledForIso: combineDateAndTimeToIso(editForm.dateKey, editForm.time),
      };
      setPosts((prev) => [...prev, newPost]);
      setHasEdits(true);
      setEditingIdx(null);
      return;
    }
    setPosts((prev) => {
      const next = [...prev];
      const current = next[editingIdx];
      if (!current) return prev;
      next[editingIdx] = {
        ...current,
        hook: editForm.hook.trim(),
        content: editForm.content.trim(),
        cta: editForm.cta.trim(),
        format: editForm.format,
        scheduledForIso: combineDateAndTimeToIso(editForm.dateKey, editForm.time),
      };
      return next;
    });
    setHasEdits(true);
    setEditingIdx(null);
  };

  const handleRegenerateWithAgents = async () => {
    if (!strategy || editingIdx === null || regenerating) return;
    setRegenerating(true);
    setRegenError("");
    try {
      const res = await fetch("/api/strategy/regenerate-post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: strategy.token,
          currentPost: {
            ...(editingIdx >= 0 ? posts[editingIdx] : {}),
            hook: editForm.hook,
            content: editForm.content,
            cta: editForm.cta,
            format: editForm.format,
          },
          instruction: agentInstruction.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success || !data?.post) {
        throw new Error(data?.error || "No se pudo regenerar esta publicación.");
      }
      setEditForm((prev) => ({
        ...prev,
        hook: data.post.hook || prev.hook,
        content: data.post.content || prev.content,
        cta: data.post.cta || prev.cta,
        format: data.post.format || prev.format,
      }));
      setAgentInstruction("");
    } catch (err: any) {
      setRegenError(err?.message || "Error al modificar con nuestros agentes.");
    } finally {
      setRegenerating(false);
    }
  };

  const handleApprove = async () => {
    if (!strategy || isApproved || approving) return;
    setApproving(true);
    setApproveError("");
    try {
      const res = await fetch("/api/strategy/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: strategy.token,
          approvedByName: approverName.trim(),
          feedback: feedback.trim(),
          posts,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "No se pudo aprobar la planificación.");
      }
      setStrategy((prev) =>
        prev
          ? {
              ...prev,
              status: "approved",
              approvedAt: data.approvedAt || new Date().toISOString(),
              approvedByName: approverName.trim() || prev.approvedByName,
              feedback: feedback.trim() || prev.feedback,
              scheduledCount: data.scheduledCount ?? posts.length,
            }
          : prev
      );
      setHasEdits(false);
    } catch (err: any) {
      setApproveError(err.message || "Ocurrió un error al aprobar.");
    } finally {
      setApproving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-bold text-slate-600">Cargando planificación...</p>
        </div>
      </div>
    );
  }

  if (error || !strategy) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-sm space-y-3">
          <div className="text-4xl">🔍</div>
          <h1 className="text-xl font-black text-slate-900">Planificación no disponible</h1>
          <p className="text-sm text-slate-500">{error || "Este enlace no es válido o ya expiró."}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F1DE] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Hero · Terracota & Salvia */}
        <div className="rounded-3xl bg-gradient-to-br from-[#3D405B] to-[#2B2D42] text-white p-6 sm:p-8 border border-[#F2CC8F]/25 shadow-xl relative overflow-hidden">
          <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#E07A5F]/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#81B29A]/20 blur-3xl" />
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              {strategy.brandLogo ? (
                <img
                  src={strategy.brandLogo}
                  alt={strategy.brandName}
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-[#F2CC8F]/35 shrink-0 bg-white shadow-lg"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-[#E07A5F] border border-white/20 flex items-center justify-center text-3xl shrink-0 shadow-lg">
                  🎯
                </div>
              )}
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#F2CC8F] bg-[#F2CC8F]/15 border border-[#F2CC8F]/35 px-3 py-1 rounded-full">
                  ✨ Calendario de Contenidos · {strategy.brandName}
                </span>
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  Revisión y Aprobación de Planificación
                </h1>
                <p className="text-xs sm:text-sm text-[#F4F1DE]/80 font-medium">
                  Objetivo: <strong className="text-white">{strategy.goalTitle}</strong> ·{" "}
                  <strong className="text-[#F2CC8F]">{posts.length} publicaciones</strong> preparadas por nuestros agentes.
                </p>
              </div>
            </div>

            {isApproved ? (
              <div className="px-5 py-3 rounded-2xl bg-[#81B29A]/25 border border-[#81B29A]/50 text-[#D8F3DC] text-sm font-black flex items-center gap-2 shrink-0">
                <span>✅</span>
                <span>Planificación Aprobada y Agendada</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleApprove}
                disabled={approving}
                className="px-6 py-3.5 rounded-2xl bg-[#E07A5F] hover:bg-[#cf694e] disabled:opacity-50 text-white font-black text-sm shadow-lg shadow-[#E07A5F]/25 transition-all cursor-pointer shrink-0 flex items-center justify-center gap-2"
              >
                {approving ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Agendando...</span>
                  </>
                ) : (
                  <>
                    <span>✅</span>
                    <span>Aprobar y Agendar Planificación</span>
                  </>
                )}
              </button>
            )}
          </div>

          {strategy.customMessage && (
            <div className="relative z-10 mt-5 p-4 rounded-2xl bg-white/10 border border-white/15 text-xs sm:text-sm text-indigo-50">
              <strong className="text-amber-300">Mensaje adjunto:</strong> {strategy.customMessage}
            </div>
          )}

          {isApproved && (
            <div className="relative z-10 mt-5 p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 text-xs sm:text-sm text-emerald-100 space-y-1">
              <p className="font-bold">
                🎉 ¡Gracias! Se agendaron {strategy.scheduledCount || posts.length} publicaciones automáticamente en el calendario de {strategy.brandName}.
              </p>
              {strategy.approvedByName && (
                <p className="text-xs text-emerald-200">Aprobado por: <strong>{strategy.approvedByName}</strong></p>
              )}
              {strategy.feedback && (
                <p className="text-xs text-emerald-200">Observación: {strategy.feedback}</p>
              )}
            </div>
          )}

          {approveError && (
            <div className="relative z-10 mt-4 p-3.5 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-xs font-bold text-rose-100">
              ⚠️ {approveError}
            </div>
          )}

          {/* Barra de controles: Vista Calendario / Tarjetas + Tip Drag & Drop */}
          <div className="relative z-10 mt-6 pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              {!isApproved && (
                <>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-indigo-100 font-bold border border-white/15">
                    ✋ Arrastra una card a otro día para cambiar su fecha
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-indigo-100 font-bold border border-white/15">
                    ✏️ Haz clic en cualquier card para editar o ajustar con nuestros agentes
                  </span>
                </>
              )}
              {hasEdits && !isApproved && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/40 font-bold">
                  ● Cambios pendientes por aprobar
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
              {!isApproved && (
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="px-3.5 py-2 rounded-xl bg-[#E07A5F] hover:bg-[#cf694e] text-white text-xs font-black shadow-xs transition-all cursor-pointer"
                >
                  + Nuevo Post
                </button>
              )}
              <div className="inline-flex rounded-xl bg-white/10 p-1 border border-white/15">
                <button
                  type="button"
                  onClick={() => setViewMode("calendar")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                    viewMode === "calendar"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-indigo-100 hover:text-white"
                  }`}
                >
                  📅 Calendario
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("cards")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                    viewMode === "cards"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-indigo-100 hover:text-white"
                  }`}
                >
                  🗂️ Tarjetas
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* VISTA CALENDARIO CON DRAG & DROP (4 POR FILA) */}
        {viewMode === "calendar" ? (
          <div className="bg-[#FFFDF7] border border-[#E8E1C8] rounded-3xl p-4 sm:p-6 shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {calendarDays.map((dayDate) => {
                const key = toDateKey(dayDate);
                const dayPosts = postsByDateKey[key] || [];
                const isDropTarget = dragOverDateKey === key;
                const weekdayLabel = dayDate
                  .toLocaleDateString("es-CL", { weekday: "short" })
                  .replace(".", "");
                const monthShort = dayDate
                  .toLocaleDateString("es-CL", { month: "short" })
                  .replace(".", "");

                return (
                  <div
                    key={key}
                    onDragOver={(e) => {
                      if (isApproved) return;
                      e.preventDefault();
                      if (dragOverDateKey !== key) setDragOverDateKey(key);
                    }}
                    onDragLeave={() => {
                      if (dragOverDateKey === key) setDragOverDateKey(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverDateKey(null);
                      if (isApproved) return;
                      const idxStr = e.dataTransfer.getData("text/plain");
                      const parsedIdx = idxStr !== "" ? Number(idxStr) : draggedIdx;
                      if (parsedIdx !== null && !Number.isNaN(parsedIdx)) {
                        movePostToDate(parsedIdx, key);
                      }
                      setDraggedIdx(null);
                    }}
                    className={`min-h-[240px] rounded-2xl border p-3.5 flex flex-col gap-3 transition-all ${
                      isDropTarget
                        ? "bg-[#81B29A]/20 border-[#81B29A] ring-2 ring-[#81B29A]/40"
                        : dayPosts.length > 0
                        ? "bg-[#F9F6EA] border-[#E5DEC4]"
                        : "bg-[#FFFDF7]/60 border-[#E5DEC4]/80 border-dashed"
                    }`}
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-[#E5DEC4]">
                      <span
                        className={`text-xs font-black px-2.5 py-1 rounded-xl capitalize ${
                          dayPosts.length > 0
                            ? "bg-[#3D405B] text-[#F4F1DE] shadow-xs"
                            : "bg-[#EAE4CE] text-[#5C5F73]"
                        }`}
                      >
                        {weekdayLabel} {dayDate.getDate()} {monthShort}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {dayPosts.length > 0 ? (
                          <span className="text-[11px] font-bold text-slate-500">
                            {dayPosts.length} {dayPosts.length === 1 ? "post" : "posts"}
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400">
                            Sin posts
                          </span>
                        )}
                        {!isApproved && (
                          <button
                            type="button"
                            onClick={() => openCreateModal(key)}
                            title="Agregar un post en este día"
                            className="w-6 h-6 rounded-lg bg-[#E07A5F]/15 hover:bg-[#E07A5F] text-[#B84A2F] hover:text-white font-black text-xs flex items-center justify-center transition-colors cursor-pointer"
                          >
                            +
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3 flex-1">
                      {dayPosts.map(({ post, index }) => {
                        const timeStr = getTimeFromIso(post.scheduledForIso);
                        return (
                          <div
                            key={index}
                            draggable={!isApproved}
                            onDragStart={(e) => {
                              if (isApproved) return;
                              setDraggedIdx(index);
                              e.dataTransfer.setData("text/plain", String(index));
                              e.dataTransfer.effectAllowed = "move";
                            }}
                            onDragEnd={() => {
                              setDraggedIdx(null);
                              setDragOverDateKey(null);
                            }}
                            onClick={() => !isApproved && openEditModal(index)}
                            className={`rounded-2xl bg-white border border-slate-200/90 ${getFormatCardAccent(
                              post.format
                            )} p-3.5 shadow-xs space-y-2 transition-all ${
                              !isApproved
                                ? "cursor-grab active:cursor-grabbing hover:border-indigo-400 hover:shadow-md hover:-translate-y-0.5"
                                : ""
                            } ${draggedIdx === index ? "opacity-50 scale-95" : ""}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${getFormatBadgeClass(
                                  post.format
                                )}`}
                              >
                                {post.format || "Post"}
                              </span>
                              <span className="text-[11px] font-bold text-slate-400">
                                🕒 {timeStr}
                              </span>
                            </div>
                            <p className="text-sm font-black text-slate-900 leading-snug line-clamp-3">
                              {post.hook || `Publicación #${index + 1}`}
                            </p>
                            {post.content && (
                              <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                                {post.content}
                              </p>
                            )}
                            {post.cta && (
                              <p className="text-[11px] font-bold text-indigo-700 line-clamp-2 pt-1 border-t border-slate-100">
                                ✦ {post.cta}
                              </p>
                            )}
                            {!isApproved && (
                              <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-indigo-600">
                                <span>✏️ Editar / Agentes</span>
                                <span className="text-slate-300">⋮⋮</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* VISTA TARJETAS */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {posts.map((post, idx) => {
              const { dayLabel, timeLabel } = formatScheduledDate(post.scheduledForIso);
              const fmt = (post.format || "Post Fijo").toUpperCase();
              return (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-3xl p-5 shadow-2xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-black text-slate-900">{dayLabel}</p>
                        {timeLabel && (
                          <p className="text-[11px] font-bold text-slate-400">🕒 {timeLabel}</p>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border shrink-0 ${getFormatBadgeClass(
                          post.format
                        )}`}
                      >
                        {fmt}
                      </span>
                    </div>

                    {post.productName && (
                      <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                        <span className="text-[10px] font-black uppercase text-slate-400 block">
                          Producto / Servicio
                        </span>
                        <span className="font-bold text-slate-800">{post.productName}</span>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <h3 className="text-sm font-black text-slate-900 leading-snug">
                        {post.hook ? `"${post.hook}"` : `Publicación #${idx + 1}`}
                      </h3>
                      {post.content && (
                        <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                          {post.content}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    {post.cta && (
                      <div className="pt-3 border-t border-slate-100">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                          Llamado a la acción
                        </span>
                        <p className="text-xs font-bold text-indigo-700 leading-snug">
                          ✦ {post.cta}
                        </p>
                      </div>
                    )}

                    {!isApproved && (
                      <button
                        type="button"
                        onClick={() => openEditModal(idx)}
                        className="w-full py-2.5 px-3 rounded-xl bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200 hover:border-indigo-200 text-xs font-black transition-all cursor-pointer"
                      >
                        ✏️ Editar o Modificar con Nuestros Agentes
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Caja de confirmación al pie */}
        {!isApproved && (
          <div className="bg-[#F2EDE0] border-2 border-[#DFD7BF] rounded-3xl p-6 sm:p-8 shadow-md space-y-4">
            <h2 className="text-lg font-black text-[#2B2D42]">✅ Confirmar Aprobación</h2>
            <p className="text-xs sm:text-sm text-[#5C5F73]">
              Cuando estés conforme con las fechas y textos del calendario, presiona el botón para aprobar y agendar automáticamente.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#3D405B] mb-1">
                  Tu nombre (opcional)
                </label>
                <input
                  type="text"
                  value={approverName}
                  onChange={(e) => setApproverName(e.target.value)}
                  placeholder="Ej: Juan Pérez"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#DFD7BF] text-sm text-[#2B2D42] outline-none focus:border-[#E07A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D405B] mb-1">
                  Comentario o nota (opcional)
                </label>
                <input
                  type="text"
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Ej: ¡Se ve excelente, adelante!"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#DFD7BF] text-sm text-[#2B2D42] outline-none focus:border-[#E07A5F]"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleApprove}
                disabled={approving}
                className="px-7 py-3.5 rounded-2xl bg-[#E07A5F] hover:bg-[#cf694e] disabled:opacity-50 text-white font-black text-sm shadow-lg shadow-[#E07A5F]/25 transition-all cursor-pointer flex items-center gap-2"
              >
                {approving ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Agendando publicaciones...</span>
                  </>
                ) : (
                  <>
                    <span>✅</span>
                    <span>Aprobar y Agendar Planificación</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MODAL DE EDICIÓN MANUAL + MODIFICACIÓN CON NUESTROS AGENTES */}
      {editingIdx !== null && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
          onClick={() => !regenerating && setEditingIdx(null)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-7 max-w-2xl w-full shadow-2xl border border-slate-200 space-y-5 my-auto max-h-[92dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {editingIdx === -1 ? "➕ Agregar Nueva Publicación" : `✏️ Editar Publicación #${editingIdx + 1}`}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Modifica los textos directamente o pídele a nuestros agentes que propongan una nueva versión.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !regenerating && setEditingIdx(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center font-bold shrink-0 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Bloque: Modificar con nuestros agentes */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-50 via-purple-50 to-sky-50 border border-indigo-200/80 space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-base">✨</span>
                <span className="text-xs font-black text-indigo-950 uppercase tracking-wider">
                  Modificar esta card con nuestros agentes
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={agentInstruction}
                  onChange={(e) => setAgentInstruction(e.target.value)}
                  placeholder="Ej: Hazlo más directo, enfocado en urgencias 24/7 o agrega un caso real..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-indigo-200 text-xs sm:text-sm text-slate-800 outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleRegenerateWithAgents}
                  disabled={regenerating}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black shrink-0 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {regenerating ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Ajustando...</span>
                    </>
                  ) : (
                    <span>✨ Reescribir</span>
                  )}
                </button>
              </div>
              {regenError && (
                <p className="text-xs font-bold text-rose-600">⚠️ {regenError}</p>
              )}
            </div>

            {/* Campos editables manualmente */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                  Fecha
                </label>
                <input
                  type="date"
                  value={editForm.dateKey}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, dateKey: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-bold text-slate-800 outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                  Hora
                </label>
                <input
                  type="time"
                  value={editForm.time}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, time: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-bold text-slate-800 outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                  Formato
                </label>
                <select
                  value={editForm.format}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, format: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-bold text-slate-800 outline-none focus:border-indigo-500 bg-white"
                >
                  {FORMAT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                Titular / Idea Principal
              </label>
              <input
                type="text"
                value={editForm.hook}
                onChange={(e) => setEditForm((prev) => ({ ...prev, hook: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                Desarrollo / Copy de la Publicación
              </label>
              <textarea
                rows={4}
                value={editForm.content}
                onChange={(e) => setEditForm((prev) => ({ ...prev, content: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-700 outline-none focus:border-indigo-500 resize-y"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                Llamado a la Acción (CTA)
              </label>
              <input
                type="text"
                value={editForm.cta}
                onChange={(e) => setEditForm((prev) => ({ ...prev, cta: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-indigo-700 outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingIdx(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black cursor-pointer"
              >
                💾 Guardar Cambios en la Card
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
