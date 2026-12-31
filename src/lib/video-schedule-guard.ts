import { adminDb } from './firebase-admin';
import {
  getAiPlanLimitAdmin,
  getVideoQuotaUsageAdmin,
  isAdminAdmin,
} from './quota-admin';
import {
  getGoogleQuotaDayKey,
  getOmniRateLimitConfig,
  getOmniRateLimitSnapshot,
  OmniRateLimitSnapshot,
} from './video-rate-limiter';

export interface ScheduledVideoSlotIndex {
  /** Cantidad de videos agendados por día de cuota Google (Pacific YYYY-MM-DD). */
  countByDayKey: Record<string, number>;
  /** Timestamps (ms) exactos de todos los videos agendados próximos. */
  timestampsMs: number[];
}

export interface SpreadStrategyResult<T = any> {
  strategy: T[];
  adjustedCount: number;
  totalVideos: number;
  overflowToFfmpegCount: number;
}

export interface ManualVideoValidationResult {
  allowed: boolean;
  httpStatus?: number;
  code?:
    | 'USER_VIDEO_QUOTA_EXCEEDED'
    | 'DAILY_VIDEO_CAPACITY_REACHED'
    | 'MINUTE_VIDEO_CAPACITY_REACHED';
  error?: string;
  resolvedEngine: 'omni' | 'ffmpeg';
  fallbackReason?: string;
  retryAfterSeconds?: number;
  quota: {
    userVideosUsed: number;
    userVideosLimit: number;
    platformDailyUsed: number;
    platformDailyScheduledToday: number;
    platformDailyLimit: number;
    platformMinuteUsed: number;
    platformMinuteLimit: number;
  };
}

export interface ScheduleVideoSlotValidationResult {
  allowed: boolean;
  httpStatus?: number;
  code?: 'USER_VIDEO_QUOTA_EXCEEDED' | 'DAY_VIDEO_CAPACITY_FULL';
  error?: string;
  adjusted: boolean;
  scheduledDate: Date;
  dayVideoCount: number;
  maxDailyVideos: number;
}

export function isVideoPostType(typeOrFormat?: string | null): boolean {
  if (!typeOrFormat) return false;
  const lower = String(typeOrFormat).toLowerCase();
  return lower.includes('reel') || lower.includes('video');
}

export function hasPreRenderedVideoUrl(postData: { videoUrl?: string; imageUrl?: string }): boolean {
  const candidates = [postData?.videoUrl, postData?.imageUrl];
  return candidates.some((u) => {
    if (!u || typeof u !== 'string' || !u.startsWith('http')) return false;
    const lower = u.toLowerCase();
    return lower.includes('.mp4') || lower.includes('.mov') || lower.includes('.webm');
  });
}

function parseHhMm(timeStr?: string | null): { hours: number; minutes: number } {
  if (timeStr && /^\d{1,2}:\d{2}/.test(timeStr.trim())) {
    const [hRaw, mRaw] = timeStr.trim().split(':');
    const hours = Math.max(0, Math.min(23, Number(hRaw) || 10));
    const minutes = Math.max(0, Math.min(59, Number(mRaw) || 0));
    return { hours, minutes };
  }
  return { hours: 10, minutes: 15 };
}

function formatHhMm(hours: number, minutes: number): string {
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function computeLocalSlotDate(
  startDateStr: string,
  dayOffset: number,
  hours: number,
  minutes: number,
  tzOffsetMinutes: number
): Date {
  const [y, m, d] = startDateStr.split('-').map(Number);
  // Construir UTC correspondiente a la hora local del usuario (por defecto Chile UTC-3 = -180 min)
  const utcMs = Date.UTC(y, (m || 1) - 1, (d || 1) + (dayOffset || 0), hours, minutes, 0, 0) - tzOffsetMinutes * 60_000;
  return new Date(utcMs);
}

/**
 * Carga todos los videos/Reels agendados próximos en toda la plataforma (todos los clientes)
 * para evitar choques de horario entre clientes y controlar la capacidad diaria global (40 RPD).
 */
export async function loadUpcomingScheduledVideoSlots(options?: {
  windowDays?: number;
  excludePostId?: string;
  nowMs?: number;
}): Promise<ScheduledVideoSlotIndex> {
  const countByDayKey: Record<string, number> = {};
  const timestampsMs: number[] = [];

  if (!adminDb) {
    return { countByDayKey, timestampsMs };
  }

  const nowMs = options?.nowMs ?? Date.now();
  const windowDays = options?.windowDays ?? 35;
  const fromDate = new Date(nowMs - 60 * 60 * 1000); // desde 1h atrás para cubrir en curso
  const toDate = new Date(nowMs + windowDays * 24 * 60 * 60 * 1000);

  try {
    const snap = await adminDb
      .collection('social_posts')
      .where('scheduledFor', '>=', fromDate)
      .where('scheduledFor', '<=', toDate)
      .get();

    snap.docs.forEach((doc) => {
      if (options?.excludePostId && doc.id === options.excludePostId) return;
      const data = doc.data();
      const status = String(data.status || '').toLowerCase();
      if (!['confirmed', 'processing', 'pending', 'scheduled'].includes(status)) return;
      if (!isVideoPostType(data.type || data.format)) return;
      // Si ya tiene un MP4 generado, no volverá a llamar a Gemini Omni al publicar
      if (hasPreRenderedVideoUrl(data)) return;

      const dt: Date | null = data.scheduledFor?.toDate
        ? data.scheduledFor.toDate()
        : data.scheduledFor
        ? new Date(data.scheduledFor)
        : null;
      if (!dt || Number.isNaN(dt.getTime())) return;

      const ts = dt.getTime();
      const dayKey = getGoogleQuotaDayKey(ts);
      countByDayKey[dayKey] = (countByDayKey[dayKey] || 0) + 1;
      timestampsMs.push(ts);
    });
  } catch (err) {
    console.warn('[VideoScheduleGuard] No se pudieron cargar los videos agendados globales:', err);
  }

  timestampsMs.sort((a, b) => a - b);
  return { countByDayKey, timestampsMs };
}

/**
 * Genera un resumen conciso de minutos saturados (>= maxPerMinute - 1) y días cargados
 * para inyectar al prompt del planificador estratégico como primer filtro.
 */
export function buildBusyVideoSlotsPromptContext(
  index: ScheduledVideoSlotIndex,
  maxDailyVideos?: number,
  maxPerMinute?: number
): string {
  const config = getOmniRateLimitConfig();
  const maxRpd = maxDailyVideos ?? config.maxRpd;
  const maxRpm = maxPerMinute ?? config.maxRpm;
  const busyDays = Object.entries(index.countByDayKey)
    .filter(([, count]) => count >= Math.max(3, Math.floor(maxRpd * 0.5)))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7);

  // Detectar minutos exactos HH:MM que ya están cerca o en el límite de videos por minuto (ej. >= 6/7)
  const minuteBuckets: Record<string, number> = {};
  for (const ts of index.timestampsMs) {
    const label = new Date(ts).toLocaleTimeString('es-CL', {
      timeZone: 'America/Santiago',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    minuteBuckets[label] = (minuteBuckets[label] || 0) + 1;
  }

  const saturatedThreshold = Math.max(1, maxRpm - 1);
  const busyTimes = Object.entries(minuteBuckets)
    .filter(([, count]) => count >= saturatedThreshold)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([t, c]) => `${t} (${c}/${maxRpm})`);

  const parts: string[] = [];
  if (busyTimes.length > 0) {
    parts.push(`- Minutos saturados en la plataforma (evitar programar más Reels en ese minuto exacto, usa otro minuto de la misma hora): ${busyTimes.join(', ')}`);
  }
  if (busyDays.length > 0) {
    parts.push(
      `- Días con alta carga de videos agendados (evitar sumar más Reels esos días si hay otros libres): ${busyDays
        .map(([d, c]) => `${d} (${c}/${maxRpd})`)
        .join(', ')}`
    );
  }
  return parts.join('\n');
}

function countWithinMinuteWindow(candidateMs: number, existing: number[], windowMs: number = 60_000): number {
  let count = 0;
  for (const ts of existing) {
    if (Math.abs(candidateMs - ts) < windowMs) {
      count++;
    }
  }
  return count;
}

/**
 * Encuentra el minuto libre más cercano dentro de la franja comercial [08:30, 21:45]
 * permitiendo varios videos en la misma hora e incluso en el mismo minuto hasta `maxRpm` (7 por defecto).
 * Solo si ese minuto ya alcanzó `maxRpm`, desplaza +1 / -1 / +2 / -2 minutos para no afectar al cliente.
 */
export function findNonCollidingVideoTime(params: {
  startDateStr: string;
  dayOffset: number;
  preferredTime: string;
  existingTimestampsMs: number[];
  maxRpm?: number;
  tzOffsetMinutes?: number;
}): { time: string; timestampMs: number; shifted: boolean } | null {
  const {
    startDateStr,
    dayOffset,
    preferredTime,
    existingTimestampsMs,
    maxRpm = getOmniRateLimitConfig().maxRpm,
    tzOffsetMinutes = -180, // America/Santiago UTC-3 por defecto
  } = params;

  const { hours: prefH, minutes: prefM } = parseHhMm(preferredTime);
  const baseMinutesOfDay = Math.max(8 * 60 + 30, Math.min(21 * 60 + 45, prefH * 60 + prefM));

  // Probar primero el minuto exacto elegido (offset 0), y solo si ya tiene >= maxRpm (7),
  // buscar 1 minuto después / antes (+1, -1, +2, -2...) dentro de la misma hora.
  const candidateOffsets = [0];
  for (let step = 1; step <= 180; step++) {
    candidateOffsets.push(step, -step);
  }

  for (const offsetMin of candidateOffsets) {
    const mod = baseMinutesOfDay + offsetMin;
    if (mod < 8 * 60 + 30 || mod > 21 * 60 + 45) continue;

    const h = Math.floor(mod / 60);
    const m = mod % 60;
    const candidateDate = computeLocalSlotDate(startDateStr, dayOffset, h, m, tzOffsetMinutes);
    const candidateMs = candidateDate.getTime();

    if (countWithinMinuteWindow(candidateMs, existingTimestampsMs) < maxRpm) {
      const formatted = formatHhMm(h, m);
      return {
        time: formatted,
        timestampMs: candidateMs,
        shifted: offsetMin !== 0 || formatted !== formatHhMm(prefH, prefM),
      };
    }
  }

  return null;
}

/**
 * Primer filtro determinista sobre la planificación estratégica:
 * Permite varios videos en la misma hora respetando estrictamente <= maxRpm (7 por minuto)
 * y el tope diario global de la plataforma, moviendo solo 1 minuto si ese minuto ya está lleno.
 */
export function spreadStrategyVideoSlots<T extends Record<string, any>>(
  strategy: T[],
  options: {
    startDateStr: string;
    existingIndex: ScheduledVideoSlotIndex;
    maxDailyForPlanning?: number;
    maxRpm?: number;
    tzOffsetMinutes?: number;
  }
): SpreadStrategyResult<T> {
  const config = getOmniRateLimitConfig();
  // Dejar un margen de 4 cupos diarios para videos manuales bajo demanda
  const defaultPlanningCap = Math.max(1, config.maxRpd - 4);
  const maxDailyForPlanning = options.maxDailyForPlanning ?? defaultPlanningCap;
  const maxRpm = options.maxRpm ?? config.maxRpm;
  const tzOffsetMinutes = options.tzOffsetMinutes ?? -180;

  const workingDayCounts: Record<string, number> = { ...options.existingIndex.countByDayKey };
  const workingTimestamps: number[] = [...options.existingIndex.timestampsMs];

  let adjustedCount = 0;
  let totalVideos = 0;
  let overflowToFfmpegCount = 0;

  // Calcular ventana de días de la estrategia (ej. 0..13)
  const maxStrategyOffset = Math.max(
    6,
    ...strategy.map((p) => (typeof p.dayOffset === 'number' && Number.isFinite(p.dayOffset) ? p.dayOffset : 0))
  );

  // Evitar poner dos Reels del mismo cliente en el mismo minuto exacto
  const clientReelDayMinuteKeys = new Set<string>();

  const updated = strategy.map((post) => {
    if (!isVideoPostType(post.format || post.type)) {
      return post;
    }

    totalVideos++;
    const origOffset = typeof post.dayOffset === 'number' && Number.isFinite(post.dayOffset) ? Math.max(0, Math.floor(post.dayOffset)) : 0;
    const origTime = typeof post.suggestedTime === 'string' && post.suggestedTime.includes(':') ? post.suggestedTime : '11:00';

    // Elegir día con capacidad diaria disponible (priorizando el día original)
    const candidateDayOffsets: number[] = [origOffset];
    for (let d = 1; d <= maxStrategyOffset + 3; d++) {
      if (origOffset + d <= maxStrategyOffset + 3) candidateDayOffsets.push(origOffset + d);
      if (origOffset - d >= 0) candidateDayOffsets.push(origOffset - d);
    }

    let chosenOffset = origOffset;
    let chosenSlot: { time: string; timestampMs: number; shifted: boolean } | null = null;

    for (const dayOff of candidateDayOffsets) {
      const probeDate = computeLocalSlotDate(options.startDateStr, dayOff, 12, 0, tzOffsetMinutes);
      const dayKey = getGoogleQuotaDayKey(probeDate.getTime());
      const currentDayCount = workingDayCounts[dayKey] || 0;
      if (currentDayCount >= maxDailyForPlanning) {
        continue;
      }

      // Si el propio cliente ya tenía otro Reel en exactamente el mismo día+minuto, desplazar +1 min
      let preferredTime = origTime;
      const { hours, minutes } = parseHhMm(origTime);
      let mod = hours * 60 + minutes;
      while (clientReelDayMinuteKeys.has(`${dayOff}|${formatHhMm(Math.floor(mod / 60), mod % 60)}`) && mod < 21 * 60 + 45) {
        mod += 1;
      }
      preferredTime = formatHhMm(Math.floor(mod / 60), mod % 60);

      const found = findNonCollidingVideoTime({
        startDateStr: options.startDateStr,
        dayOffset: dayOff,
        preferredTime,
        existingTimestampsMs: workingTimestamps,
        maxRpm,
        tzOffsetMinutes,
      });

      if (found) {
        chosenOffset = dayOff;
        chosenSlot = found;
        break;
      }
    }

    if (chosenSlot) {
      const chosenDayKey = getGoogleQuotaDayKey(chosenSlot.timestampMs);
      workingDayCounts[chosenDayKey] = (workingDayCounts[chosenDayKey] || 0) + 1;
      workingTimestamps.push(chosenSlot.timestampMs);
      clientReelDayMinuteKeys.add(`${chosenOffset}|${chosenSlot.time}`);

      if (chosenOffset !== origOffset || chosenSlot.time !== origTime) {
        adjustedCount++;
      }

      return {
        ...post,
        dayOffset: chosenOffset,
        suggestedTime: chosenSlot.time,
        videoSlotSpreadApplied: chosenOffset !== origOffset || chosenSlot.time !== origTime,
      };
    }

    // Si todos los días de la ventana superan el tope diario de Gemini Omni, no bloqueamos la estrategia:
    // lo marcamos explícitamente para FFmpeg + Edge TTS (costo $0).
    overflowToFfmpegCount++;
    adjustedCount++;
    return {
      ...post,
      videoEngine: 'ffmpeg',
      videoSlotOverflowNote: 'Capacidad diaria de video premium completa en esta ventana; asignado a motor FFmpeg + Edge TTS.',
    };
  });

  return {
    strategy: updated,
    adjustedCount,
    totalVideos,
    overflowToFfmpegCount,
  };
}

/**
 * Valida la generación manual / bajo demanda de un video nuevo:
 * 1) Cuota mensual de videos del plan del usuario.
 * 2) Capacidad diaria global (RPD de hoy: usados + agendados pendientes hoy).
 * 3) Capacidad del momento actual (RPM de la ventana activa de 62s).
 */
export async function validateManualVideoGeneration(params: {
  userId: string;
  userEmail?: string;
  userPlan?: string;
  requestedEngine: 'auto' | 'omni' | 'ffmpeg';
  nowMs?: number;
  useFirestore?: boolean;
  snapshotOverride?: OmniRateLimitSnapshot;
  scheduledTodayOverride?: number;
  userUsageOverride?: { used: number; limit: number };
}): Promise<ManualVideoValidationResult> {
  const {
    userId,
    userEmail = '',
    userPlan = 'free',
    requestedEngine,
    nowMs = Date.now(),
    useFirestore,
  } = params;

  const isAdmin = isAdminAdmin(userEmail);

  // Si el usuario eligió explícitamente FFmpeg + Edge TTS (costo $0), no consume cuota Omni ni RPM/RPD
  if (requestedEngine === 'ffmpeg') {
    const snap = params.snapshotOverride || (await getOmniRateLimitSnapshot({ useFirestore, nowMs }));
    return {
      allowed: true,
      resolvedEngine: 'ffmpeg',
      quota: {
        userVideosUsed: 0,
        userVideosLimit: isAdmin ? 999999 : 0,
        platformDailyUsed: snap.dailyCount,
        platformDailyScheduledToday: 0,
        platformDailyLimit: snap.maxRpd,
        platformMinuteUsed: snap.rpmCount,
        platformMinuteLimit: snap.maxRpm,
      },
    };
  }

  // 1. Cuota mensual del plan del usuario
  let userVideosLimit = 999999;
  let userVideosUsed = 0;

  if (params.userUsageOverride) {
    userVideosUsed = params.userUsageOverride.used;
    userVideosLimit = params.userUsageOverride.limit;
  } else if (!isAdmin && userId && userId !== 'system') {
    const [limit, used] = await Promise.all([
      getAiPlanLimitAdmin(userPlan, 'video', userEmail),
      getVideoQuotaUsageAdmin(userId),
    ]);
    userVideosLimit = limit;
    userVideosUsed = used;
  }

  // 2. Estado actual RPM y RPD de la plataforma + videos agendados pendientes para hoy
  const snapshot = params.snapshotOverride || (await getOmniRateLimitSnapshot({ useFirestore, nowMs }));
  let scheduledToday = params.scheduledTodayOverride ?? 0;

  if (params.scheduledTodayOverride === undefined && useFirestore !== false && adminDb) {
    const upcoming = await loadUpcomingScheduledVideoSlots({ windowDays: 2, nowMs });
    scheduledToday = upcoming.countByDayKey[snapshot.dayKey] || 0;
  }

  const quotaSummary = {
    userVideosUsed,
    userVideosLimit,
    platformDailyUsed: snapshot.dailyCount,
    platformDailyScheduledToday: scheduledToday,
    platformDailyLimit: snapshot.maxRpd,
    platformMinuteUsed: snapshot.rpmCount,
    platformMinuteLimit: snapshot.maxRpm,
  };

  // Validación 1: cuota mensual del usuario agotada
  if (!isAdmin && userId && userId !== 'system' && userVideosUsed >= userVideosLimit) {
    if (requestedEngine === 'omni') {
      return {
        allowed: false,
        httpStatus: 403,
        code: 'USER_VIDEO_QUOTA_EXCEEDED',
        error: `Has alcanzado tu cuota mensual de videos premium (${userVideosUsed}/${userVideosLimit}). Puedes generar este video con motor FFmpeg + Edge TTS o ampliar tu plan.`,
        resolvedEngine: 'ffmpeg',
        quota: quotaSummary,
      };
    }
    return {
      allowed: true,
      resolvedEngine: 'ffmpeg',
      fallbackReason: `Cuota mensual de videos premium alcanzada (${userVideosUsed}/${userVideosLimit}). Generando con FFmpeg + Edge TTS.`,
      quota: quotaSummary,
    };
  }

  // Validación 2: capacidad diaria global de la plataforma (RPD)
  const effectiveDailyLoad = snapshot.dailyCount + scheduledToday;
  const dailyExhausted = snapshot.dailyExhausted || snapshot.dailyCount >= snapshot.maxRpd;
  const dailyCommittedFull = effectiveDailyLoad >= snapshot.maxRpd;

  if (dailyExhausted || dailyCommittedFull) {
    const reasonMsg = dailyExhausted
      ? `Se alcanzó el límite diario de generación de videos premium (${snapshot.dailyCount}/${snapshot.maxRpd} hoy). Puedes usar el motor FFmpeg + Edge TTS ahora mismo o intentar mañana.`
      : `La capacidad diaria de videos premium está reservada para los videos agendados de hoy (${snapshot.dailyCount} generados + ${scheduledToday} agendados / límite ${snapshot.maxRpd}). Puedes usar el motor FFmpeg + Edge TTS ahora mismo o intentar mañana.`;

    if (requestedEngine === 'omni') {
      return {
        allowed: false,
        httpStatus: 429,
        code: 'DAILY_VIDEO_CAPACITY_REACHED',
        error: reasonMsg,
        resolvedEngine: 'ffmpeg',
        quota: quotaSummary,
      };
    }
    return {
      allowed: true,
      resolvedEngine: 'ffmpeg',
      fallbackReason: reasonMsg,
      quota: quotaSummary,
    };
  }

  // Validación 3: capacidad del momento actual (RPM en la ventana activa de 62s)
  if (snapshot.remainingThisMinute <= 0) {
    const retrySec = Math.max(5, snapshot.retryAfterSeconds || 15);
    const rpmMsg = `En este momento ya hay ${snapshot.rpmCount}/${snapshot.maxRpm} videos procesándose en el último minuto. Intenta nuevamente en ${retrySec} segundos o usa el motor FFmpeg + Edge TTS.`;

    if (requestedEngine === 'omni') {
      return {
        allowed: false,
        httpStatus: 429,
        code: 'MINUTE_VIDEO_CAPACITY_REACHED',
        error: rpmMsg,
        retryAfterSeconds: retrySec,
        resolvedEngine: 'omni',
        quota: quotaSummary,
      };
    }
  }

  return {
    allowed: true,
    resolvedEngine: 'omni',
    quota: quotaSummary,
  };
}

/**
 * Valida y des-colisiona el agendamiento de un Reel/Video para una fecha/hora específica
 * (usado por /api/tasks/schedule y /api/strategy/approve).
 */
export async function validateVideoScheduleSlot(params: {
  userId: string;
  userEmail?: string;
  userPlan?: string;
  targetDate: Date;
  excludePostId?: string;
  autoAdjustMinute?: boolean;
  skipUserQuotaCheck?: boolean;
  nowMs?: number;
  existingIndexOverride?: ScheduledVideoSlotIndex;
  userUsageOverride?: { used: number; limit: number };
  maxDailyOverride?: number;
  maxRpmOverride?: number;
}): Promise<ScheduleVideoSlotValidationResult> {
  const {
    userId,
    userEmail = '',
    userPlan = 'free',
    targetDate,
    excludePostId,
    autoAdjustMinute = true,
    skipUserQuotaCheck = false,
    nowMs = Date.now(),
  } = params;

  const config = getOmniRateLimitConfig();
  const maxDailyVideos = params.maxDailyOverride ?? config.maxRpd;
  const maxRpm = params.maxRpmOverride ?? config.maxRpm;
  const isAdmin = isAdminAdmin(userEmail);

  // 1. Validar cuota mensual de videos del usuario (salvo admin o re-agendamiento del mismo post)
  if (!skipUserQuotaCheck && !isAdmin && userId && userId !== 'system') {
    let used = 0;
    let limit = 999999;
    if (params.userUsageOverride) {
      used = params.userUsageOverride.used;
      limit = params.userUsageOverride.limit;
    } else {
      const [l, u] = await Promise.all([
        getAiPlanLimitAdmin(userPlan, 'video', userEmail),
        getVideoQuotaUsageAdmin(userId),
      ]);
      limit = l;
      used = u;
    }

    if (limit <= 0 || used > limit) {
      return {
        allowed: false,
        httpStatus: 403,
        code: 'USER_VIDEO_QUOTA_EXCEEDED',
        error: `Has alcanzado el límite mensual de videos de tu plan (${used}/${limit}). Cambia el formato a imagen o amplía tu plan.`,
        adjusted: false,
        scheduledDate: targetDate,
        dayVideoCount: 0,
        maxDailyVideos,
      };
    }
  }

  // 2. Cargar videos agendados en la plataforma
  const existingIndex =
    params.existingIndexOverride ||
    (await loadUpcomingScheduledVideoSlots({
      windowDays: 45,
      excludePostId,
      nowMs,
    }));

  const targetDayKey = getGoogleQuotaDayKey(targetDate.getTime());
  const dayVideoCount = existingIndex.countByDayKey[targetDayKey] || 0;

  if (dayVideoCount >= maxDailyVideos) {
    return {
      allowed: false,
      httpStatus: 429,
      code: 'DAY_VIDEO_CAPACITY_FULL',
      error: `El día seleccionado ya alcanzó el cupo máximo de videos agendados en la plataforma (${dayVideoCount}/${maxDailyVideos}). Elige otro día para programar este video.`,
      adjusted: false,
      scheduledDate: targetDate,
      dayVideoCount,
      maxDailyVideos,
    };
  }

  // 3. Permitir varios videos en la misma hora, pero NUNCA más de `maxRpm` (7 por defecto) en el mismo minuto.
  // Solo si ese minuto exacto ya alcanzó los 7 videos, mover +1 minuto (mínimo impacto para el cliente).
  const targetMs = targetDate.getTime();
  const minuteFull = countWithinMinuteWindow(targetMs, existingIndex.timestampsMs) >= maxRpm;

  if (!minuteFull) {
    return {
      allowed: true,
      adjusted: false,
      scheduledDate: targetDate,
      dayVideoCount: dayVideoCount + 1,
      maxDailyVideos,
    };
  }

  if (!autoAdjustMinute) {
    return {
      allowed: false,
      httpStatus: 429,
      code: 'DAY_VIDEO_CAPACITY_FULL',
      error: `Ese minuto ya alcanzó el máximo de ${maxRpm} videos simultáneos. Elige el minuto siguiente.`,
      adjusted: false,
      scheduledDate: targetDate,
      dayVideoCount,
      maxDailyVideos,
    };
  }

  // Buscar el minuto libre más cercano (+1, +2, +3... minutos dentro de la misma hora/día)
  for (let offsetMin = 1; offsetMin <= 180; offsetMin++) {
    const candidateMs = Math.max(nowMs + 30_000, targetMs + offsetMin * 60_000);
    const candDayKey = getGoogleQuotaDayKey(candidateMs);
    if ((existingIndex.countByDayKey[candDayKey] || 0) >= maxDailyVideos) continue;

    if (countWithinMinuteWindow(candidateMs, existingIndex.timestampsMs) < maxRpm) {
      return {
        allowed: true,
        adjusted: true,
        scheduledDate: new Date(candidateMs),
        dayVideoCount: (existingIndex.countByDayKey[candDayKey] || 0) + 1,
        maxDailyVideos,
      };
    }
  }

  return {
    allowed: false,
    httpStatus: 429,
    code: 'DAY_VIDEO_CAPACITY_FULL',
    error: 'Esa franja horaria ya está completa de videos programados. Selecciona otra hora u otro día.',
    adjusted: false,
    scheduledDate: targetDate,
    dayVideoCount,
    maxDailyVideos,
  };
}
