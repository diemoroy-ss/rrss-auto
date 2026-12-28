"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { auth } from "../../lib/firebase";
import type { BusinessProfile, CatalogoItem } from "../../contexts/ProfileContext";
import { PANEL_ROUTES } from "../../lib/panel-routes";

interface QrHomeWidgetProps {
  userUid?: string | null;
  activeProfile: BusinessProfile | null;
}

export default function QrHomeWidget({ userUid, activeProfile }: QrHomeWidgetProps) {
  const [items, setItems] = useState<CatalogoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const profileId = activeProfile?.id || "default";
  const isMenuEnabled = activeProfile?.menuDigitalEnabled !== false;
  const publicMenuPath = userUid
    ? `/menu/${userUid}___${profileId}`
    : "/menu/AGdJLwdz0QNhBPcRp1FdWWMooAb2___default";

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (!auth.currentUser || !profileId) {
        setLoading(false);
        return;
      }
      try {
        const token = await auth.currentUser.getIdToken();
        const res = await fetch(`/api/catalogo?profileId=${encodeURIComponent(profileId)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok && mounted) {
          const data = await res.json();
          setItems(Array.isArray(data.items) ? data.items : []);
        }
      } catch (e) {
        console.warn("[QrHomeWidget] Error cargando catálogo:", e);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [profileId, userUid]);

  const products = items.filter((i) => i.type !== "promocion");
  const promos = items.filter((i) => i.type === "promocion");
  const soldOutCount = products.filter((i) => i.available === false).length;
  const categoriesCount = new Set(
    products.map((i) => i.category?.trim()).filter(Boolean)
  ).size;

  const handleCopyLink = async () => {
    try {
      const isLocal =
        typeof window !== "undefined" &&
        (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
      const fullUrl = isLocal
        ? `${window.location.origin}${publicMenuPath}`
        : `https://menu.tenvika.cl/${publicMenuPath.replace(/^\/menu\//, "")}`;
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {}
  };

  return (
    <div className="bg-white rounded-3xl border border-amber-200/90 p-6 shadow-xs flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-xl">
              🍽️
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-700">
                TENVIKA Carta QR
              </span>
              <h3 className="text-lg font-black text-slate-900 leading-tight">
                Estado de tu Carta Digital
              </h3>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
              isMenuEnabled
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-slate-100 text-slate-500 border-slate-200"
            }`}
          >
            {isMenuEnabled ? "● En Línea" : "Pausada"}
          </span>
        </div>

        {/* KPIs reales del catálogo */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-500">Platos / Ítems</p>
            <p className="text-2xl font-black text-slate-900 mt-0.5">
              {loading ? "…" : products.length}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-500">Categorías</p>
            <p className="text-2xl font-black text-slate-900 mt-0.5">
              {loading ? "…" : categoriesCount}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-500">Promociones</p>
            <p className="text-2xl font-black text-amber-700 mt-0.5">
              {loading ? "…" : promos.length}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-500">Agotados</p>
            <p className={`text-2xl font-black mt-0.5 ${soldOutCount > 0 ? "text-rose-600" : "text-emerald-600"}`}>
              {loading ? "…" : soldOutCount}
            </p>
          </div>
        </div>
      </div>

      {/* Acciones operativas */}
      <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-slate-100">
        <Link
          href={PANEL_ROUTES.catalogo}
          className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-black text-xs transition-all"
        >
          + Editar platos y precios
        </Link>
        <Link
          href={PANEL_ROUTES.menuQr}
          className="px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-black text-xs transition-all"
        >
          Descargar QR y Tema
        </Link>
        <button
          type="button"
          onClick={handleCopyLink}
          className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-all cursor-pointer"
        >
          {copied ? "✓ Enlace copiado" : "Copiar link"}
        </button>
        <a
          href={publicMenuPath}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs transition-all"
        >
          Ver carta en vivo ↗
        </a>
      </div>
    </div>
  );
}
