import nodemailer from 'nodemailer';
import { adminDb } from './firebase-admin';

export interface OmniRateLimitConfig {
  /** Máximo de solicitudes permitidas por ventana móvil (Google Nivel 1 = 8 RPM). */
  maxRpm: number;
  /** Ventana móvil en ms (62s por defecto para absorber desfase de reloj con Google). */
  windowMs: number;
  /** Máximo de solicitudes diarias (Google Nivel 1 = 40 RPD, reinicio medianoche UTC-8/Pacific). */
  maxRpd: number;
  /** Umbral (0..1) para alerta preventiva diaria (0.8 = 32/40). */
  warnThreshold: number;
  /** Tiempo máximo de espera en cola por un cupo de RPM antes de caer a FFmpeg. */
  maxQueueWaitMs: number;
}

export interface AcquireSlotResult {
  allowed: boolean;
  reason?: 'daily_limit' | 'queue_timeout';
  dailyCount: number;
  maxRpd: number;
  rpmCount: number;
  maxRpm: number;
  waitedMs: number;
  dayKey: string;
}

export type GeminiVideoErrorKind =
  | 'billing_depleted'
  | 'daily_quota'
  | 'rate_limit_rpm'
  | 'transient'
  | 'fatal';

export type VideoQuotaAlertLevel = 'warning' | 'daily_exhausted' | 'rpm_throttled';

interface RateLimitState {
  dayKey: string;
  dailyCount: number;
  dailyExhausted: boolean;
  recentTimestamps: number[];
  warnedDayKey?: string;
}

const FIRESTORE_DOC_PATH = { collection: 'system_config', doc: 'gemini_omni_rate_limit' };
const ALERT_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutos entre alertas urgentes
const DEFAULT_ALERT_RECIPIENT = 'santisoftai@gmail.com';

// Estado local en memoria (respaldo y sincronización intra-proceso)
let memoryState: RateLimitState = {
  dayKey: '',
  dailyCount: 0,
  dailyExhausted: false,
  recentTimestamps: [],
};

// Cola FIFO intra-proceso para serializar reservas sin tormenta de transacciones
let localMutexChain: Promise<void> = Promise.resolve();

// Cooldown de alertas en memoria
const lastAlertSentByKey: Record<string, number> = {};

function parsePositiveInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

export function getOmniRateLimitConfig(): OmniRateLimitConfig {
  const maxRpm = parsePositiveInt(process.env.OMNI_VIDEO_MAX_RPM, 7, 1, 1000);
  const maxRpd = parsePositiveInt(process.env.OMNI_VIDEO_MAX_RPD, 40, 1, 100_000);
  const maxQueueWaitMs = parsePositiveInt(process.env.OMNI_VIDEO_MAX_QUEUE_WAIT_MS, 120_000, 5_000, 240_000);
  const warnRaw = Number(process.env.OMNI_VIDEO_WARN_THRESHOLD);
  const warnThreshold = Number.isFinite(warnRaw) && warnRaw > 0 && warnRaw < 1 ? warnRaw : 0.8;

  return {
    maxRpm,
    windowMs: 62_000,
    maxRpd,
    warnThreshold,
    maxQueueWaitMs,
  };
}

/**
 * Google AI Studio reinicia las cuotas RPD a medianoche hora del Pacífico (America/Los_Angeles, UTC-8 / UTC-7 DST).
 */
export function getGoogleQuotaDayKey(nowMs: number = Date.now()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(nowMs));
  } catch {
    // Fallback aproximado UTC-8
    const shifted = new Date(nowMs - 8 * 60 * 60 * 1000);
    return shifted.toISOString().slice(0, 10);
  }
}

export function classifyGeminiVideoError(status: number, message: string): GeminiVideoErrorKind {
  const msg = String(message || '');
  if (
    status === 402 ||
    /payment required|prepayment credits|credits are depleted|billing#prepay/i.test(msg)
  ) {
    return 'billing_depleted';
  }

  const isRateLimit =
    status === 429 ||
    /resource_exhausted|quota exceeded|rate limit|too many requests/i.test(msg);

  if (isRateLimit) {
    if (
      /per[_\s-]?day|daily|\brpd\b|requestsperday|day_limit|quota exceeded.*day/i.test(msg)
    ) {
      return 'daily_quota';
    }
    return 'rate_limit_rpm';
  }

  if ([500, 502, 503, 504].includes(status) || /unavailable|overloaded|deadline exceeded|temporarily/i.test(msg)) {
    return 'transient';
  }

  return 'fatal';
}

export function parseRetryAfterMs(headerValue: string | null | undefined): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  const asSeconds = Number(trimmed);
  if (Number.isFinite(asSeconds) && asSeconds > 0) {
    return Math.max(2_000, Math.min(65_000, Math.ceil(asSeconds * 1000)));
  }
  const parsedDate = Date.parse(trimmed);
  if (!Number.isNaN(parsedDate)) {
    const diff = parsedDate - Date.now();
    if (diff > 0) {
      return Math.max(2_000, Math.min(65_000, diff));
    }
  }
  return null;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function applySlotDecision(
  state: RateLimitState,
  nowMs: number,
  dayKey: string,
  config: OmniRateLimitConfig
):
  | { outcome: 'granted'; nextState: RateLimitState; shouldWarnDaily: boolean }
  | { outcome: 'daily_limit'; nextState: RateLimitState }
  | { outcome: 'wait_rpm'; waitMs: number; nextState: RateLimitState } {
  const sameDay = state.dayKey === dayKey;
  const dailyCount = sameDay ? state.dailyCount : 0;
  const dailyExhausted = sameDay ? Boolean(state.dailyExhausted) : false;
  const warnedDayKey = sameDay ? state.warnedDayKey : undefined;

  const cutoff = nowMs - config.windowMs;
  const recentTimestamps = (Array.isArray(state.recentTimestamps) ? state.recentTimestamps : [])
    .filter((ts) => typeof ts === 'number' && Number.isFinite(ts) && ts > cutoff)
    .sort((a, b) => a - b);

  if (dailyExhausted || dailyCount >= config.maxRpd) {
    return {
      outcome: 'daily_limit',
      nextState: { dayKey, dailyCount, dailyExhausted: true, recentTimestamps, warnedDayKey },
    };
  }

  if (recentTimestamps.length >= config.maxRpm) {
    const oldest = recentTimestamps[0];
    const waitMs = Math.max(250, oldest + config.windowMs - nowMs + 250);
    return {
      outcome: 'wait_rpm',
      waitMs,
      nextState: { dayKey, dailyCount, dailyExhausted, recentTimestamps, warnedDayKey },
    };
  }

  const nextDailyCount = dailyCount + 1;
  const warnAt = Math.max(1, Math.floor(config.maxRpd * config.warnThreshold));
  const shouldWarnDaily = nextDailyCount >= warnAt && nextDailyCount < config.maxRpd && warnedDayKey !== dayKey;

  const nextState: RateLimitState = {
    dayKey,
    dailyCount: nextDailyCount,
    dailyExhausted: false,
    recentTimestamps: [...recentTimestamps, nowMs],
    warnedDayKey: shouldWarnDaily ? dayKey : warnedDayKey,
  };

  return { outcome: 'granted', nextState, shouldWarnDaily };
}

async function tryReserveSlotOnce(
  nowMs: number,
  dayKey: string,
  config: OmniRateLimitConfig,
  useFirestore: boolean
): Promise<
  | { outcome: 'granted'; state: RateLimitState; shouldWarnDaily: boolean }
  | { outcome: 'daily_limit'; state: RateLimitState }
  | { outcome: 'wait_rpm'; waitMs: number; state: RateLimitState }
> {
  if (useFirestore && adminDb) {
    try {
      const docRef = adminDb.collection(FIRESTORE_DOC_PATH.collection).doc(FIRESTORE_DOC_PATH.doc);
      const txResult = await adminDb.runTransaction(async (tx) => {
        const snap = await tx.get(docRef);
        const raw = snap.exists ? (snap.data() as Partial<RateLimitState>) : {};
        const current: RateLimitState = {
          dayKey: typeof raw.dayKey === 'string' ? raw.dayKey : '',
          dailyCount: typeof raw.dailyCount === 'number' ? raw.dailyCount : 0,
          dailyExhausted: Boolean(raw.dailyExhausted),
          recentTimestamps: Array.isArray(raw.recentTimestamps) ? raw.recentTimestamps : [],
          warnedDayKey: typeof raw.warnedDayKey === 'string' ? raw.warnedDayKey : undefined,
        };

        const decision = applySlotDecision(current, nowMs, dayKey, config);
        if (decision.outcome === 'granted') {
          tx.set(
            docRef,
            {
              dayKey: decision.nextState.dayKey,
              dailyCount: decision.nextState.dailyCount,
              dailyExhausted: decision.nextState.dailyExhausted,
              recentTimestamps: decision.nextState.recentTimestamps,
              ...(decision.nextState.warnedDayKey ? { warnedDayKey: decision.nextState.warnedDayKey } : {}),
              updatedAt: new Date(nowMs).toISOString(),
            },
            { merge: true }
          );
        }
        return decision;
      });

      memoryState = txResult.nextState;
      if (txResult.outcome === 'granted') {
        return { outcome: 'granted', state: txResult.nextState, shouldWarnDaily: txResult.shouldWarnDaily };
      }
      if (txResult.outcome === 'daily_limit') {
        return { outcome: 'daily_limit', state: txResult.nextState };
      }
      return { outcome: 'wait_rpm', waitMs: txResult.waitMs, state: txResult.nextState };
    } catch (fsErr) {
      console.warn('[VideoRateLimiter] Error en transacción Firestore, usando control en memoria:', fsErr);
    }
  }

  const decision = applySlotDecision(memoryState, nowMs, dayKey, config);
  memoryState = decision.nextState;
  if (decision.outcome === 'granted') {
    return { outcome: 'granted', state: decision.nextState, shouldWarnDaily: decision.shouldWarnDaily };
  }
  if (decision.outcome === 'daily_limit') {
    return { outcome: 'daily_limit', state: decision.nextState };
  }
  return { outcome: 'wait_rpm', waitMs: decision.waitMs, state: decision.nextState };
}

function enqueueLocalMutex<T>(task: () => Promise<T>): Promise<T> {
  const next = localMutexChain.then(task, task);
  localMutexChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export interface AcquireSlotOptions {
  postId?: string;
  userId?: string;
  configOverride?: Partial<OmniRateLimitConfig>;
  useFirestore?: boolean;
  nowFn?: () => number;
  sleepFn?: (ms: number) => Promise<void>;
}

/**
 * Adquiere un cupo de generación para Gemini Omni garantizando:
 * 1) Nunca se superan `maxRpm` solicitudes (8 por defecto) en una ventana móvil de 62 segundos.
 * 2) Si la ventana está llena, la solicitud espera en cola FIFO hasta que se libere un cupo.
 * 3) Nunca se supera el tope diario (`maxRpd`, 40 por defecto) alineado a medianoche Pacific (UTC-8).
 */
export async function acquireOmniVideoSlot(options: AcquireSlotOptions = {}): Promise<AcquireSlotResult> {
  const baseConfig = getOmniRateLimitConfig();
  const config: OmniRateLimitConfig = { ...baseConfig, ...(options.configOverride || {}) };
  const nowFn = options.nowFn || Date.now;
  const sleepFn = options.sleepFn || defaultSleep;
  const useFirestore = options.useFirestore !== undefined ? options.useFirestore : Boolean(adminDb);

  return enqueueLocalMutex(async () => {
    const startedAt = nowFn();
    let waitedMs = 0;

    while (true) {
      const now = nowFn();
      const dayKey = getGoogleQuotaDayKey(now);
      const res = await tryReserveSlotOnce(now, dayKey, config, useFirestore);

      if (res.outcome === 'granted') {
        if (res.shouldWarnDaily) {
          void notifyAdminVideoQuotaAlert({
            level: 'warning',
            dailyCount: res.state.dailyCount,
            maxRpd: config.maxRpd,
            rpmCount: res.state.recentTimestamps.length,
            maxRpm: config.maxRpm,
            dayKey,
            detail: `Se alcanzó el ${Math.round((res.state.dailyCount / config.maxRpd) * 100)}% del límite diario de Gemini Omni (${res.state.dailyCount}/${config.maxRpd}).`,
            postId: options.postId,
            userId: options.userId,
            useFirestore,
          });
        }

        return {
          allowed: true,
          dailyCount: res.state.dailyCount,
          maxRpd: config.maxRpd,
          rpmCount: res.state.recentTimestamps.length,
          maxRpm: config.maxRpm,
          waitedMs,
          dayKey,
        };
      }

      if (res.outcome === 'daily_limit') {
        return {
          allowed: false,
          reason: 'daily_limit',
          dailyCount: res.state.dailyCount,
          maxRpd: config.maxRpd,
          rpmCount: res.state.recentTimestamps.length,
          maxRpm: config.maxRpm,
          waitedMs,
          dayKey,
        };
      }

      // outcome === 'wait_rpm'
      const elapsed = Math.max(waitedMs, now - startedAt);
      if (elapsed + res.waitMs > config.maxQueueWaitMs) {
        return {
          allowed: false,
          reason: 'queue_timeout',
          dailyCount: res.state.dailyCount,
          maxRpd: config.maxRpd,
          rpmCount: res.state.recentTimestamps.length,
          maxRpm: config.maxRpm,
          waitedMs: elapsed,
          dayKey,
        };
      }

      console.log(
        `[VideoRateLimiter] ⏳ Ventana RPM llena (${res.state.recentTimestamps.length}/${config.maxRpm}). ` +
          `Esperando ${Math.ceil(res.waitMs / 1000)}s en cola para post ${options.postId || 'N/A'}...`
      );
      await sleepFn(res.waitMs);
      waitedMs += res.waitMs;
    }
  });
}

/**
 * Marca la cuota diaria como agotada (cuando Google devuelve 429 RPD) para evitar
 * seguir golpeando la API el resto del día y dispara alerta al administrador.
 */
export async function markOmniDailyQuotaExhausted(details: {
  errorMessage: string;
  postId?: string;
  userId?: string;
  useFirestore?: boolean;
  nowMs?: number;
}): Promise<void> {
  const nowMs = details.nowMs ?? Date.now();
  const dayKey = getGoogleQuotaDayKey(nowMs);
  const config = getOmniRateLimitConfig();
  const useFirestore = details.useFirestore !== undefined ? details.useFirestore : Boolean(adminDb);

  if (memoryState.dayKey !== dayKey) {
    memoryState = {
      dayKey,
      dailyCount: config.maxRpd,
      dailyExhausted: true,
      recentTimestamps: memoryState.recentTimestamps,
    };
  } else {
    memoryState.dailyExhausted = true;
    memoryState.dailyCount = Math.max(memoryState.dailyCount, config.maxRpd);
  }

  if (useFirestore && adminDb) {
    try {
      await adminDb
        .collection(FIRESTORE_DOC_PATH.collection)
        .doc(FIRESTORE_DOC_PATH.doc)
        .set(
          {
            dayKey,
            dailyExhausted: true,
            dailyCount: memoryState.dailyCount,
            exhaustedReason: details.errorMessage.slice(0, 400),
            updatedAt: new Date(nowMs).toISOString(),
          },
          { merge: true }
        );
    } catch (err) {
      console.warn('[VideoRateLimiter] No se pudo marcar dailyExhausted en Firestore:', err);
    }
  }

  await notifyAdminVideoQuotaAlert({
    level: 'daily_exhausted',
    dailyCount: memoryState.dailyCount,
    maxRpd: config.maxRpd,
    rpmCount: memoryState.recentTimestamps.length,
    maxRpm: config.maxRpm,
    dayKey,
    detail: details.errorMessage,
    postId: details.postId,
    userId: details.userId,
    useFirestore,
  });
}

export async function notifyAdminVideoQuotaAlert(params: {
  level: VideoQuotaAlertLevel;
  dailyCount: number;
  maxRpd: number;
  rpmCount: number;
  maxRpm: number;
  dayKey: string;
  detail: string;
  postId?: string;
  userId?: string;
  useFirestore?: boolean;
}): Promise<boolean> {
  const now = Date.now();
  const cooldownKey = params.level === 'warning' ? `warning:${params.dayKey}` : params.level;
  const lastSent = lastAlertSentByKey[cooldownKey] || 0;
  const cooldownMs = params.level === 'warning' ? 24 * 60 * 60 * 1000 : ALERT_COOLDOWN_MS;

  if (now - lastSent < cooldownMs) {
    return false;
  }
  lastAlertSentByKey[cooldownKey] = now;

  const recipient = process.env.ADMIN_ALERT_EMAIL || DEFAULT_ALERT_RECIPIENT;
  const fechaHora = new Date(now).toLocaleString('es-CL', {
    timeZone: 'America/Santiago',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  // Guardar trazabilidad del evento en Firestore si está disponible
  const shouldWriteFirestore = params.useFirestore !== undefined ? params.useFirestore : Boolean(adminDb);
  if (shouldWriteFirestore && adminDb) {
    try {
      await adminDb
        .collection(FIRESTORE_DOC_PATH.collection)
        .doc(FIRESTORE_DOC_PATH.doc)
        .set(
          {
            lastAlert: {
              level: params.level,
              dailyCount: params.dailyCount,
              maxRpd: params.maxRpd,
              rpmCount: params.rpmCount,
              maxRpm: params.maxRpm,
              dayKey: params.dayKey,
              detail: params.detail.slice(0, 400),
              postId: params.postId || null,
              userId: params.userId || null,
              sentAt: new Date(now).toISOString(),
            },
          },
          { merge: true }
        );
    } catch {
      // No bloquear la alerta por fallo de log en Firestore
    }
  }

  if (!process.env.SMTP_EMAIL || !process.env.SMTP_PASSWORD) {
    console.warn(
      `[VIDEO QUOTA ALERT] (${params.level}) SMTP_EMAIL/SMTP_PASSWORD no configurados; alerta no enviada a ${recipient}: ${params.detail}`
    );
    return false;
  }

  const subjectMap: Record<VideoQuotaAlertLevel, string> = {
    warning: `⚠️ Aviso: ${params.dailyCount}/${params.maxRpd} videos Gemini Omni usados hoy (TENVIKA)`,
    daily_exhausted: `🚨 Tope diario alcanzado (${params.dailyCount}/${params.maxRpd}) en Gemini Omni — Fallback FFmpeg activo`,
    rpm_throttled: `⏳ Límite RPM detectado en Gemini Omni (TENVIKA)`,
  };

  const titleColor = params.level === 'daily_exhausted' ? '#dc2626' : '#d97706';
  const introText =
    params.level === 'daily_exhausted'
      ? 'Se alcanzó el límite diario (RPD) de <strong>Gemini Omni 1.2 Flash</strong>. Los nuevos videos se están generando automáticamente con <strong>FFmpeg + Edge TTS (costo $0)</strong> hasta el reinicio de cuota (medianoche hora Pacífico / UTC-8).'
      : params.level === 'warning'
      ? 'El uso diario de <strong>Gemini Omni 1.2 Flash</strong> superó el umbral preventivo. Considera revisar tu nivel en Google AI Studio si esperas más tráfico hoy.'
      : 'Google devolvió un error 429 (límite de solicitudes por minuto) en <strong>Gemini Omni 1.2 Flash</strong>. El sistema aplicó reintento con espera automática.';

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.SMTP_EMAIL,
        pass: process.env.SMTP_PASSWORD,
      },
    });

    await transporter.sendMail({
      from: `"Alertas TENVIKA" <${process.env.SMTP_EMAIL}>`,
      to: recipient,
      subject: subjectMap[params.level],
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
          <h2 style="color: ${titleColor}; margin-bottom: 8px;">${subjectMap[params.level]}</h2>
          <p style="font-size: 14px; line-height: 1.5;">${introText}</p>
          <div style="background-color: #f8fafc; padding: 16px; border-radius: 10px; border: 1px solid #e2e8f0; margin: 18px 0; font-size: 13px;">
            <p style="margin: 4px 0;"><strong>Fecha y hora (Chile):</strong> ${fechaHora}</p>
            <p style="margin: 4px 0;"><strong>Día de cuota Google (Pacific):</strong> ${params.dayKey}</p>
            <p style="margin: 4px 0;"><strong>Uso diario (RPD):</strong> ${params.dailyCount} / ${params.maxRpd}</p>
            <p style="margin: 4px 0;"><strong>Ventana actual (RPM):</strong> ${params.rpmCount} / ${params.maxRpm}</p>
            ${params.postId ? `<p style="margin: 4px 0;"><strong>Post ID:</strong> ${params.postId}</p>` : ''}
            <p style="margin: 8px 0 0; color: #991b1b;"><strong>Detalle:</strong> ${params.detail}</p>
          </div>
          <p style="margin: 20px 0;">
            <a href="https://aistudio.google.com/rate-limit" style="display: inline-block; background-color: #ea580c; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px;">
              Ver límites en Google AI Studio
            </a>
          </p>
        </div>
      `,
    });
    console.log(`[VIDEO QUOTA ALERT] Correo (${params.level}) enviado a ${recipient}`);
    return true;
  } catch (mailErr) {
    console.error('[VIDEO QUOTA ALERT] Error enviando correo de alerta:', mailErr);
    return false;
  }
}

export interface OmniRateLimitSnapshot {
  dayKey: string;
  dailyCount: number;
  dailyExhausted: boolean;
  maxRpd: number;
  remainingToday: number;
  rpmCount: number;
  maxRpm: number;
  remainingThisMinute: number;
  retryAfterSeconds: number;
}

/**
 * Lee el estado actual de consumo RPM/RPD de Gemini Omni SIN consumir un cupo.
 * Usado para validar capacidad en tiempo real antes de iniciar una generación manual.
 */
export async function getOmniRateLimitSnapshot(options?: {
  useFirestore?: boolean;
  nowMs?: number;
  configOverride?: Partial<OmniRateLimitConfig>;
}): Promise<OmniRateLimitSnapshot> {
  const config: OmniRateLimitConfig = {
    ...getOmniRateLimitConfig(),
    ...(options?.configOverride || {}),
  };
  const nowMs = options?.nowMs ?? Date.now();
  const dayKey = getGoogleQuotaDayKey(nowMs);
  const useFirestore = options?.useFirestore !== undefined ? options.useFirestore : Boolean(adminDb);

  let state: RateLimitState = { ...memoryState };
  if (useFirestore && adminDb) {
    try {
      const snap = await adminDb
        .collection(FIRESTORE_DOC_PATH.collection)
        .doc(FIRESTORE_DOC_PATH.doc)
        .get();
      if (snap.exists) {
        const raw = snap.data() as Partial<RateLimitState>;
        state = {
          dayKey: typeof raw.dayKey === 'string' ? raw.dayKey : '',
          dailyCount: typeof raw.dailyCount === 'number' ? raw.dailyCount : 0,
          dailyExhausted: Boolean(raw.dailyExhausted),
          recentTimestamps: Array.isArray(raw.recentTimestamps) ? raw.recentTimestamps : [],
          warnedDayKey: typeof raw.warnedDayKey === 'string' ? raw.warnedDayKey : undefined,
        };
      }
    } catch (err) {
      console.warn('[VideoRateLimiter] Error leyendo snapshot Firestore, usando memoria:', err);
    }
  }

  const sameDay = state.dayKey === dayKey;
  const dailyCount = sameDay ? state.dailyCount : 0;
  const dailyExhausted = sameDay ? Boolean(state.dailyExhausted) : false;
  const cutoff = nowMs - config.windowMs;
  const recentTimestamps = (Array.isArray(state.recentTimestamps) ? state.recentTimestamps : [])
    .filter((ts) => typeof ts === 'number' && Number.isFinite(ts) && ts > cutoff)
    .sort((a, b) => a - b);

  const remainingToday = dailyExhausted ? 0 : Math.max(0, config.maxRpd - dailyCount);
  const remainingThisMinute = Math.max(0, config.maxRpm - recentTimestamps.length);
  const retryAfterSeconds =
    remainingThisMinute <= 0 && recentTimestamps.length > 0
      ? Math.max(1, Math.ceil((recentTimestamps[0] + config.windowMs - nowMs) / 1000))
      : 0;

  return {
    dayKey,
    dailyCount,
    dailyExhausted,
    maxRpd: config.maxRpd,
    remainingToday,
    rpmCount: recentTimestamps.length,
    maxRpm: config.maxRpm,
    remainingThisMinute,
    retryAfterSeconds,
  };
}

/** Utilidad solo para pruebas unitarias. */
export function __resetVideoRateLimiterForTests(): void {
  memoryState = {
    dayKey: '',
    dailyCount: 0,
    dailyExhausted: false,
    recentTimestamps: [],
  };
  localMutexChain = Promise.resolve();
  for (const key of Object.keys(lastAlertSentByKey)) {
    delete lastAlertSentByKey[key];
  }
}
