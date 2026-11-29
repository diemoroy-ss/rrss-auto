export interface GastroAttribute {
  id: string;
  label: string;
  value?: string;
  icon?: string;
}

/**
 * Sugerencias iniciales para locales gastronómicos.
 * El usuario puede agregarlas, editarlas, quitarlas o crear las suyas propias.
 */
export const DEFAULT_GASTRO_SUGGESTIONS: readonly GastroAttribute[] = [
  { id: 'destacado', label: 'Destacado', icon: '⭐' },
  { id: 'vegetariano', label: 'Vegetariano', icon: '🥗' },
  { id: 'vegano', label: 'Vegano', icon: '🌱' },
  { id: 'sin_gluten', label: 'Sin Gluten', icon: '🌾' },
  { id: 'picante', label: 'Picante', icon: '🌶️' },
  { id: 'para_compartir', label: 'Para compartir', icon: '🍽️' },
  { id: 'nuevo', label: 'Nuevo', icon: '✨' },
];

export function buildGastroAttributeId(label: string): string {
  const clean = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return clean || `attr_${Date.now()}`;
}

/**
 * Sanitiza y deduplica la lista de atributos gastronómicos editables.
 */
export function sanitizeGastroAttributes(raw: unknown, maxItems: number = 12): GastroAttribute[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: GastroAttribute[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const rawLabel = String((entry as Record<string, unknown>).label || '').trim().slice(0, 40);
    if (!rawLabel) continue;

    const normalizedKey = rawLabel.toLowerCase();
    if (seen.has(normalizedKey)) continue;
    seen.add(normalizedKey);

    const rawId = String((entry as Record<string, unknown>).id || '').trim().slice(0, 40);
    const id = rawId || buildGastroAttributeId(rawLabel);
    const rawValue = String((entry as Record<string, unknown>).value || '').trim().slice(0, 60);
    const rawIcon = String((entry as Record<string, unknown>).icon || '').trim().slice(0, 8);

    result.push({
      id,
      label: rawLabel,
      ...(rawValue ? { value: rawValue } : {}),
      ...(rawIcon ? { icon: rawIcon } : {}),
    });

    if (result.length >= maxItems) break;
  }

  return result;
}

/**
 * Agrega un nuevo atributo o actualiza uno existente por id/label.
 */
export function addOrUpdateGastroAttribute(
  current: GastroAttribute[],
  incoming: { id?: string; label: string; value?: string; icon?: string }
): GastroAttribute[] {
  const cleanLabel = incoming.label.trim().slice(0, 40);
  if (!cleanLabel) return current;

  const targetId = incoming.id?.trim() || buildGastroAttributeId(cleanLabel);
  const cleanValue = incoming.value?.trim().slice(0, 60) || undefined;
  const cleanIcon = incoming.icon?.trim().slice(0, 8) || undefined;

  const nextAttr: GastroAttribute = {
    id: targetId,
    label: cleanLabel,
    ...(cleanValue ? { value: cleanValue } : {}),
    ...(cleanIcon ? { icon: cleanIcon } : {}),
  };

  const existsIdx = current.findIndex(
    (item) => item.id === targetId || item.label.toLowerCase() === cleanLabel.toLowerCase()
  );

  if (existsIdx >= 0) {
    const updated = [...current];
    updated[existsIdx] = nextAttr;
    return sanitizeGastroAttributes(updated);
  }

  return sanitizeGastroAttributes([...current, nextAttr]);
}

/**
 * Elimina un atributo por su id o label.
 */
export function removeGastroAttribute(
  current: GastroAttribute[],
  idOrLabel: string
): GastroAttribute[] {
  const target = idOrLabel.trim().toLowerCase();
  return current.filter(
    (item) => item.id.toLowerCase() !== target && item.label.toLowerCase() !== target
  );
}

/**
 * Devuelve las sugerencias disponibles para un negocio:
 * si el negocio personalizó su lista (`customGastroAttributes`), usa esa;
 * si no, entrega las sugerencias base editables.
 */
export function getBusinessGastroPresets(
  customPresets?: GastroAttribute[] | null
): GastroAttribute[] {
  if (Array.isArray(customPresets)) {
    return sanitizeGastroAttributes(customPresets, 24);
  }
  return [...DEFAULT_GASTRO_SUGGESTIONS];
}
