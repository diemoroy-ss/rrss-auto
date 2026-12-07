import { useState, useEffect, useMemo, useCallback, Dispatch, SetStateAction } from "react";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  limit,
} from "firebase/firestore";
import {
  isSameDay,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  addMonths,
  subMonths,
} from "date-fns";
import { db } from "../lib/firebase";
import { SocialPost } from "../types/dashboard";
import {
  PostStatusFilter,
  PostStatusCounts,
  computeStatusCounts,
  filterAndSortDashboardPosts,
  getNextScheduledPostId,
  getPostRelevantDate,
} from "../lib/dashboard-posts";

const POSTS_PER_PAGE = 12;

interface UseNetworkDots {
  color: string;
  title: string;
}

export interface UseDashboardPostsReturn {
  // Data
  posts: SocialPost[];
  blogPosts: SocialPost[];
  combinedPosts: SocialPost[];
  loading: boolean;

  // Derived / computed
  statusCounts: PostStatusCounts;
  statusAndNetworkPosts: SocialPost[];
  filteredPosts: SocialPost[];
  paginatedPosts: SocialPost[];
  totalPages: number;
  nextUpPostId: string | null;
  getDotsForDate: (date: Date) => UseNetworkDots[];

  // Filters
  statusFilter: PostStatusFilter;
  setStatusFilter: Dispatch<SetStateAction<PostStatusFilter>>;
  activeTab: "upcoming" | "published";
  setActiveTab: Dispatch<SetStateAction<"upcoming" | "published">>;
  historyRange: "30days" | "all";
  setHistoryRange: Dispatch<SetStateAction<"30days" | "all">>;
  networkFilter: string;
  setNetworkFilter: Dispatch<SetStateAction<string>>;
  selectedDateFilter: Date | null;
  setSelectedDateFilter: Dispatch<SetStateAction<Date | null>>;
  currentPage: number;
  setCurrentPage: Dispatch<SetStateAction<number>>;

  // Calendar navigation
  currentMonth: Date;
  nextMonth: () => void;
  prevMonth: () => void;
  daysInMonth: Date[];
  startDayIndex: number;

  // Local cache updaters (para que los handlers no esperen al re-render de Firestore)
  updatePostInCache: (postId: string, updates: Partial<SocialPost>, isBlog?: boolean) => void;
  removePostFromCache: (postId: string, isBlog?: boolean) => void;

  // selectedPost management
  selectedPost: SocialPost | null;
  setSelectedPost: Dispatch<SetStateAction<SocialPost | null>>;
}

/**
 * useDashboardPosts
 *
 * Gestiona el estado de posts del dashboard:
 * - Suscripción en tiempo real a `social_posts` y `blog_posts` de Firestore
 * - Filtros por estado (en cola, borradores, con error, publicados), red social y fecha
 * - Contadores consistentes por estado y por día
 * - Paginación y navegación del calendario
 * - Cache local para actualizaciones optimistas
 */
export function useDashboardPosts(
  userId: string | null | undefined,
  profileId: string | undefined,
  initialTab: "upcoming" | "published" = "upcoming",
  enabled: boolean = true
): UseDashboardPostsReturn {
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [blogPosts, setBlogPosts] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [selectedPost, setSelectedPost] = useState<SocialPost | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<PostStatusFilter>(
    initialTab === "published" ? "published" : "scheduled"
  );
  const [historyRange, setHistoryRange] = useState<"30days" | "all">("30days");
  const [networkFilter, setNetworkFilter] = useState<string>("all");
  const [selectedDateFilter, setSelectedDateFilter] = useState<Date | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Compatibilidad con callers que aún usan activeTab
  const activeTab: "upcoming" | "published" =
    statusFilter === "published" ? "published" : "upcoming";

  const setActiveTab: Dispatch<SetStateAction<"upcoming" | "published">> = useCallback(
    (value) => {
      setStatusFilter((prev) => {
        const currentTab: "upcoming" | "published" =
          prev === "published" ? "published" : "upcoming";
        const nextTab = typeof value === "function" ? value(currentTab) : value;
        return nextTab === "published" ? "published" : "scheduled";
      });
    },
    []
  );

  // Calendar
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, historyRange, selectedDateFilter, networkFilter]);

  // --- Firestore subscriptions ---
  useEffect(() => {
    if (!enabled) {
      setPosts([]);
      setBlogPosts([]);
      setLoading(false);
      return;
    }
    if (!userId || !profileId) return;

    setLoading(true);

    const q = query(
      collection(db, "social_posts"),
      where("userId", "==", userId),
      where("profileId", "==", profileId),
      orderBy("scheduledFor", "desc"),
      limit(150)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const newData = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as SocialPost));
        setPosts(newData);
        setLoading(false);

        // Mantener selectedPost sincronizado si el post cambió
        setSelectedPost((prev) => {
          if (!prev) return null;
          const updated = newData.find((p) => p.id === prev.id);
          if (!updated) return null;
          if (JSON.stringify(prev) === JSON.stringify(updated)) return prev;
          return updated;
        });
      },
      (error: any) => {
        console.error("[useDashboardPosts] Error en social_posts:", error);
        setLoading(false);
      }
    );

    const qBlog = query(
      collection(db, "blog_posts"),
      where("userId", "==", userId)
    );

    const unsubscribeBlog = onSnapshot(
      qBlog,
      (snapshot) => {
        const newData = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            idea: data.title || "Artículo de Blog",
            text: data.metaDescription || "Visita nuestro blog para leer más.",
            type: "Blog",
            scheduledFor: data.scheduledFor || data.createdAt,
            publishedAt: data.publishedAt || null,
            createdAt: data.createdAt || null,
            networks: ["blog"],
            status: data.status,
            imageUrl: data.imageUrl || null,
          } as SocialPost;
        });
        setBlogPosts(newData);
      },
      (error: any) => {
        console.error("[useDashboardPosts] Error en blog_posts:", error);
      }
    );

    return () => {
      unsubscribe();
      unsubscribeBlog();
    };
  }, [userId, profileId, enabled]);

  // --- Combined posts ---
  const combinedPosts = useMemo<SocialPost[]>(() => {
    return [...posts, ...blogPosts];
  }, [posts, blogPosts]);

  // --- Contadores por estado ---
  const statusCounts = useMemo<PostStatusCounts>(() => {
    return computeStatusCounts(combinedPosts, historyRange);
  }, [combinedPosts, historyRange]);

  // --- Próximo post real en cola (solo confirmed/publishing) ---
  const nextUpPostId = useMemo<string | null>(() => {
    return getNextScheduledPostId(combinedPosts);
  }, [combinedPosts]);

  // --- Posts filtrados por estado y red (sin filtro de fecha) para chips de días y puntos del calendario ---
  const statusAndNetworkPosts = useMemo<SocialPost[]>(() => {
    return filterAndSortDashboardPosts(combinedPosts, {
      statusFilter,
      networkFilter,
      selectedDateFilter: null,
      historyRange,
    });
  }, [combinedPosts, statusFilter, networkFilter, historyRange]);

  // --- Posts finales filtrados (estado + red + fecha) ---
  const filteredPosts = useMemo<SocialPost[]>(() => {
    return filterAndSortDashboardPosts(combinedPosts, {
      statusFilter,
      networkFilter,
      selectedDateFilter,
      historyRange,
    });
  }, [combinedPosts, statusFilter, networkFilter, selectedDateFilter, historyRange]);

  // --- Calendar helpers ---
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startDayIndex = getDay(monthStart);

  const nextMonth = useCallback(() => setCurrentMonth((m) => addMonths(m, 1)), []);
  const prevMonth = useCallback(() => setCurrentMonth((m) => subMonths(m, 1)), []);

  const getDotsForDate = useCallback(
    (date: Date): UseNetworkDots[] => {
      return statusAndNetworkPosts
        .filter((p) => {
          const postDate = getPostRelevantDate(p);
          return postDate !== null && isSameDay(postDate, date);
        })
        .map((p) => {
          const t = p.type?.toLowerCase() ?? "";
          if (t.includes("reel") || t.includes("video")) return { color: "bg-pink-500", title: "Reel/Video" };
          if (t.includes("stor") || t.includes("historia")) return { color: "bg-amber-500", title: "Story" };
          if (t.includes("carrusel") || t.includes("carousel")) return { color: "bg-purple-500", title: "Carrusel" };
          return { color: "bg-blue-500", title: "Post/Imagen" };
        });
    },
    [statusAndNetworkPosts]
  );

  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / POSTS_PER_PAGE));
  const paginatedPosts = filteredPosts.slice(
    (currentPage - 1) * POSTS_PER_PAGE,
    currentPage * POSTS_PER_PAGE
  );

  // --- Cache updaters (actualizaciones optimistas) ---
  const updatePostInCache = useCallback(
    (postId: string, updates: Partial<SocialPost>, isBlog = false) => {
      if (isBlog) {
        setBlogPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, ...updates } : p))
        );
      } else {
        setPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, ...updates } : p))
        );
      }
      setSelectedPost((prev) =>
        prev && prev.id === postId ? { ...prev, ...updates } : prev
      );
    },
    []
  );

  const removePostFromCache = useCallback(
    (postId: string, isBlog = false) => {
      if (isBlog) {
        setBlogPosts((prev) => prev.filter((p) => p.id !== postId));
      } else {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
      }
      setSelectedPost((prev) => (prev?.id === postId ? null : prev));
    },
    []
  );

  return {
    posts,
    blogPosts,
    combinedPosts,
    loading,
    statusCounts,
    statusAndNetworkPosts,
    filteredPosts,
    paginatedPosts,
    totalPages,
    nextUpPostId,
    getDotsForDate,
    statusFilter,
    setStatusFilter,
    activeTab,
    setActiveTab,
    historyRange,
    setHistoryRange,
    networkFilter,
    setNetworkFilter,
    selectedDateFilter,
    setSelectedDateFilter,
    currentPage,
    setCurrentPage,
    currentMonth,
    nextMonth,
    prevMonth,
    daysInMonth,
    startDayIndex,
    updatePostInCache,
    removePostFromCache,
    selectedPost,
    setSelectedPost,
  };
}
