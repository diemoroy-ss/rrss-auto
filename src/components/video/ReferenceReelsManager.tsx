"use client";

import { useEffect, useState } from "react";

interface ReferenceReelItem {
  name: string;
  url: string;
  sizeMb: number;
}

interface ReferenceReelsManagerProps {
  rubro?: string;
}

export default function ReferenceReelsManager({ rubro = "general" }: ReferenceReelsManagerProps) {
  const effectiveRubro = rubro?.trim() || "general";
  const [reels, setReels] = useState<ReferenceReelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState("");

  const fetchReels = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/poc/video/reference-reels?rubro=${encodeURIComponent(effectiveRubro)}`);
      const data = await res.json();
      if (data?.success && Array.isArray(data.reels)) {
        setReels(data.reels);
      }
    } catch {
      // Silencioso
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReels();
  }, [effectiveRubro]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>, replaceFileName?: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMsg("");
    try {
      if (replaceFileName) {
        await fetch(
          `/api/poc/video/reference-reels?rubro=${encodeURIComponent(effectiveRubro)}&file=${encodeURIComponent(replaceFileName)}`,
          { method: "DELETE" }
        );
      }
      const fd = new FormData();
      fd.append("file", file);
      fd.append("rubro", effectiveRubro);
      const res = await fetch("/api/poc/video/reference-reels", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "No se pudo subir el Reel.");
      }
      setMsg(replaceFileName ? "✅ Reel reemplazado correctamente." : "✅ Reel de referencia subido.");
      await fetchReels();
    } catch (err: any) {
      setMsg(`⚠️ ${err?.message || "Error al subir el video."}`);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleDelete = async (fileName: string) => {
    setMsg("");
    try {
      await fetch(
        `/api/poc/video/reference-reels?rubro=${encodeURIComponent(effectiveRubro)}&file=${encodeURIComponent(fileName)}`,
        { method: "DELETE" }
      );
      await fetchReels();
    } catch {
      // Silencioso
    }
  };

  return (
    <div className="bg-white border border-indigo-200/80 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm sm:text-base font-black text-slate-900">
              🎞️ Mis Reels de Referencia ({effectiveRubro})
            </h3>
            <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              {reels.length}/3 videos
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Sube hasta 3 clips verticales (9:16) de referencia. Se sincronizan automáticamente con <strong>Generador de Reels</strong> y se usan como base visual para tus videos dinámicos.
          </p>
        </div>

        <label
          className={`px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer shrink-0 transition-all shadow-xs text-center ${
            uploading || reels.length >= 3 ? "opacity-50 pointer-events-none" : ""
          }`}
        >
          <span>
            {uploading ? "Subiendo..." : reels.length >= 3 ? "Máximo 3/3" : "📤 Subir Reel (.mp4)"}
          </span>
          <input
            type="file"
            accept="video/mp4,video/quicktime,video/webm"
            className="hidden"
            disabled={uploading || reels.length >= 3}
            onChange={(e) => handleUpload(e)}
          />
        </label>
      </div>

      {msg && <p className="text-xs font-bold text-indigo-700">{msg}</p>}

      {loading ? (
        <p className="text-xs text-slate-400 font-medium">Cargando Reels de referencia...</p>
      ) : reels.length === 0 ? (
        <div className="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500">
          Aún no has subido Reels de referencia para <strong>{effectiveRubro}</strong>. Sube hasta 3 clips en formato 9:16.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {reels.map((r, idx) => (
            <div
              key={r.name}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden flex flex-col"
            >
              <div className="aspect-[9/16] max-h-[240px] bg-slate-950 relative">
                <video
                  src={r.url}
                  controls
                  muted
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-contain"
                />
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-black">
                  Ref #{idx + 1}
                </span>
              </div>
              <div className="p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold text-slate-800 truncate" title={r.name}>
                    {r.name}
                  </p>
                  <span className="text-[10px] text-slate-400 shrink-0">{r.sizeMb} MB</span>
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex-1 text-center py-1.5 px-2 rounded-lg bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-black cursor-pointer transition-colors">
                    🔄 Reemplazar
                    <input
                      type="file"
                      accept="video/mp4,video/quicktime,video/webm"
                      className="hidden"
                      disabled={uploading}
                      onChange={(e) => handleUpload(e, r.name)}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleDelete(r.name)}
                    className="py-1.5 px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-[11px] font-black cursor-pointer transition-colors"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
