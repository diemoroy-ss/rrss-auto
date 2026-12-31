import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  acquireOmniVideoSlot,
  classifyGeminiVideoError,
  getGoogleQuotaDayKey,
  markOmniDailyQuotaExhausted,
  parseRetryAfterMs,
  __resetVideoRateLimiterForTests,
} from './video-rate-limiter';
import { createGeminiOmniInteractionWithRetry } from './agents/agent-video-premium';

describe('video-rate-limiter', () => {
  beforeEach(() => {
    __resetVideoRateLimiterForTests();
  });

  it('nunca supera 8 solicitudes por minuto y pone en cola la 9ª hasta liberar ventana', async () => {
    let fakeNow = Date.UTC(2026, 11, 31, 20, 0, 0);
    const sleeps: number[] = [];

    const nowFn = () => fakeNow;
    const sleepFn = async (ms: number) => {
      sleeps.push(ms);
      fakeNow += ms;
    };

    const configOverride = {
      maxRpm: 8,
      windowMs: 62_000,
      maxRpd: 40,
      maxQueueWaitMs: 120_000,
    };

    // Primeras 8 pasan sin espera
    for (let i = 1; i <= 8; i++) {
      const slot = await acquireOmniVideoSlot({
        postId: `p_${i}`,
        useFirestore: false,
        configOverride,
        nowFn,
        sleepFn,
      });
      expect(slot.allowed).toBe(true);
      expect(slot.waitedMs).toBe(0);
      expect(slot.rpmCount).toBe(i);
      fakeNow += 1_000;
    }

    expect(sleeps).toHaveLength(0);

    // La 9ª debe esperar hasta que venza el 1° timestamp de la ventana de 62s
    const slot9 = await acquireOmniVideoSlot({
      postId: 'p_9',
      useFirestore: false,
      configOverride,
      nowFn,
      sleepFn,
    });

    expect(slot9.allowed).toBe(true);
    expect(sleeps.length).toBe(1);
    expect(slot9.waitedMs).toBeGreaterThan(50_000);
    expect(slot9.rpmCount).toBeLessThanOrEqual(8);
  });

  it('controla ráfagas concurrentes de 12 solicitudes sin exceder jamás 8 por ventana móvil', async () => {
    let fakeNow = Date.UTC(2026, 11, 31, 20, 0, 0);
    const grantedTimestamps: number[] = [];

    const nowFn = () => fakeNow;
    const sleepFn = async (ms: number) => {
      fakeNow += ms;
    };

    const configOverride = {
      maxRpm: 8,
      windowMs: 62_000,
      maxRpd: 40,
      maxQueueWaitMs: 180_000,
    };

    const results = await Promise.all(
      Array.from({ length: 12 }, (_, idx) =>
        acquireOmniVideoSlot({
          postId: `burst_${idx + 1}`,
          useFirestore: false,
          configOverride,
          nowFn,
          sleepFn,
        }).then((res) => {
          if (res.allowed) grantedTimestamps.push(fakeNow);
          return res;
        })
      )
    );

    expect(results.every((r) => r.allowed)).toBe(true);
    // Verificar que en cualquier ventana de 60s nunca haya más de 8 timestamps
    for (const ts of grantedTimestamps) {
      const inWindow = grantedTimestamps.filter((t) => t >= ts && t < ts + 60_000);
      expect(inWindow.length).toBeLessThanOrEqual(8);
    }
  });

  it('devuelve queue_timeout si la espera excede maxQueueWaitMs', async () => {
    const fakeNow = Date.UTC(2026, 11, 31, 20, 0, 0);
    const configOverride = {
      maxRpm: 2,
      windowMs: 62_000,
      maxRpd: 40,
      maxQueueWaitMs: 5_000,
    };

    await acquireOmniVideoSlot({ useFirestore: false, configOverride, nowFn: () => fakeNow });
    await acquireOmniVideoSlot({ useFirestore: false, configOverride, nowFn: () => fakeNow });

    const blocked = await acquireOmniVideoSlot({
      useFirestore: false,
      configOverride,
      nowFn: () => fakeNow,
      sleepFn: async () => {},
    });

    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe('queue_timeout');
  });

  it('bloquea al alcanzar el tope diario (RPD) y se reinicia al cambiar el día Pacific (UTC-8)', async () => {
    // 2026-12-31 23:55 hora Pacífico = 2027-01-01 07:55 UTC
    let fakeNow = Date.UTC(2027, 0, 1, 7, 55, 0);
    const configOverride = {
      maxRpm: 8,
      windowMs: 62_000,
      maxRpd: 3,
      maxQueueWaitMs: 120_000,
    };

    for (let i = 1; i <= 3; i++) {
      const res = await acquireOmniVideoSlot({
        useFirestore: false,
        configOverride,
        nowFn: () => fakeNow,
      });
      expect(res.allowed).toBe(true);
      expect(res.dayKey).toBe('2026-12-31');
    }

    const blocked = await acquireOmniVideoSlot({
      useFirestore: false,
      configOverride,
      nowFn: () => fakeNow,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe('daily_limit');

    // Avanzar 10 minutos -> medianoche superada en Pacific (2027-01-01 00:05 PST)
    fakeNow += 10 * 60 * 1000;
    expect(getGoogleQuotaDayKey(fakeNow)).toBe('2027-01-01');

    const nextDaySlot = await acquireOmniVideoSlot({
      useFirestore: false,
      configOverride,
      nowFn: () => fakeNow,
    });
    expect(nextDaySlot.allowed).toBe(true);
    expect(nextDaySlot.dailyCount).toBe(1);
    expect(nextDaySlot.dayKey).toBe('2027-01-01');
  });

  it('marca cuota diaria agotada externamente y bloquea siguientes solicitudes del mismo día', async () => {
    const fakeNow = Date.UTC(2026, 11, 31, 20, 0, 0);
    await markOmniDailyQuotaExhausted({
      errorMessage: 'Quota exceeded for metric requests_per_day',
      useFirestore: false,
      nowMs: fakeNow,
    });

    const slot = await acquireOmniVideoSlot({
      useFirestore: false,
      nowFn: () => fakeNow,
    });

    expect(slot.allowed).toBe(false);
    expect(slot.reason).toBe('daily_limit');
  });

  it('clasifica correctamente errores 402, 429 RPM, 429 RPD, 503 y 400', () => {
    expect(classifyGeminiVideoError(402, 'Payment Required')).toBe('billing_depleted');
    expect(classifyGeminiVideoError(429, 'Quota exceeded: GenerateRequestsPerDay')).toBe('daily_quota');
    expect(classifyGeminiVideoError(429, 'Resource exhausted: rate limit per minute')).toBe('rate_limit_rpm');
    expect(classifyGeminiVideoError(503, 'Service unavailable')).toBe('transient');
    expect(classifyGeminiVideoError(400, 'Invalid argument')).toBe('fatal');
    expect(classifyGeminiVideoError(404, 'Model not found')).toBe('fatal');
  });

  it('parsea Retry-After en segundos respetando límites seguros', () => {
    expect(parseRetryAfterMs('12')).toBe(12_000);
    expect(parseRetryAfterMs('1')).toBe(2_000);
    expect(parseRetryAfterMs('120')).toBe(65_000);
    expect(parseRetryAfterMs(null)).toBeNull();
  });
});

describe('createGeminiOmniInteractionWithRetry', () => {
  beforeEach(() => {
    __resetVideoRateLimiterForTests();
  });

  it('reintenta ante 429 RPM respetando Retry-After y completa con éxito en el 2° intento', async () => {
    const sleeps: number[] = [];
    const notifyQuotaAlertFn = vi.fn(async () => true);
    let callCount = 0;

    const mockFetch = vi.fn(async () => {
      callCount++;
      if (callCount === 1) {
        return new Response(
          JSON.stringify({ error: { message: 'Rate limit exceeded per minute (RPM)' } }),
          { status: 429, headers: { 'retry-after': '10' } }
        );
      }
      return new Response(JSON.stringify({ id: 'inter_ok_123', status: 'completed' }), { status: 200 });
    }) as unknown as typeof fetch;

    const result = await createGeminiOmniInteractionWithRetry({
      apiKey: 'single-test-key',
      cleanPrompt: 'Cinematic coffee pour vertical video',
      durationSec: 8,
      postId: 'post_retry_ok',
      userId: 'user_1',
      fetchFn: mockFetch,
      sleepFn: async (ms) => {
        sleeps.push(ms);
      },
      acquireSlotFn: async () => ({
        allowed: true,
        dailyCount: callCount + 1,
        maxRpd: 40,
        rpmCount: 1,
        maxRpm: 8,
        waitedMs: 0,
        dayKey: '2026-12-31',
      }),
      notifyQuotaAlertFn,
    });

    expect(result.id).toBe('inter_ok_123');
    expect(callCount).toBe(2);
    expect(sleeps).toHaveLength(1);
    expect(sleeps[0]).toBeGreaterThanOrEqual(10_000);
    expect(notifyQuotaAlertFn).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'rpm_throttled' })
    );
  });

  it('no reintenta ante 429 de límite diario (RPD) y marca cuota diaria agotada', async () => {
    const markDailyExhaustedFn = vi.fn(async () => {});
    const sleepFn = vi.fn(async () => {});
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({ error: { message: 'Quota exceeded for GenerateRequestsPerDay' } }),
        { status: 429 }
      )
    ) as unknown as typeof fetch;

    await expect(
      createGeminiOmniInteractionWithRetry({
        apiKey: 'single-test-key',
        cleanPrompt: 'Prompt test',
        durationSec: 8,
        postId: 'post_rpd',
        userId: 'user_1',
        fetchFn: mockFetch,
        sleepFn,
        acquireSlotFn: async () => ({
          allowed: true,
          dailyCount: 40,
          maxRpd: 40,
          rpmCount: 1,
          maxRpm: 8,
          waitedMs: 0,
          dayKey: '2026-12-31',
        }),
        markDailyExhaustedFn,
      })
    ).rejects.toThrow(/HTTP 429/);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(sleepFn).not.toHaveBeenCalled();
    expect(markDailyExhaustedFn).toHaveBeenCalledTimes(1);
  });

  it('no reintenta ante 400 BadRequest para no desperdiciar cuota RPM/RPD', async () => {
    const sleepFn = vi.fn(async () => {});
    const mockFetch = vi.fn(async () =>
      new Response(JSON.stringify({ error: { message: 'Invalid request payload' } }), { status: 400 })
    ) as unknown as typeof fetch;

    await expect(
      createGeminiOmniInteractionWithRetry({
        apiKey: 'single-test-key',
        cleanPrompt: 'Prompt bad',
        durationSec: 8,
        postId: 'post_400',
        userId: 'user_1',
        fetchFn: mockFetch,
        sleepFn,
        acquireSlotFn: async () => ({
          allowed: true,
          dailyCount: 1,
          maxRpd: 40,
          rpmCount: 1,
          maxRpm: 8,
          waitedMs: 0,
          dayKey: '2026-12-31',
        }),
      })
    ).rejects.toThrow(/HTTP 400/);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(sleepFn).not.toHaveBeenCalled();
  });

  it('dispara alerta al admin y corta sin llamar a Google si el tope diario interno está lleno', async () => {
    const mockFetch = vi.fn() as unknown as typeof fetch;
    const notifyQuotaAlertFn = vi.fn(async () => true);

    await expect(
      createGeminiOmniInteractionWithRetry({
        apiKey: 'single-test-key',
        cleanPrompt: 'Prompt blocked',
        durationSec: 8,
        postId: 'post_blocked',
        userId: 'user_1',
        fetchFn: mockFetch,
        notifyQuotaAlertFn,
        acquireSlotFn: async () => ({
          allowed: false,
          reason: 'daily_limit',
          dailyCount: 40,
          maxRpd: 40,
          rpmCount: 2,
          maxRpm: 8,
          waitedMs: 0,
          dayKey: '2026-12-31',
        }),
      })
    ).rejects.toThrow(/Límite diario de Gemini Omni alcanzado/);

    expect(mockFetch).not.toHaveBeenCalled();
    expect(notifyQuotaAlertFn).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'daily_exhausted', dailyCount: 40, maxRpd: 40 })
    );
  });
});
