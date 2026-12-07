import { isSameDay, subDays } from "date-fns";
import { SocialPost, getPostNetworks, isBlogPost } from "../types/dashboard";

export type PostStatusFilter = "scheduled" | "drafts" | "error" | "published";

export interface PostStatusCounts {
  scheduled: number;
  drafts: number;
  error: number;
  published: number;
}

/**
 * Convierte de forma segura un Firestore Timestamp, objeto serializado,
 * Date o ISO string a una instancia válida de Date.
 */
export function toPostDate(val: any): Date | null {
  if (!val) return null;
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val;
  }
  if (typeof val.toDate === "function") {
    const d = val.toDate();
    return d instanceof Date && !isNaN(d.getTime()) ? d : null;
  }
  if (typeof val.toMillis === "function") {
    const d = new Date(val.toMillis());
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof val.seconds === "number") {
    const d = new Date(val.seconds * 1000);
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof val._seconds === "number") {
    const d = new Date(val._seconds * 1000);
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Clasifica cada post en su estado operativo real para el panel.
 * Nunca mezcla posts con error ni borradores dentro de la cola agendada.
 */
export function getPostStatusBucket(post: SocialPost): PostStatusFilter {
  const status = String(post.status || "").toLowerCase();

  if (status === "published") return "published";
  if (status === "error" || status === "quota_exceeded") return "error";

  // Los artículos de blog no publicados ni con error (ej. status "strategy" o "confirmed") están en cola
  if (isBlogPost(post)) {
    if (status === "draft" || status === "pending") return "drafts";
    return "scheduled";
  }

  if (status === "confirmed" || status === "publishing") return "scheduled";
  return "drafts";
}

/**
 * Devuelve la fecha principal de referencia de un post:
 * - Si está publicado: publishedAt || scheduledFor || createdAt
 * - En cualquier otro estado: scheduledFor || createdAt
 */
export function getPostRelevantDate(post: SocialPost): Date | null {
  if (getPostStatusBucket(post) === "published") {
    return (
      toPostDate(post.publishedAt) ||
      toPostDate(post.scheduledFor) ||
      toPostDate(post.createdAt)
    );
  }
  return toPostDate(post.scheduledFor) || toPostDate(post.createdAt);
}

/**
 * Verifica si un post publicado entra dentro del rango seleccionado (30 días o todo).
 */
export function isWithinPublishedRange(
  post: SocialPost,
  historyRange: "30days" | "all",
  now: Date = new Date()
): boolean {
  if (historyRange === "all") return true;
  const postDate = getPostRelevantDate(post);
  if (!postDate) return true;
  const cutoff = subDays(now, 30);
  return postDate >= cutoff;
}

/**
 * Calcula los contadores por estado (respetando historyRange para publicados).
 */
export function computeStatusCounts(
  posts: SocialPost[],
  historyRange: "30days" | "all" = "30days",
  now: Date = new Date()
): PostStatusCounts {
  const counts: PostStatusCounts = {
    scheduled: 0,
    drafts: 0,
    error: 0,
    published: 0,
  };

  for (const post of posts) {
    const bucket = getPostStatusBucket(post);
    if (bucket === "published" && !isWithinPublishedRange(post, historyRange, now)) {
      continue;
    }
    counts[bucket] += 1;
  }

  return counts;
}

export interface FilterDashboardPostsOptions {
  statusFilter: PostStatusFilter;
  networkFilter: string;
  selectedDateFilter: Date | null;
  historyRange: "30days" | "all";
  now?: Date;
}

/**
 * Filtra y ordena los posts del dashboard combinando correctamente
 * estado + red social + fecha (sin que un filtro anule al otro).
 */
export function filterAndSortDashboardPosts(
  posts: SocialPost[],
  options: FilterDashboardPostsOptions
): SocialPost[] {
  const {
    statusFilter,
    networkFilter,
    selectedDateFilter,
    historyRange,
    now = new Date(),
  } = options;

  const filtered = posts.filter((post) => {
    const bucket = getPostStatusBucket(post);
    if (bucket !== statusFilter) return false;

    if (
      statusFilter === "published" &&
      historyRange === "30days" &&
      !selectedDateFilter &&
      !isWithinPublishedRange(post, "30days", now)
    ) {
      return false;
    }

    if (networkFilter !== "all") {
      const nets = getPostNetworks(post);
      if (!nets.includes(networkFilter)) return false;
    }

    if (selectedDateFilter) {
      const postDate = getPostRelevantDate(post);
      if (!postDate || !isSameDay(postDate, selectedDateFilter)) return false;
    }

    return true;
  });

  const getMillis = (post: SocialPost) => getPostRelevantDate(post)?.getTime() ?? 0;

  // Publicados y errores: más recientes primero. En cola y borradores: próximos primero.
  const descending = statusFilter === "published" || statusFilter === "error";

  return [...filtered].sort((a, b) =>
    descending ? getMillis(b) - getMillis(a) : getMillis(a) - getMillis(b)
  );
}

/**
 * Devuelve el ID de la publicación realmente próxima a salir (solo estado `scheduled`),
 * ordenada por fecha ascendente. Nunca devuelve un post con error, borrador o publicado.
 */
export function getNextScheduledPostId(posts: SocialPost[]): string | null {
  const scheduled = posts
    .filter((p) => getPostStatusBucket(p) === "scheduled")
    .sort((a, b) => {
      const timeA = getPostRelevantDate(a)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const timeB = getPostRelevantDate(b)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return timeA - timeB;
    });

  return scheduled[0]?.id ?? null;
}

/**
 * Cuenta cuántos posts de la lista ya filtrada por estado/red caen en una fecha dada.
 */
export function countPostsForDay(posts: SocialPost[], date: Date): number {
  return posts.filter((p) => {
    const pDate = getPostRelevantDate(p);
    return pDate !== null && isSameDay(pDate, date);
  }).length;
}
