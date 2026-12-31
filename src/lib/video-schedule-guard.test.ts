import { describe, it, expect } from 'vitest';
import {
  buildBusyVideoSlotsPromptContext,
  spreadStrategyVideoSlots,
  validateManualVideoGeneration,
  validateVideoScheduleSlot,
  ScheduledVideoSlotIndex,
} from './video-schedule-guard';
import { getGoogleQuotaDayKey, OmniRateLimitSnapshot } from './video-rate-limiter';

describe('spreadStrategyVideoSlots (primer filtro en planificación estratégica)', () => {
  it('permite agendar en la hora elegida (:00 incluido) y mueve solo +1 min si el mismo cliente repite minuto exacto', () => {
    const strategy = [
      { dayOffset: 0, suggestedTime: '10:00', format: 'Reel', hook: 'Reel 1' },
      { dayOffset: 0, suggestedTime: '10:00', format: 'Reel', hook: 'Reel 2' },
      { dayOffset: 1, suggestedTime: '12:00', format: 'Post Fijo', hook: 'Post estático' },
      { dayOffset: 2, suggestedTime: '19:00', format: 'Reel', hook: 'Reel 3' },
    ];

    const result = spreadStrategyVideoSlots(strategy, {
      startDateStr: '2027-01-05',
      existingIndex: { countByDayKey: {}, timestampsMs: [] },
      maxRpm: 7,
    });

    expect(result.totalVideos).toBe(3);
    expect(result.overflowToFfmpegCount).toBe(0);

    // El primer Reel mantiene 10:00 intacto, el segundo del mismo cliente pasa a 10:01 (solo +1 min)
    expect(result.strategy[0].suggestedTime).toBe('10:00');
    expect(result.strategy[1].suggestedTime).toBe('10:01');
    // El post estático y el tercer Reel mantienen sus horarios exactos
    expect(result.strategy[2].suggestedTime).toBe('12:00');
    expect(result.strategy[3].suggestedTime).toBe('19:00');
  });

  it('permite hasta 7 videos en el mismo minuto y recién el 8° se mueve solo 1 minuto después (11:16)', () => {
    const slotTs = Date.UTC(2027, 0, 5, 14, 15, 0); // 11:15 hora Chile (UTC-3)
    const dayKey = getGoogleQuotaDayKey(slotTs);

    // Con 6 videos ya agendados a las 11:15, el 7° todavía conserva 11:15
    const res7 = spreadStrategyVideoSlots(
      [{ dayOffset: 0, suggestedTime: '11:15', format: 'Reel', hook: 'Video #7' }],
      {
        startDateStr: '2027-01-05',
        existingIndex: {
          countByDayKey: { [dayKey]: 6 },
          timestampsMs: Array(6).fill(slotTs),
        },
        maxRpm: 7,
        tzOffsetMinutes: -180,
      }
    );
    expect(res7.strategy[0].suggestedTime).toBe('11:15');
    expect(res7.adjustedCount).toBe(0);

    // Con 7 videos ya agendados a las 11:15, el 8° se mueve exactamente 1 minuto a 11:16
    const res8 = spreadStrategyVideoSlots(
      [{ dayOffset: 0, suggestedTime: '11:15', format: 'Reel', hook: 'Video #8' }],
      {
        startDateStr: '2027-01-05',
        existingIndex: {
          countByDayKey: { [dayKey]: 7 },
          timestampsMs: Array(7).fill(slotTs),
        },
        maxRpm: 7,
        tzOffsetMinutes: -180,
      }
    );
    expect(res8.adjustedCount).toBe(1);
    expect(res8.strategy[0].suggestedTime).toBe('11:16');
  });

  it('mueve el Reel a otro día cuando el día destino ya alcanzó el tope diario de planificación', () => {
    const day0Probe = Date.UTC(2027, 0, 5, 15, 0, 0);
    const day0Key = getGoogleQuotaDayKey(day0Probe);

    const existingIndex: ScheduledVideoSlotIndex = {
      countByDayKey: { [day0Key]: 36 },
      timestampsMs: [],
    };

    const strategy = [
      { dayOffset: 0, suggestedTime: '10:20', format: 'Reel', hook: 'Día 0 lleno' },
    ];

    const result = spreadStrategyVideoSlots(strategy, {
      startDateStr: '2027-01-05',
      existingIndex,
      maxDailyForPlanning: 36,
    });

    expect(result.strategy[0].dayOffset).not.toBe(0);
    expect(result.overflowToFfmpegCount).toBe(0);
  });

  it('solo marca minutos como saturados en el prompt cuando llegan cerca del límite de 7/min', () => {
    const ts = Date.UTC(2027, 0, 5, 14, 30, 0);
    const ctx = buildBusyVideoSlotsPromptContext(
      {
        countByDayKey: { '2027-01-05': 25 },
        timestampsMs: Array(6).fill(ts),
      },
      40,
      7
    );

    expect(ctx).toContain('Minutos saturados');
    expect(ctx).toContain('2027-01-05 (25/40)');
  });
});

describe('validateManualVideoGeneration (cuota usuario + día + momento actual)', () => {
  const healthySnapshot: OmniRateLimitSnapshot = {
    dayKey: '2027-01-05',
    dailyCount: 10,
    dailyExhausted: false,
    maxRpd: 40,
    remainingToday: 30,
    rpmCount: 2,
    maxRpm: 8,
    remainingThisMinute: 6,
    retryAfterSeconds: 0,
  };

  it('permite generar con Omni cuando cuota mensual, día y minuto actual tienen disponibilidad', async () => {
    const res = await validateManualVideoGeneration({
      userId: 'user_ok',
      userPlan: 'crecimiento',
      requestedEngine: 'omni',
      useFirestore: false,
      snapshotOverride: healthySnapshot,
      scheduledTodayOverride: 5,
      userUsageOverride: { used: 3, limit: 15 },
    });

    expect(res.allowed).toBe(true);
    expect(res.resolvedEngine).toBe('omni');
    expect(res.quota.platformDailyUsed).toBe(10);
    expect(res.quota.platformDailyScheduledToday).toBe(5);
  });

  it('bloquea Omni con 403 cuando el usuario agotó su cuota mensual de videos', async () => {
    const res = await validateManualVideoGeneration({
      userId: 'user_full',
      userPlan: 'esencial',
      requestedEngine: 'omni',
      useFirestore: false,
      snapshotOverride: healthySnapshot,
      scheduledTodayOverride: 0,
      userUsageOverride: { used: 4, limit: 4 },
    });

    expect(res.allowed).toBe(false);
    expect(res.httpStatus).toBe(403);
    expect(res.code).toBe('USER_VIDEO_QUOTA_EXCEEDED');
  });

  it('bloquea Omni con 429 cuando el día ya completó su capacidad (usados + agendados hoy >= 40)', async () => {
    const res = await validateManualVideoGeneration({
      userId: 'user_ok',
      userPlan: 'escala',
      requestedEngine: 'omni',
      useFirestore: false,
      snapshotOverride: { ...healthySnapshot, dailyCount: 22, remainingToday: 18 },
      scheduledTodayOverride: 18,
      userUsageOverride: { used: 1, limit: 30 },
    });

    expect(res.allowed).toBe(false);
    expect(res.httpStatus).toBe(429);
    expect(res.code).toBe('DAILY_VIDEO_CAPACITY_REACHED');
  });

  it('bloquea Omni con 429 y retryAfterSeconds cuando en este minuto ya hay 8/8 videos', async () => {
    const res = await validateManualVideoGeneration({
      userId: 'user_ok',
      userPlan: 'escala',
      requestedEngine: 'omni',
      useFirestore: false,
      snapshotOverride: {
        ...healthySnapshot,
        rpmCount: 8,
        remainingThisMinute: 0,
        retryAfterSeconds: 24,
      },
      scheduledTodayOverride: 2,
      userUsageOverride: { used: 1, limit: 30 },
    });

    expect(res.allowed).toBe(false);
    expect(res.httpStatus).toBe(429);
    expect(res.code).toBe('MINUTE_VIDEO_CAPACITY_REACHED');
    expect(res.retryAfterSeconds).toBe(24);
  });

  it('en modo auto hace fallback limpio a FFmpeg cuando el día está lleno', async () => {
    const res = await validateManualVideoGeneration({
      userId: 'user_ok',
      userPlan: 'escala',
      requestedEngine: 'auto',
      useFirestore: false,
      snapshotOverride: { ...healthySnapshot, dailyCount: 40, dailyExhausted: true, remainingToday: 0 },
      scheduledTodayOverride: 0,
      userUsageOverride: { used: 1, limit: 30 },
    });

    expect(res.allowed).toBe(true);
    expect(res.resolvedEngine).toBe('ffmpeg');
    expect(res.fallbackReason).toBeTruthy();
  });

  it('siempre permite FFmpeg explícito aunque la cuota del día esté llena', async () => {
    const res = await validateManualVideoGeneration({
      userId: 'user_full',
      userPlan: 'free',
      requestedEngine: 'ffmpeg',
      useFirestore: false,
      snapshotOverride: { ...healthySnapshot, dailyCount: 40, dailyExhausted: true, remainingToday: 0 },
    });

    expect(res.allowed).toBe(true);
    expect(res.resolvedEngine).toBe('ffmpeg');
  });
});

describe('validateVideoScheduleSlot (al agendar un video nuevo en una fecha/hora)', () => {
  it('permite hasta 7 videos en la misma hora/minuto sin mover al cliente y mueve solo +1 min al 8°', async () => {
    const target = new Date(Date.UTC(2027, 0, 10, 15, 0, 0));
    const dayKey = getGoogleQuotaDayKey(target.getTime());

    // Con 6 videos en ese minuto, el 7° conserva la hora exacta sin alteración
    const res7 = await validateVideoScheduleSlot({
      userId: 'user_1',
      userPlan: 'crecimiento',
      targetDate: target,
      autoAdjustMinute: true,
      nowMs: Date.UTC(2027, 0, 9, 12, 0, 0),
      userUsageOverride: { used: 2, limit: 15 },
      maxRpmOverride: 7,
      existingIndexOverride: {
        countByDayKey: { [dayKey]: 6 },
        timestampsMs: Array(6).fill(target.getTime()),
      },
    });

    expect(res7.allowed).toBe(true);
    expect(res7.adjusted).toBe(false);
    expect(res7.scheduledDate.getTime()).toBe(target.getTime());

    // Con 7 videos en ese minuto, el 8° se mueve exactamente +1 minuto (15:01)
    const res8 = await validateVideoScheduleSlot({
      userId: 'user_1',
      userPlan: 'crecimiento',
      targetDate: target,
      autoAdjustMinute: true,
      nowMs: Date.UTC(2027, 0, 9, 12, 0, 0),
      userUsageOverride: { used: 2, limit: 15 },
      maxRpmOverride: 7,
      existingIndexOverride: {
        countByDayKey: { [dayKey]: 7 },
        timestampsMs: Array(7).fill(target.getTime()),
      },
    });

    expect(res8.allowed).toBe(true);
    expect(res8.adjusted).toBe(true);
    expect(res8.scheduledDate.getTime() - target.getTime()).toBe(60_000);
  });

  it('bloquea con 429 si el día seleccionado ya alcanzó los 40 videos agendados', async () => {
    const target = new Date(Date.UTC(2027, 0, 10, 15, 0, 0));
    const dayKey = getGoogleQuotaDayKey(target.getTime());

    const res = await validateVideoScheduleSlot({
      userId: 'user_1',
      userPlan: 'crecimiento',
      targetDate: target,
      nowMs: Date.UTC(2027, 0, 9, 12, 0, 0),
      userUsageOverride: { used: 2, limit: 15 },
      existingIndexOverride: {
        countByDayKey: { [dayKey]: 40 },
        timestampsMs: [],
      },
      maxDailyOverride: 40,
    });

    expect(res.allowed).toBe(false);
    expect(res.httpStatus).toBe(429);
    expect(res.code).toBe('DAY_VIDEO_CAPACITY_FULL');
  });

  it('bloquea con 403 si el usuario excedió su cuota mensual de videos', async () => {
    const target = new Date(Date.UTC(2027, 0, 10, 15, 0, 0));

    const res = await validateVideoScheduleSlot({
      userId: 'user_over',
      userPlan: 'esencial',
      targetDate: target,
      nowMs: Date.UTC(2027, 0, 9, 12, 0, 0),
      userUsageOverride: { used: 5, limit: 4 },
      existingIndexOverride: { countByDayKey: {}, timestampsMs: [] },
    });

    expect(res.allowed).toBe(false);
    expect(res.httpStatus).toBe(403);
    expect(res.code).toBe('USER_VIDEO_QUOTA_EXCEEDED');
  });
});
