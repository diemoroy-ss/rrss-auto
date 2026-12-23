"use client";

import { useEffect, useState } from "react";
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

export default function AprobarPlanPage() {
  const params = useParams();
  const token = String(params?.token || "");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [strategy, setStrategy] = useState<SharedStrategy | null>(null);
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
      })
      .catch((err) => setError(err.message || "Error al cargar la planificación."))
      .finally(() => setLoading(false));
  }, [token]);

  const handleApprove = async () => {
    if (!strategy || strategy.status === "approved" || approving) return;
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
              scheduledCount: data.scheduledCount ?? prev.posts.length,
            }
          : prev
      );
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

  const isApproved = strategy.status === "approved";

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              {strategy.brandLogo ? (
                <img
                  src={strategy.brandLogo}
                  alt={strategy.brandName}
                  className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shrink-0 bg-white"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-2xl shrink-0">
                  🎯
                </div>
              )}
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 rounded-full">
                  Plan Táctico de Contenidos · {strategy.brandName}
                </span>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  Revisión y Aprobación de Planificación
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 font-medium">
                  Objetivo: <strong className="text-slate-800">{strategy.goalTitle}</strong> ·{" "}
                  <strong className="text-slate-800">{strategy.posts.length} publicaciones</strong> preparadas por nuestros agentes.
                </p>
              </div>
            </div>

            {isApproved ? (
              <div className="px-5 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-black flex items-center gap-2 shrink-0">
                <span>✅</span>
                <span>Planificación Aprobada y Agendada</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleApprove}
                disabled={approving}
                className="px-6 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white font-black text-sm shadow-lg transition-all cursor-pointer shrink-0 flex items-center justify-center gap-2"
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
            <div className="mt-5 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700">
              <strong className="text-slate-900">Mensaje adjunto:</strong> {strategy.customMessage}
            </div>
          )}

          {isApproved && (
            <div className="mt-5 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-900 space-y-1">
              <p className="font-bold">
                🎉 ¡Gracias! Se agendaron {strategy.scheduledCount || strategy.posts.length} publicaciones automáticamente en el calendario de {strategy.brandName}.
              </p>
              {strategy.approvedByName && (
                <p className="text-xs text-emerald-800">Aprobado por: <strong>{strategy.approvedByName}</strong></p>
              )}
              {strategy.feedback && (
                <p className="text-xs text-emerald-800">Observación: {strategy.feedback}</p>
              )}
            </div>
          )}

          {approveError && (
            <div className="mt-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
              ⚠️ {approveError}
            </div>
          )}
        </div>

        {/* Grid de Publicaciones */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {strategy.posts.map((post, idx) => {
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
                    <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 shrink-0">
                      {fmt}
                    </span>
                  </div>

                  {post.productName && (
                    <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                      <span className="text-[10px] font-black uppercase text-slate-400 block">Producto / Servicio</span>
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
              </div>
            );
          })}
        </div>

        {/* Caja de confirmación al pie */}
        {!isApproved && (
          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
            <h2 className="text-lg font-black text-slate-900">Confirmar Aprobación</h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Si estás conforme con esta planificación, presiona el botón para aprobarla y agendarla automáticamente.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tu nombre (opcional)
                </label>
                <input
                  type="text"
                  value={approverName}
                  onChange={(e) => setApproverName(e.target.value)}
                  placeholder="Ej: Juan Pérez"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Comentario o nota (opcional)
                </label>
                <input
                  type="text"
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Ej: ¡Se ve excelente, adelante!"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleApprove}
                disabled={approving}
                className="px-7 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white font-black text-sm shadow-lg transition-all cursor-pointer flex items-center gap-2"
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
    </div>
  );
}
