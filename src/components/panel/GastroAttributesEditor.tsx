"use client";

import { useState } from "react";
import {
  GastroAttribute,
  addOrUpdateGastroAttribute,
  removeGastroAttribute,
  getBusinessGastroPresets,
} from "../../lib/catalog-gastro";

interface GastroAttributesEditorProps {
  available: boolean;
  onAvailableChange: (next: boolean) => void;
  attributes: GastroAttribute[];
  onAttributesChange: (next: GastroAttribute[]) => void;
  businessPresets?: GastroAttribute[] | null;
  onUpdateBusinessPresets?: (nextPresets: GastroAttribute[]) => Promise<void> | void;
}

const QUICK_ICONS = ["⭐", "🥗", "🌱", "🌾", "🌶️", "🍽️", "⏱️", "🔥", "❄️", "🥛", "🥩", "✨"];

/**
 * Editor modular de campos gastronómicos 100% editables por el usuario:
 * - Switch Disponible / Agotado en tiempo real
 * - Etiquetas rápidas del negocio (se pueden activar, crear nuevas o eliminar)
 * - Atributos personalizados por plato (etiqueta + detalle opcional + ícono)
 */
export default function GastroAttributesEditor({
  available,
  onAvailableChange,
  attributes,
  onAttributesChange,
  businessPresets,
  onUpdateBusinessPresets,
}: GastroAttributesEditorProps) {
  const presets = getBusinessGastroPresets(businessPresets);

  const [newIcon, setNewIcon] = useState("⭐");
  const [newLabel, setNewLabel] = useState("");
  const [newValue, setNewValue] = useState("");
  const [saveAsPreset, setSaveAsPreset] = useState(true);
  const [editingAttrId, setEditingAttrId] = useState<string | null>(null);

  const isAttributeActive = (preset: GastroAttribute) =>
    attributes.some(
      (a) => a.id === preset.id || a.label.toLowerCase() === preset.label.toLowerCase()
    );

  const handleTogglePreset = (preset: GastroAttribute) => {
    if (isAttributeActive(preset)) {
      onAttributesChange(removeGastroAttribute(attributes, preset.id));
    } else {
      onAttributesChange(addOrUpdateGastroAttribute(attributes, preset));
    }
  };

  const handleRemoveBusinessPreset = async (presetId: string) => {
    if (!onUpdateBusinessPresets) return;
    const nextPresets = removeGastroAttribute(presets, presetId);
    await onUpdateBusinessPresets(nextPresets);
  };

  const handleAddOrUpdateAttribute = async () => {
    const cleanLabel = newLabel.trim();
    if (!cleanLabel) return;

    const nextAttrs = addOrUpdateGastroAttribute(attributes, {
      id: editingAttrId || undefined,
      label: cleanLabel,
      value: newValue.trim() || undefined,
      icon: newIcon.trim() || undefined,
    });
    onAttributesChange(nextAttrs);

    if (saveAsPreset && onUpdateBusinessPresets && !editingAttrId) {
      const nextPresets = addOrUpdateGastroAttribute(presets, {
        label: cleanLabel,
        value: newValue.trim() || undefined,
        icon: newIcon.trim() || undefined,
      });
      await onUpdateBusinessPresets(nextPresets);
    }

    setNewLabel("");
    setNewValue("");
    setEditingAttrId(null);
  };

  const handleStartEdit = (attr: GastroAttribute) => {
    setEditingAttrId(attr.id);
    setNewIcon(attr.icon || "⭐");
    setNewLabel(attr.label);
    setNewValue(attr.value || "");
  };

  return (
    <div className="mb-5 p-4 rounded-2xl border-2 border-amber-200/80 bg-amber-50/40 space-y-4">
      {/* 1. Disponibilidad en Carta QR */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-amber-200/60">
        <div>
          <p className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
            <span>🍽️</span> Disponibilidad en Carta QR
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {available
              ? "Visible y disponible para pedir en tu carta digital."
              : "Se mostrará marcado como Agotado sin borrarlo del catálogo."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onAvailableChange(!available)}
          className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer border ${
            available
              ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
              : "bg-rose-100 text-rose-700 border-rose-300"
          }`}
        >
          {available ? "✓ Disponible" : "✕ Agotado"}
        </button>
      </div>

      {/* 2. Etiquetas / Campos Gastronómicos Rápidos (Editables del local) */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <label className="text-xs font-black text-slate-800 uppercase tracking-wider">
            Etiquetas rápidas de tu local
          </label>
          <span className="text-[10px] font-semibold text-slate-500">
            Clic para activar · × para quitar del listado
          </span>
        </div>

        {presets.length === 0 ? (
          <p className="text-[11px] text-slate-500 italic">
            Sin etiquetas rápidas guardadas. Agrega abajo las que uses en tu local.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => {
              const active = isAttributeActive(preset);
              return (
                <div
                  key={preset.id}
                  className={`inline-flex items-center rounded-full border text-[11px] font-bold transition-all ${
                    active
                      ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                      : "bg-white text-slate-700 border-slate-200 hover:border-amber-400"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleTogglePreset(preset)}
                    className="px-2.5 py-1 flex items-center gap-1 cursor-pointer"
                  >
                    {preset.icon && <span>{preset.icon}</span>}
                    <span>{preset.label}</span>
                    {preset.value && (
                      <span className="opacity-80 font-normal">({preset.value})</span>
                    )}
                  </button>
                  {onUpdateBusinessPresets && (
                    <button
                      type="button"
                      title={`Eliminar "${preset.label}" de las etiquetas del local`}
                      onClick={() => handleRemoveBusinessPreset(preset.id)}
                      className={`pr-2 pl-0.5 py-1 text-[10px] font-black cursor-pointer ${
                        active
                          ? "text-amber-100 hover:text-white"
                          : "text-slate-400 hover:text-rose-600"
                      }`}
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Atributos activos en este producto (con opción editar / eliminar) */}
      {attributes.length > 0 && (
        <div className="pt-2 border-t border-amber-200/60">
          <p className="text-[11px] font-black text-slate-700 uppercase tracking-wider mb-2">
            Campos activos en este ítem ({attributes.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {attributes.map((attr) => (
              <span
                key={attr.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-amber-300 text-xs font-bold text-slate-800 shadow-2xs"
              >
                {attr.icon && <span>{attr.icon}</span>}
                <span>{attr.label}</span>
                {attr.value && (
                  <span className="text-amber-700 font-semibold">: {attr.value}</span>
                )}
                <button
                  type="button"
                  onClick={() => handleStartEdit(attr)}
                  title="Editar atributo"
                  className="text-slate-400 hover:text-indigo-600 text-[11px] ml-0.5 cursor-pointer"
                >
                  ✏️
                </button>
                <button
                  type="button"
                  onClick={() => onAttributesChange(removeGastroAttribute(attributes, attr.id))}
                  title="Quitar de este plato"
                  className="text-slate-400 hover:text-rose-600 font-black text-xs cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 4. Formulario para agregar o editar un campo gastronómico personalizado */}
      <div className="pt-3 border-t border-amber-200/60 space-y-2.5">
        <p className="text-[11px] font-black text-slate-700 uppercase tracking-wider">
          {editingAttrId ? "✏️ Editando campo gastronómico" : "+ Agregar campo o etiqueta personalizada"}
        </p>

        <div className="grid grid-cols-12 gap-2">
          <select
            value={newIcon}
            onChange={(e) => setNewIcon(e.target.value)}
            aria-label="Ícono del campo"
            className="col-span-3 sm:col-span-2 border border-slate-200 rounded-xl px-2 py-2 text-sm bg-white outline-none focus:border-amber-500"
          >
            {QUICK_ICONS.map((ic) => (
              <option key={ic} value={ic}>
                {ic}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Campo (ej: Porción, Alérgenos, Sin Azúcar)"
            className="col-span-9 sm:col-span-5 border border-slate-200 focus:border-amber-500 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 bg-white outline-none"
          />
          <input
            type="text"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            placeholder="Detalle opcional (ej: 350g, 15 min)"
            className="col-span-12 sm:col-span-5 border border-slate-200 focus:border-amber-500 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 bg-white outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {!editingAttrId && onUpdateBusinessPresets ? (
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={saveAsPreset}
                onChange={(e) => setSaveAsPreset(e.target.checked)}
                className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
              />
              Guardar también en las etiquetas rápidas de mi local
            </label>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            {editingAttrId && (
              <button
                type="button"
                onClick={() => {
                  setEditingAttrId(null);
                  setNewLabel("");
                  setNewValue("");
                }}
                className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-slate-500 hover:bg-slate-200/70 cursor-pointer"
              >
                Cancelar
              </button>
            )}
            <button
              type="button"
              onClick={handleAddOrUpdateAttribute}
              disabled={!newLabel.trim()}
              className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-xs font-black transition-all cursor-pointer"
            >
              {editingAttrId ? "Actualizar campo" : "+ Agregar campo"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
