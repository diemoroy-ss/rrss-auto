import { describe, it, expect } from "vitest";
import { SocialPost } from "../types/dashboard";
import {
  getPostStatusBucket,
  computeStatusCounts,
  filterAndSortDashboardPosts,
  getNextScheduledPostId,
  countPostsForDay,
} from "./dashboard-posts";

const makeTimestamp = (iso: string) => ({
  toDate: () => new Date(iso),
  toMillis: () => new Date(iso).getTime(),
});

const makePost = (overrides: Partial<SocialPost>): SocialPost => ({
  id: "post-1",
  idea: "Idea de prueba",
  scheduledFor: makeTimestamp("2026-12-03T10:18:00-03:00"),
  networks: ["instagram"],
  status: "confirmed",
  ...overrides,
});

describe("dashboard-posts helpers", () => {
  it("clasifica correctamente los estados y nunca mete un error de GBP en 'scheduled'", () => {
    const gbpError = makePost({ id: "gbp-err", networks: ["googleBusiness"], status: "error" });
    const quotaError = makePost({ id: "quota-err", status: "quota_exceeded" });
    const scheduled = makePost({ id: "sched", status: "confirmed" });
    const publishing = makePost({ id: "pubing", status: "publishing" });
    const draft = makePost({ id: "draft", status: "pending" });
    const stratDraft = makePost({ id: "strat-draft", status: "strategy_draft" });
    const published = makePost({ id: "pub", status: "published" });
    const blogScheduled = makePost({ id: "blog-1", networks: ["blog"], status: "strategy" });

    expect(getPostStatusBucket(gbpError)).toBe("error");
    expect(getPostStatusBucket(quotaError)).toBe("error");
    expect(getPostStatusBucket(scheduled)).toBe("scheduled");
    expect(getPostStatusBucket(publishing)).toBe("scheduled");
    expect(getPostStatusBucket(draft)).toBe("drafts");
    expect(getPostStatusBucket(stratDraft)).toBe("drafts");
    expect(getPostStatusBucket(published)).toBe("published");
    expect(getPostStatusBucket(blogScheduled)).toBe("scheduled");
  });

  it("getNextScheduledPostId excluye errores, borradores y publicados", () => {
    const posts: SocialPost[] = [
      makePost({
        id: "gbp-error",
        networks: ["googleBusiness"],
        status: "error",
        scheduledFor: makeTimestamp("2026-12-03T10:18:00-03:00"),
      }),
      makePost({
        id: "draft-earlier",
        status: "draft",
        scheduledFor: makeTimestamp("2026-12-03T11:00:00-03:00"),
      }),
      makePost({
        id: "published-earlier",
        status: "published",
        scheduledFor: makeTimestamp("2026-12-03T09:00:00-03:00"),
      }),
    ];

    expect(getNextScheduledPostId(posts)).toBeNull();

    posts.push(
      makePost({
        id: "sched-later",
        status: "confirmed",
        scheduledFor: makeTimestamp("2026-12-04T15:00:00-03:00"),
      }),
      makePost({
        id: "sched-sooner",
        status: "confirmed",
        scheduledFor: makeTimestamp("2026-12-04T09:00:00-03:00"),
      })
    );

    expect(getNextScheduledPostId(posts)).toBe("sched-sooner");
  });

  it("combina correctamente selectedDateFilter y networkFilter sin ignorar la red", () => {
    const dec3 = new Date("2026-12-03T12:00:00-03:00");
    const posts: SocialPost[] = [
      makePost({
        id: "ig-dec3",
        networks: ["instagram"],
        status: "confirmed",
        scheduledFor: makeTimestamp("2026-12-03T10:00:00-03:00"),
      }),
      makePost({
        id: "gbp-dec3",
        networks: ["googleBusiness"],
        status: "confirmed",
        scheduledFor: makeTimestamp("2026-12-03T14:00:00-03:00"),
      }),
      makePost({
        id: "gbp-dec4",
        networks: ["googleBusiness"],
        status: "confirmed",
        scheduledFor: makeTimestamp("2026-12-04T14:00:00-03:00"),
      }),
    ];

    const res = filterAndSortDashboardPosts(posts, {
      statusFilter: "scheduled",
      networkFilter: "googleBusiness",
      selectedDateFilter: dec3,
      historyRange: "30days",
      now: dec3,
    });

    expect(res.map((p) => p.id)).toEqual(["gbp-dec3"]);
  });

  it("computeStatusCounts respeta el rango de 30 días para publicados y cuenta errores aparte", () => {
    const now = new Date("2026-12-03T12:00:00-03:00");
    const posts: SocialPost[] = [
      makePost({ id: "e1", status: "error", networks: ["googleBusiness"] }),
      makePost({ id: "s1", status: "confirmed" }),
      makePost({ id: "d1", status: "pending" }),
      makePost({
        id: "p-recent",
        status: "published",
        publishedAt: makeTimestamp("2026-12-01T10:00:00-03:00"),
      }),
      makePost({
        id: "p-old",
        status: "published",
        publishedAt: makeTimestamp("2026-10-01T10:00:00-03:00"),
      }),
    ];

    expect(computeStatusCounts(posts, "30days", now)).toEqual({
      scheduled: 1,
      drafts: 1,
      error: 1,
      published: 1,
    });

    expect(computeStatusCounts(posts, "all", now)).toEqual({
      scheduled: 1,
      drafts: 1,
      error: 1,
      published: 2,
    });
  });

  it("countPostsForDay cuenta solo los posts del listado pasado (sin mezclar publicados con agendados)", () => {
    const dec3 = new Date("2026-12-03T12:00:00-03:00");
    const allPosts: SocialPost[] = [
      makePost({ id: "pub-today", status: "published", publishedAt: makeTimestamp("2026-12-03T09:00:00-03:00") }),
      makePost({ id: "err-today", status: "error", scheduledFor: makeTimestamp("2026-12-03T10:18:00-03:00") }),
    ];

    const scheduledOnly = filterAndSortDashboardPosts(allPosts, {
      statusFilter: "scheduled",
      networkFilter: "all",
      selectedDateFilter: null,
      historyRange: "30days",
      now: dec3,
    });

    expect(countPostsForDay(scheduledOnly, dec3)).toBe(0);

    const publishedOnly = filterAndSortDashboardPosts(allPosts, {
      statusFilter: "published",
      networkFilter: "all",
      selectedDateFilter: null,
      historyRange: "30days",
      now: dec3,
    });

    expect(countPostsForDay(publishedOnly, dec3)).toBe(1);
  });
});
