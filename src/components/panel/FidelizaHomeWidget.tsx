"use client";

import { useState } from "react";
import Link from "next/link";
import {
  DEFAULT_FIDELIZACION_CONFIG,
  computeShortMerchantCode,
  type BusinessProfile,
} from "../../contexts/ProfileContext";
import { PANEL_ROUTES } from "../../lib/panel-routes";

interface FidelizaHomeWidgetProps {
  userUid?: string | null;
  activeProfile: BusinessProfile | null;
}

export default function FidelizaHomeWidget({
  userUid,
  activeProfile,
}: FidelizaHomeWidgetProps) {
  const [copiedCode, setCopiedCode] = useState(false);

  const profileId = activeProfile?.id || "default";
  const cfg = {
    ...DEFAULT_FIDELIZACION_CONFIG,
    ...(activeProfile?.fidelizacionConfig || {}),
  };
  const isClubEnabled =
    activeProfile?.fidelizacionEnabled === true || cfg.enabled === true;

  const merchantCode =
    cfg.merchantCode || (userUid ? computeShortMerchantCode(userUid, profileId) : "SP-0000");

  const publicClubUrl = userUid ? `/fideliza/${userUid}___${profileId}` : "/fideliza";

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(merchantCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {}
  };

  return (
    <div className="bg-white rounded-3xl border border-emerald-200/90 p-6 shadow-xs flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-xl">
              🎁
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                SocialPilot Fideliza
              </span>
              <h3 className="text-lg font-black text-slate-900 leading-tight">
                {cfg.programName || "Tu Club de Fidelización"}
              </h3>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
              isClubEnabled
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-slate-100 text-slate-500 border-slate-200"
            }`}
          >
            {isClubEnabled ? "● Activo" : "Pausado"}
          </span>
        </div>

        {/* Resumen operativo del Club */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-500">Meta de Sellos</p>
            <p className="text-xl font-black text-slate-900 mt-0.5">
              {cfg.targetGoal || 5} {cfg.stampIcon || "⭐"}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-500">Premio Activo</p>
            <p className="text-xs font-black text-emerald-800 mt-1 line-clamp-2 leading-snug">
              {cfg.rewardTitle || "Premio exclusivo del catálogo"}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 flex flex-col justify-between">
            <p className="text-[10px] font-bold uppercase text-slate-500">Código Comercio</p>
            <div className="flex items-center justify-between gap-2 mt-0.5">
              <span className="font-mono text-sm font-black text-slate-900">{merchantCode}</span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="text-[10px] font-black text-emerald-700 hover:underline cursor-pointer"
              >
                {copiedCode ? "✓" : "Copiar"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Acciones operativas */}
      <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-slate-100">
        <a
          href={`/fideliza/caja?id=${encodeURIComponent(merchantCode)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition-all"
        >
          Abrir Terminal de Caja POS ↗
        </a>
        <Link
          href={PANEL_ROUTES.fidelizacion}
          className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 font-black text-xs transition-all"
        >
          Administrar Club y Miembros
        </Link>
        <a
          href={publicClubUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs transition-all"
        >
          Tarjeta pública ↗
        </a>
      </div>
    </div>
  );
}
