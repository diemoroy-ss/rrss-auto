"use client";

import { useState, useRef } from "react";

export interface DraftBulkItem {
  _id: string;
  selected: boolean;
  name: string;
  description: string;
  type: "producto" | "servicio" | "promocion";
  category: string;
  price: string;
  offerPrice: string;
}

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  profileId: string;
  businessName: string;
  getToken: () => Promise<string>;
  onImported: (count: number) => Promise<void> | void;
}

type ImportTab = "csv" | "text_file" | "url";

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsvContent(raw: string): DraftBulkItem[] {
  const clean = raw.replace(/^\uFEFF/, "").trim();
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const firstLine = lines[0];
  const delimiter =
    (firstLine.match(/;/g)?.length || 0) > (firstLine.match(/,/g)?.length || 0)
      ? ";"
      : ",";

  const headers = parseCsvLine(firstLine, delimiter).map((h) =>
    h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  );

  const hasHeader = headers.some((h) =>
    ["nombre", "name", "producto", "servicio", "descripcion", "precio", "categoria"].some((k) =>
      h.includes(k)
    )
  );

  const startRow = hasHeader ? 1 : 0;

  const findIdx = (keys: string[], fallback: number) => {
    if (!hasHeader) return fallback;
    const idx = headers.findIndex((h) => keys.some((k) => h.includes(k)));
    return idx >= 0 ? idx : fallback;
  };

  const nameIdx = findIdx(["nombre", "name", "producto", "servicio", "titulo"], 0);
  const typeIdx = findIdx(["tipo", "type"], 1);
  const catIdx = findIdx(["categoria", "category", "rubro"], 2);
  const priceIdx = findIdx(["precio", "price", "valor"], 3);
  const offerIdx = findIdx(["oferta", "offer", "descuento"], 4);
  const descIdx = findIdx(["descripcion", "description", "detalle"], 5);

  const items: DraftBulkItem[] = [];
  for (let i = startRow; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i], delimiter);
    const name = (cols[nameIdx] || "").trim();
    if (!name) continue;

    const rawType = (cols[typeIdx] || "").toLowerCase().trim();
    const type: "producto" | "servicio" | "promocion" =
      rawType.includes("serv")
        ? "servicio"
        : rawType.includes("promo")
        ? "promocion"
        : "producto";

    items.push({
      _id: `csv-${i}-${Date.now()}`,
      selected: true,
      name,
      type,
      category: (cols[catIdx] || "").trim() || (type === "promocion" ? "Promociones" : "General"),
      price: (cols[priceIdx] || "").trim(),
      offerPrice: (cols[offerIdx] || "").trim(),
      description:
        (cols[descIdx] || "").trim() || `${name} disponible en nuestro catálogo.`,
    });
  }

  return items;
}

export default function BulkImportModal({
  isOpen,
  onClose,
  profileId,
  businessName,
  getToken,
  onImported,
}: BulkImportModalProps) {
  const [activeTab, setActiveTab] = useState<ImportTab>("csv");
  const [pastedText, setPastedText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [draftItems, setDraftItems] = useState<DraftBulkItem[]>([]);

  const csvInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const selectedCount = draftItems.filter((i) => i.selected && i.name.trim()).length;

  const resetAndClose = () => {
    setError("");
    setDraftItems([]);
    setPastedText("");
    setSelectedFile(null);
    setUrlInput("");
    onClose();
  };

  const handleDownloadTemplate = () => {
    const csvContent =
      "\uFEFFNombre;Tipo;Categoría;Precio;Precio Oferta;Descripción\n" +
      "Ecosistema Completo Tenvika;servicio;Planes;$79.990;;Los 3 módulos conectados: Marketing, Carta QR y Fideliza desde un solo panel.\n" +
      "Módulo Marketing con Agentes;servicio;Planes;$49.990;;Publicaciones, Reels, Estrategia Mensual y campañas en Meta & Google Ads.\n" +
      "Carta Menú Digital & Código QR;servicio;Módulos;$19.990;;Catálogo digital con fotos, precios y pedidos directo a WhatsApp.\n" +
      "Onboarding Gratis Pack Completo;promocion;Promociones;$0;;Configuración inicial y carga de catálogo sin costo al contratar el pack completo.\n";

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "plantilla-catalogo-tenvika.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvFile = async (file: File) => {
    setError("");
    try {
      const text = await file.text();
      const parsed = parseCsvContent(text);
      if (parsed.length === 0) {
        setError("No se encontraron filas válidas en el archivo CSV. Revisa el formato o usa la plantilla.");
        return;
      }
      setDraftItems(parsed);
    } catch {
      setError("No se pudo leer el archivo CSV.");
    }
  };

  const handleAnalyzeTextOrFile = async () => {
    setError("");
    if (!selectedFile && pastedText.trim().length < 5) {
      setError("Pega una lista de productos/servicios o sube una foto/PDF.");
      return;
    }

    setLoading(true);
    try {
      const token = await getToken();
      let res: Response;

      if (selectedFile) {
        const fd = new FormData();
        fd.append("file", selectedFile);
        fd.append("businessName", businessName);
        res = await fetch("/api/catalogo/bulk-parse", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: fd,
        });
      } else {
        res = await fetch("/api/catalogo/bulk-parse", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            mode: "text",
            text: pastedText,
            businessName,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error analizando el contenido.");

      const items: DraftBulkItem[] = (data.items || []).map((item: any, idx: number) => ({
        _id: `parsed-${idx}-${Date.now()}`,
        selected: true,
        name: item.name || "",
        description: item.description || "",
        type: item.type || "producto",
        category: item.category || "General",
        price: item.price || "",
        offerPrice: item.offerPrice || "",
      }));

      if (items.length === 0) {
        setError("Nuestros agentes no detectaron productos ni servicios en ese contenido. Prueba con otro texto o imagen más nítida.");
        return;
      }

      setDraftItems(items);
    } catch (e: any) {
      setError(e.message || "Error procesando el contenido.");
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzeUrl = async () => {
    setError("");
    if (!urlInput.trim()) {
      setError("Ingresa la URL del sitio web que quieres analizar.");
      return;
    }

    setLoading(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/catalogo/bulk-parse", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: "url",
          url: urlInput.trim(),
          businessName,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo analizar la URL.");

      const items: DraftBulkItem[] = (data.items || []).map((item: any, idx: number) => ({
        _id: `url-${idx}-${Date.now()}`,
        selected: true,
        name: item.name || "",
        description: item.description || "",
        type: item.type || "servicio",
        category: item.category || "General",
        price: item.price || "",
        offerPrice: item.offerPrice || "",
      }));

      if (items.length === 0) {
        setError("No se encontraron productos o servicios claros en esa página. Prueba con una subpágina (ej: /servicios o /planes) o pega el texto directo.");
        return;
      }

      setDraftItems(items);
    } catch (e: any) {
      setError(e.message || "Error leyendo la URL.");
    } finally {
      setLoading(false);
    }
  };

  const updateDraftItem = (id: string, patch: Partial<DraftBulkItem>) => {
    setDraftItems((prev) =>
      prev.map((item) => (item._id === id ? { ...item, ...patch } : item))
    );
  };

  const removeDraftItem = (id: string) => {
    setDraftItems((prev) => prev.filter((item) => item._id !== id));
  };

  const addEmptyRow = () => {
    setDraftItems((prev) => [
      ...prev,
      {
        _id: `manual-${Date.now()}`,
        selected: true,
        name: "",
        description: "",
        type: "producto",
        category: "General",
        price: "",
        offerPrice: "",
      },
    ]);
  };

  const handleConfirmImport = async () => {
    const toImport = draftItems.filter((i) => i.selected && i.name.trim());
    if (toImport.length === 0) {
      setError("Selecciona al menos un ítem con nombre para importar.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const token = await getToken();
      const res = await fetch("/api/catalogo/bulk-import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          profileId,
          items: toImport.map(({ name, description, type, category, price, offerPrice }) => ({
            name,
            description,
            type,
            category,
            price,
            offerPrice,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error guardando los ítems.");

      await onImported(data.importedCount || toImport.length);
      resetAndClose();
    } catch (e: any) {
      setError(e.message || "Error al importar el catálogo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between gap-4 bg-gradient-to-r from-indigo-50/70 via-white to-orange-50/50">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-black uppercase tracking-wider mb-1">
              <span>📥</span> Carga Masiva Inteligente
            </div>
            <h2 className="text-xl font-black text-slate-900">
              Importar Productos, Servicios y Promociones
            </h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Carga tu catálogo en segundos desde Excel/CSV, una foto o texto de tu carta, o directo desde tu sitio web.
            </p>
          </div>
          <button
            onClick={resetAndClose}
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-black flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              ⚠️ {error}
            </div>
          )}

          {draftItems.length === 0 ? (
            <>
              {/* Selector de método */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("csv");
                    setError("");
                  }}
                  className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    activeTab === "csv"
                      ? "border-indigo-600 bg-indigo-50/60 shadow-sm"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                  }`}
                >
                  <div className="text-lg mb-1">📊</div>
                  <div className="text-sm font-black text-slate-900">Excel / CSV</div>
                  <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Sube tu planilla o descarga nuestra plantilla lista.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("text_file");
                    setError("");
                  }}
                  className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    activeTab === "text_file"
                      ? "border-indigo-600 bg-indigo-50/60 shadow-sm"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                  }`}
                >
                  <div className="text-lg mb-1">📄</div>
                  <div className="text-sm font-black text-slate-900">Texto, Foto o PDF</div>
                  <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Pega una lista o sube una foto/PDF de tu carta.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("url");
                    setError("");
                  }}
                  className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    activeTab === "url"
                      ? "border-indigo-600 bg-indigo-50/60 shadow-sm"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                  }`}
                >
                  <div className="text-lg mb-1">🌐</div>
                  <div className="text-sm font-black text-slate-900">Desde una URL</div>
                  <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Nuestros agentes leen tu web y extraen tu oferta.
                  </div>
                </button>
              </div>

              {/* Tab 1: CSV */}
              {activeTab === "csv" && (
                <div className="space-y-4 bg-slate-50/80 p-5 rounded-2xl border border-slate-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">1. Descarga la plantilla (opcional)</h3>
                      <p className="text-xs text-slate-500 font-medium">
                        Compatible con Excel y Google Sheets. Acepta separador por coma o punto y coma.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadTemplate}
                      className="px-4 py-2.5 bg-white hover:bg-slate-100 text-indigo-700 border border-indigo-200 font-black rounded-xl text-xs transition-all cursor-pointer shrink-0"
                    >
                      ⬇️ Descargar plantilla CSV
                    </button>
                  </div>

                  <div
                    onClick={() => csvInputRef.current?.click()}
                    className="border-2 border-dashed border-indigo-200 hover:border-indigo-400 bg-white rounded-2xl p-8 text-center cursor-pointer transition-all"
                  >
                    <input
                      ref={csvInputRef}
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleCsvFile(f);
                        e.target.value = "";
                      }}
                    />
                    <div className="text-3xl mb-2">📂</div>
                    <p className="text-sm font-black text-slate-800">
                      Haz clic para seleccionar tu archivo CSV
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Columnas sugeridas: Nombre, Tipo, Categoría, Precio, Precio Oferta, Descripción
                    </p>
                  </div>
                </div>
              )}

              {/* Tab 2: Texto, Foto o PDF */}
              {activeTab === "text_file" && (
                <div className="space-y-4 bg-slate-50/80 p-5 rounded-2xl border border-slate-200">
                  <div>
                    <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                      Opción A: Sube una foto o PDF de tu carta / catálogo
                    </label>
                    <div className="flex items-center gap-3 flex-wrap">
                      <button
                        type="button"
                        onClick={() => docInputRef.current?.click()}
                        className="px-4 py-2.5 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 font-black rounded-xl text-xs transition-all cursor-pointer"
                      >
                        📎 {selectedFile ? "Cambiar archivo" : "Subir JPG, PNG, WebP o PDF"}
                      </button>
                      <input
                        ref={docInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          setSelectedFile(f);
                        }}
                      />
                      {selectedFile && (
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-indigo-100 text-indigo-800 rounded-xl text-xs font-bold">
                          <span>{selectedFile.name}</span>
                          <button
                            type="button"
                            onClick={() => setSelectedFile(null)}
                            className="text-indigo-600 hover:text-rose-600 font-black cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-slate-200" />
                    <span className="flex-shrink mx-3 text-[11px] font-black text-slate-400 uppercase">
                      o pega tu lista aquí
                    </span>
                    <div className="flex-grow border-t border-slate-200" />
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                      Opción B: Pega tu lista de precios, servicios o menú
                    </label>
                    <textarea
                      rows={6}
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                      disabled={Boolean(selectedFile)}
                      placeholder={
                        "Ejemplo:\n- Plan Marketing Automatizado $49.990/mes: posts, reels y anuncios.\n- Carta QR Digital $19.990/mes: menú interactivo con pedidos a WhatsApp.\n- Promo Lanzamiento: Onboarding gratis contratando el pack completo."
                      }
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleAnalyzeTextOrFile}
                      disabled={loading}
                      className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black rounded-2xl text-xs sm:text-sm transition-all shadow-lg shadow-indigo-500/25 flex items-center gap-2 cursor-pointer"
                    >
                      {loading ? (
                        <>
                          <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          Analizando con nuestros agentes...
                        </>
                      ) : (
                        <>✨ Extraer productos y servicios</>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Tab 3: URL */}
              {activeTab === "url" && (
                <div className="space-y-4 bg-slate-50/80 p-5 rounded-2xl border border-slate-200">
                  <div>
                    <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                      URL pública de tu sitio web, carta online o página de servicios
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="url"
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        placeholder="https://tenvika.cl"
                        className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={handleAnalyzeUrl}
                        disabled={loading}
                        className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black rounded-2xl text-xs sm:text-sm transition-all shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 cursor-pointer shrink-0"
                      >
                        {loading ? (
                          <>
                            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            Leyendo sitio...
                          </>
                        ) : (
                          <>🌐 Leer URL</>
                        )}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium mt-2">
                      Tip: Funciona mejor con la página directa de tus servicios, planes o menú (ej. <span className="font-bold">tusitio.cl/servicios</span>). Luego podrás editar todo antes de guardar.
                    </p>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Paso 2: Vista previa editable */
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-indigo-50/70 border border-indigo-100 rounded-2xl p-4">
                <div>
                  <h3 className="text-sm font-black text-slate-900">
                    Vista previa editable ({selectedCount} de {draftItems.length} seleccionados)
                  </h3>
                  <p className="text-xs text-slate-600 font-medium">
                    Revisa, ajusta precios o categorías y desmarca lo que no quieras subir.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={addEmptyRow}
                    className="px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold rounded-xl text-xs cursor-pointer"
                  >
                    + Fila
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftItems([]);
                      setError("");
                    }}
                    className="px-3 py-2 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 font-bold rounded-xl text-xs cursor-pointer"
                  >
                    ← Volver a cargar
                  </button>
                </div>
              </div>

              <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-1">
                {draftItems.map((item) => (
                  <div
                    key={item._id}
                    className={`p-4 rounded-2xl border transition-all ${
                      item.selected
                        ? "bg-white border-slate-200 shadow-xs"
                        : "bg-slate-50 border-slate-100 opacity-60"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={(e) =>
                          updateDraftItem(item._id, { selected: e.target.checked })
                        }
                        className="mt-2.5 w-4 h-4 accent-indigo-600 cursor-pointer shrink-0"
                      />
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div className="sm:col-span-5">
                          <label className="block text-[10px] font-black text-slate-400 uppercase mb-0.5">
                            Nombre
                          </label>
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) =>
                              updateDraftItem(item._id, { name: e.target.value })
                            }
                            className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-900"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-black text-slate-400 uppercase mb-0.5">
                            Tipo
                          </label>
                          <select
                            value={item.type}
                            onChange={(e) =>
                              updateDraftItem(item._id, {
                                type: e.target.value as DraftBulkItem["type"],
                              })
                            }
                            className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-800 bg-white"
                          >
                            <option value="producto">Producto</option>
                            <option value="servicio">Servicio</option>
                            <option value="promocion">Promoción</option>
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[10px] font-black text-slate-400 uppercase mb-0.5">
                            Categoría
                          </label>
                          <input
                            type="text"
                            value={item.category}
                            onChange={(e) =>
                              updateDraftItem(item._id, { category: e.target.value })
                            }
                            className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-800"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-black text-slate-400 uppercase mb-0.5">
                            Precio
                          </label>
                          <input
                            type="text"
                            value={item.price}
                            onChange={(e) =>
                              updateDraftItem(item._id, { price: e.target.value })
                            }
                            placeholder="$0"
                            className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-800"
                          />
                        </div>
                        <div className="sm:col-span-12">
                          <label className="block text-[10px] font-black text-slate-400 uppercase mb-0.5">
                            Descripción
                          </label>
                          <input
                            type="text"
                            value={item.description}
                            onChange={(e) =>
                              updateDraftItem(item._id, { description: e.target.value })
                            }
                            className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-700"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeDraftItem(item._id)}
                        className="mt-2 text-slate-400 hover:text-rose-600 font-black text-xs px-1.5 py-1 cursor-pointer"
                        title="Quitar fila"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={resetAndClose}
            className="px-4 py-2.5 text-slate-600 hover:text-slate-900 font-bold text-xs sm:text-sm cursor-pointer"
          >
            Cancelar
          </button>

          {draftItems.length > 0 && (
            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={saving || selectedCount === 0}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black rounded-2xl text-xs sm:text-sm transition-all shadow-lg shadow-indigo-500/30 flex items-center gap-2 cursor-pointer"
            >
              {saving ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Importando...
                </>
              ) : (
                <>✅ Importar {selectedCount} {selectedCount === 1 ? "ítem" : "ítems"} al catálogo</>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
