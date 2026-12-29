"use client";

import { useEffect, useState, useCallback } from "react";
import { Users, Mail, Trash2, UserPlus, CheckCircle2, AlertCircle } from "lucide-react";
import { useProfile } from "../../contexts/ProfileContext";
import type { BusinessCollaborator } from "../../lib/saas-modules";

export default function CollaboratorsManager() {
  const { getAuthHeaders, isDelegatedSession, delegatedAccount } = useProfile();
  const [collaborators, setCollaborators] = useState<BusinessCollaborator[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Un colaborador invitado no puede administrar otros colaboradores
  const isCollaboratorSession =
    isDelegatedSession && delegatedAccount?.accessMode === "collaborator";

  const loadCollaborators = useCallback(async () => {
    if (isCollaboratorSession) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/account/collaborators", { headers });
      if (res.ok) {
        const data = await res.json();
        setCollaborators(Array.isArray(data.collaborators) ? data.collaborators : []);
      }
    } catch (err) {
      console.error("Error loading collaborators:", err);
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders, isCollaboratorSession]);

  useEffect(() => {
    loadCollaborators();
  }, [loadCollaborators]);

  if (isCollaboratorSession) {
    return null;
  }

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/account/collaborators", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...headers,
        },
        body: JSON.stringify({ email: email.trim(), name: name.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "No se pudo invitar al colaborador");
      }
      setCollaborators(Array.isArray(data.collaborators) ? data.collaborators : []);
      setEmail("");
      setName("");
      setFeedback({
        type: "success",
        text: data.emailSent
          ? "Colaborador agregado y correo de invitación enviado."
          : "Colaborador agregado. Ya puede iniciar sesión con su correo para acceder a esta cuenta.",
      });
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Error al invitar colaborador" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (targetEmail: string) => {
    setFeedback(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(
        `/api/account/collaborators?email=${encodeURIComponent(targetEmail)}`,
        {
          method: "DELETE",
          headers,
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "No se pudo eliminar el colaborador");
      }
      setCollaborators(Array.isArray(data.collaborators) ? data.collaborators : []);
      setFeedback({ type: "success", text: `Acceso revocado para ${targetEmail}.` });
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Error al revocar acceso" });
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">Equipo y Colaboradores</h3>
              <p className="text-xs text-slate-500 font-medium">
                Invita a personas de tu equipo para gestionar tus redes y planificación sin compartir tu contraseña. No necesitan tener un plan propio.
              </p>
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2.5 p-3.5 rounded-2xl text-xs font-bold border ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-rose-50 text-rose-700 border-rose-200"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <form onSubmit={handleInvite} className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="correo@ejemplo.com"
            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500 outline-none text-sm font-medium"
          />
        </div>
        <div className="md:col-span-4">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre (opcional)"
            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500 outline-none text-sm font-medium"
          />
        </div>
        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={submitting || !email.trim()}
            className="w-full h-full px-4 py-3 rounded-xl bg-slate-900 hover:bg-indigo-600 disabled:bg-slate-300 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            {submitting ? "Enviando..." : "Invitar"}
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        {loading ? (
          <p className="text-xs text-slate-400 font-medium">Cargando colaboradores...</p>
        ) : collaborators.length === 0 ? (
          <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500 font-medium">
            Aún no has agregado colaboradores a esta cuenta.
          </div>
        ) : (
          collaborators.map((c) => (
            <div
              key={c.email}
              className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-500 shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-800 truncate">
                    {c.name || c.email}
                  </div>
                  <div className="text-xs text-slate-500 truncate">{c.email}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(c.email)}
                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                title="Revocar acceso"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
