"use client";

import { useEffect, useState, useCallback } from "react";
import { ExternalLink, Copy, Check, Clock, CheckCircle2, Mail, RefreshCw } from "lucide-react";
import { useProfile } from "../../contexts/ProfileContext";

interface SharedStrategyItem {
  token: string;
  profileId: string;
  brandName: string;
  goalTitle: string;
  status: "pending" | "approving" | "approved";
  channel: string;
  recipientEmail: string | null;
  postsCount: number;
  createdAt: string | null;
  approvedAt: string | null;
  approvedByName: string | null;
  scheduledCount: number;
}

export default function SharedStrategiesList() {
  const { activeProfile, effectiveUserId, getAuthHeaders } = useProfile();
  const [items, setItems] = useState<SharedStrategyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const loadShared = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const params = activeProfile?.id ? `?profileId=${encodeURIComponent(activeProfile.id)}` : "";
      const res = await fetch(`/api/strategy/share${params}`, { headers });
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data.strategies) ? data.strategies : []);
      }
    } catch (err) {
      console.error("Error loading shared strategies:", err);
    } finally {
      setLoading(false);
    }
  }, [activeProfile?.id, effectiveUserId, getAuthHeaders]);

  useEffect(() => {
    loadShared();
  }, [loadShared]);

  const handleCopy = async (token: string) => {
    const url = `${window.location.origin}/aprobar-plan/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(token);
      setTimeout(() => setCopiedToken(null), 2000);
    } catch (_) {}
  };

  if (!loading && items.length === 0) return null;

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-5 md:p-6 shadow-sm mb-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm md:text-base font-black text-slate-900 flex items-center gap-2">
            📩 Planes enviados para aprobación
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              {items.length}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Revisa el estado de las planificaciones enviadas al cliente o ábrelas directamente para aprobarlas.
          </p>
        </div>
        <button
          type="button"
          onClick={loadShared}
          disabled={loading}
          className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 transition-colors cursor-pointer"
          title="Actualizar listado"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {loading ? (
        <div className="text-xs text-slate-400 font-medium py-3">Cargando planes enviados...</div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const isApproved = item.status === "approved";
            const createdLabel = item.createdAt
              ? new Date(item.createdAt).toLocaleDateString("es-CL", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })
              : "";

            return (
              <div
                key={item.token}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-white transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 truncate">
                      {item.goalTitle}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                        isApproved
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {isApproved ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" /> Aprobado
                        </>
                      ) : (
                        <>
                          <Clock className="w-3 h-3" /> Pendiente de aprobación
                        </>
                      )}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span>{item.postsCount} publicaciones</span>
                    {createdLabel && <span>Enviado: {createdLabel}</span>}
                    {item.recipientEmail && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3 h-3" /> {item.recipientEmail}
                      </span>
                    )}
                    {isApproved && item.approvedByName && (
                      <span className="text-emerald-700 font-semibold">
                        Aprobado por {item.approvedByName}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(item.token)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                  >
                    {copiedToken === item.token ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" /> Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copiar enlace
                      </>
                    )}
                  </button>
                  <a
                    href={`/aprobar-plan/${item.token}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {isApproved ? "Ver plan" : "Abrir / Aprobar"}
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
