"use client";

import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../lib/firebase";

export interface LivePlanOverride {
  id?: string;
  name?: string;
  tagline?: string;
  price?: number;
  originalPrice?: number;
  launchPromoLabel?: string;
  annualPrice?: number;
  annualMonthlyPrice?: number;
  postsLimit?: number;
  videosLimit?: number;
  aiImagesLimit?: number;
  aiVideosLimit?: number;
  seoBlogsLimit?: number;
  maxAccounts?: number;
}

type LivePlansMap = Record<string, LivePlanOverride>;

let cachedLivePlans: LivePlansMap | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 2 * 60 * 1000;

export function useLivePlans() {
  const [livePlans, setLivePlans] = useState<LivePlansMap>(cachedLivePlans || {});
  const [loaded, setLoaded] = useState<boolean>(Boolean(cachedLivePlans));

  useEffect(() => {
    const now = Date.now();
    if (cachedLivePlans && now - cachedAt < CACHE_TTL_MS) {
      setLivePlans(cachedLivePlans);
      setLoaded(true);
      return;
    }

    let cancelled = false;
    getDoc(doc(db, "system_config", "plans"))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          const data = snap.data() as LivePlansMap;
          cachedLivePlans = data;
          cachedAt = Date.now();
          setLivePlans(data);
        }
      })
      .catch((err) => {
        console.warn("[useLivePlans] Error leyendo system_config/plans:", err);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const resolvePrices = (
    planId: string,
    fallbackMonthly: number,
    fallbackAnnualSingle?: number
  ) => {
    const dbPlan = livePlans[planId];
    const monthly =
      typeof dbPlan?.price === "number" && dbPlan.price >= 0
        ? dbPlan.price
        : fallbackMonthly;

    // Regla oficial: plan anual siempre descuenta 2 meses del total (paga 10 meses)
    const annualSingle =
      typeof dbPlan?.annualPrice === "number" && dbPlan.annualPrice > 0
        ? dbPlan.annualPrice
        : fallbackAnnualSingle && fallbackAnnualSingle > 0 && monthly === fallbackMonthly
        ? fallbackAnnualSingle
        : monthly * 10;

    const annualMonthly =
      typeof dbPlan?.annualMonthlyPrice === "number" && dbPlan.annualMonthlyPrice > 0
        ? dbPlan.annualMonthlyPrice
        : Math.round(annualSingle / 12);

    const originalPrice =
      typeof dbPlan?.originalPrice === "number" && dbPlan.originalPrice > monthly
        ? dbPlan.originalPrice
        : undefined;

    const launchPromoLabel =
      typeof dbPlan?.launchPromoLabel === "string" && dbPlan.launchPromoLabel.trim()
        ? dbPlan.launchPromoLabel.trim()
        : undefined;

    return { monthly, annualSingle, annualMonthly, originalPrice, launchPromoLabel, dbPlan };
  };

  return { livePlans, loaded, resolvePrices };
}
