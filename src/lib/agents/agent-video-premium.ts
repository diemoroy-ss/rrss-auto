import { generateFreeText, notifyAdminBillingAlert } from '../gemini-free';
import { adminDb, adminStorage } from '../firebase-admin';
import { getAiPlanLimitAdmin, getVideoQuotaUsageAdmin, isAdminAdmin } from '../quota-admin';
import {
  acquireOmniVideoSlot,
  classifyGeminiVideoError,
  markOmniDailyQuotaExhausted,
  notifyAdminVideoQuotaAlert,
  parseRetryAfterMs,
} from '../video-rate-limiter';

const OMNI_MODEL_NAME = 'gemini-omni-1.2-flash';
const MAX_OMNI_CREATE_ATTEMPTS = 3; // 1 intento inicial + hasta 2 reintentos ante 429 RPM o 503 transitorio

export interface CreateOmniInteractionOptions {
  apiKey: string;
  cleanPrompt: string;
  durationSec: number;
  postId: string;
  userId: string;
  fetchFn?: typeof fetch;
  sleepFn?: (ms: number) => Promise<void>;
  acquireSlotFn?: typeof acquireOmniVideoSlot;
  markDailyExhaustedFn?: typeof markOmniDailyQuotaExhausted;
  notifyQuotaAlertFn?: typeof notifyAdminVideoQuotaAlert;
}

export async function createGeminiOmniInteractionWithRetry(
  options: CreateOmniInteractionOptions
): Promise<any> {
  const {
    apiKey,
    cleanPrompt,
    durationSec,
    postId,
    userId,
    fetchFn = fetch,
    sleepFn = (ms: number) => new Promise((r) => setTimeout(r, ms)),
    acquireSlotFn = acquireOmniVideoSlot,
    markDailyExhaustedFn = markOmniDailyQuotaExhausted,
    notifyQuotaAlertFn = notifyAdminVideoQuotaAlert,
  } = options;

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_OMNI_CREATE_ATTEMPTS; attempt++) {
    const slot = await acquireSlotFn({ postId, userId });

    if (!slot.allowed) {
      if (slot.reason === 'daily_limit') {
        void notifyQuotaAlertFn({
          level: 'daily_exhausted',
          dailyCount: slot.dailyCount,
          maxRpd: slot.maxRpd,
          rpmCount: slot.rpmCount,
          maxRpm: slot.maxRpm,
          dayKey: slot.dayKey,
          detail: `Límite diario interno alcanzado (${slot.dailyCount}/${slot.maxRpd}). Redirigiendo a FFmpeg + Edge TTS.`,
          postId,
          userId,
        });
        throw new Error(
          `Límite diario de Gemini Omni alcanzado (${slot.dailyCount}/${slot.maxRpd}). Usando motor FFmpeg + Edge TTS.`
        );
      }

      throw new Error(
        `Cola de tasa RPM de Gemini Omni saturada (${slot.rpmCount}/${slot.maxRpm}, espera ${Math.round(slot.waitedMs / 1000)}s). Usando motor FFmpeg + Edge TTS.`
      );
    }

    console.log(
      `[AgentVideoPremium] 🎬 Llamando a ${OMNI_MODEL_NAME} (intento ${attempt}/${MAX_OMNI_CREATE_ATTEMPTS}, ` +
        `RPM ${slot.rpmCount}/${slot.maxRpm}, RPD ${slot.dailyCount}/${slot.maxRpd}, ${durationSec}s, 9:16)...`
    );

    const createRes = await fetchFn(
      `https://generativelanguage.googleapis.com/v1beta/interactions?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: OMNI_MODEL_NAME,
          input: cleanPrompt,
          generation_config: {
            video_config: { task: 'text_to_video' },
          },
          response_format: {
            type: 'video',
            aspect_ratio: '9:16',
            duration: `${durationSec}s`,
            resolution: '720p',
          },
        }),
      }
    );

    const createRaw = await createRes.text();
    let interaction: any = null;
    try {
      interaction = JSON.parse(createRaw);
    } catch {
      if (createRes.ok) {
        throw new Error(
          `Respuesta inválida de Gemini Interactions API (HTTP ${createRes.status}): ${createRaw.slice(0, 200)}`
        );
      }
    }

    if (createRes.ok && interaction) {
      return interaction;
    }

    const errMsg = interaction?.error?.message || createRaw.slice(0, 300) || `HTTP ${createRes.status}`;
    const errKind = classifyGeminiVideoError(createRes.status, errMsg);
    lastError = new Error(`Error HTTP ${createRes.status} en Gemini Omni Interactions API: ${errMsg}`);

    if (errKind === 'billing_depleted') {
      void notifyAdminBillingAlert({
        taskKey: 'video_omni',
        modelName: OMNI_MODEL_NAME,
        errorMessage: errMsg,
      });
      throw lastError;
    }

    if (errKind === 'daily_quota') {
      await markDailyExhaustedFn({
        errorMessage: errMsg,
        postId,
        userId,
      });
      throw lastError;
    }

    if ((errKind === 'rate_limit_rpm' || errKind === 'transient') && attempt < MAX_OMNI_CREATE_ATTEMPTS) {
      if (errKind === 'rate_limit_rpm') {
        void notifyQuotaAlertFn({
          level: 'rpm_throttled',
          dailyCount: slot.dailyCount,
          maxRpd: slot.maxRpd,
          rpmCount: slot.rpmCount,
          maxRpm: slot.maxRpm,
          dayKey: slot.dayKey,
          detail: `HTTP ${createRes.status} (${errMsg}) en intento ${attempt}/${MAX_OMNI_CREATE_ATTEMPTS}`,
          postId,
          userId,
        });
      }

      const retryAfterMs = parseRetryAfterMs(createRes.headers?.get?.('retry-after'));
      const baseBackoffMs = attempt === 1 ? 15_000 : 25_000;
      const waitMs = (retryAfterMs ?? baseBackoffMs) + Math.floor(Math.random() * 1_500);
      console.warn(
        `[AgentVideoPremium] ⏳ ${errKind} (HTTP ${createRes.status}) en intento ${attempt}/${MAX_OMNI_CREATE_ATTEMPTS}. ` +
          `Esperando ${Math.ceil(waitMs / 1000)}s antes de reintentar...`
      );
      await sleepFn(waitMs);
      continue;
    }

    // Errores 400 / 401 / 403 / 404 u otros fatales: no reintentar para no desperdiciar cuota RPM/RPD
    throw lastError;
  }

  throw lastError || new Error('Gemini Omni no respondió tras los reintentos configurados.');
}

async function generateVideoWithGeminiOmni(params: {
  prompt: string;
  userId: string;
  postId: string;
  durationSeconds?: number;
  hookTitle?: string;
  script?: string;
  logoUrl?: string;
  website?: string;
  whatsapp?: string;
  includeBrandFooter?: boolean;
}): Promise<string> {
  const apiKey = process.env.GOOGLE_GENAI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GOOGLE_GENAI_API_KEY no está configurada.');
  }

  const cleanPrompt = params.prompt.replace(/--ar\s+\d+:\d+/gi, '').trim();
  const durationSec = Math.max(3, Math.min(15, Math.round(params.durationSeconds || 8)));

  const interaction = await createGeminiOmniInteractionWithRetry({
    apiKey,
    cleanPrompt,
    durationSec,
    postId: params.postId,
    userId: params.userId,
  });

  const interactionId = interaction?.id;
  let current = interaction;

  // Polling si la interacciÃ³n es asÃ­ncrona
  const maxWaitMs = 180_000;
  const pollIntervalMs = 5_000;
  const startedAt = Date.now();

  while (
    interactionId &&
    current?.status &&
    !['completed', 'succeeded', 'done', 'failed', 'cancelled'].includes(String(current.status).toLowerCase()) &&
    Date.now() - startedAt < maxWaitMs
  ) {
    await new Promise((r) => setTimeout(r, pollIntervalMs));
    const pollRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/interactions/${encodeURIComponent(interactionId)}?key=${encodeURIComponent(apiKey)}`
    );
    if (pollRes.ok) {
      current = await pollRes.json();
    }
  }

  if (['failed', 'cancelled'].includes(String(current?.status || '').toLowerCase())) {
    throw new Error(`Gemini Omni fallÃ³: ${current?.error?.message || JSON.stringify(current?.error || current)}`);
  }

  // Extraer el video (desde steps[].content[] o outputs[], base64 inline o URI descargable)
  const candidateContainers: any[] = [
    ...(Array.isArray(current?.steps) ? current.steps : []),
    ...(Array.isArray(current?.outputs) ? current.outputs : []),
  ];
  let videoBuffer: Buffer | null = null;
  let mimeType = 'video/mp4';

  for (const out of candidateContainers) {
    const parts = Array.isArray(out?.content)
      ? out.content
      : Array.isArray(out?.parts)
      ? out.parts
      : [out];
    for (const part of parts) {
      const b64 = part?.data || part?.inlineData?.data || part?.inline_data?.data;
      const partMime = part?.mime_type || part?.mimeType || part?.inlineData?.mimeType || part?.inline_data?.mime_type || '';
      const uri = part?.uri || part?.fileData?.fileUri || part?.file_data?.file_uri || part?.video?.uri;

      if (b64 && (partMime.includes('video') || part?.type === 'video')) {
        videoBuffer = Buffer.from(b64, 'base64');
        if (partMime) mimeType = partMime;
        break;
      }
      if (uri) {
        const dlUrl = uri.includes('key=') ? uri : `${uri}${uri.includes('?') ? '&' : '?'}key=${encodeURIComponent(apiKey)}`;
        const dlRes = await fetch(dlUrl);
        if (dlRes.ok) {
          videoBuffer = Buffer.from(await dlRes.arrayBuffer());
          mimeType = dlRes.headers.get('content-type') || 'video/mp4';
          break;
        }
      }
    }
    if (videoBuffer) break;
  }

  if (!videoBuffer || videoBuffer.length < 1000) {
    throw new Error(`Gemini Omni completó pero no devolvió archivo de video descargable.`);
  }

  // Enriquecer el video de Gemini Omni con titular superior, subtítulos dinámicos y voz en off (FFmpeg + Edge TTS)
  if (params.hookTitle || params.script) {
    try {
      const { enhanceVideoBufferWithTextAndSubtitles } = await import('../video-ffmpeg-builder');
      videoBuffer = await enhanceVideoBufferWithTextAndSubtitles({
        videoBuffer,
        postId: params.postId,
        hookTitle: params.hookTitle,
        script: params.script || params.hookTitle || '',
        logoUrl: params.logoUrl,
        website: params.website,
        whatsapp: params.whatsapp,
        includeBrandFooter: params.includeBrandFooter,
      });
      mimeType = 'video/mp4';
      console.log(`[AgentVideoPremium] ✨ Video de Gemini Omni enriquecido con titular, subtítulos y voz en off.`);
    } catch (enhErr: any) {
      console.warn(`[AgentVideoPremium] ⚠️ No se pudieron agregar subtítulos al video Omni, subiendo original:`, enhErr?.message || enhErr);
    }
  }

  if (!adminStorage) {
    throw new Error('Firebase Admin Storage no disponible para guardar el video.');
  }

  const bucket = adminStorage.bucket();
  const filePath = `videos/${params.userId}/${params.postId}_${Date.now()}.mp4`;
  const file = bucket.file(filePath);
  await file.save(videoBuffer, {
    metadata: { contentType: mimeType },
    public: true,
  });

  const publicUrl = `https://storage.googleapis.com/${bucket.name}/${filePath}`;
  console.log(`[AgentVideoPremium] âœ… Video generado con gemini-omni-1.2-flash y guardado en Storage: ${publicUrl}`);
  return publicUrl;
}

export interface PremiumVideoAgentParams {
  postId: string;
  idea: string;
  rubro?: string;
  businessDescription?: string;
  userId?: string;
  logoUrl?: string;
  businessName?: string;
  showWatermark?: boolean;
  /** URL de imagen base para animaciÃ³n Image-to-Video */
  imageUrl?: string;
  /** Prompt cinematogrÃ¡fico directo (desde la biblioteca de prompts) */
  promptOverride?: string;
  /** Nombre o ID del estilo de movimiento (ej: cinematic_slow_push_in) */
  motionStyle?: string;
  /** Guión / copy distinto al titular para la voz en off y subtítulos */
  voiceScript?: string;
  /** Datos de pie de marca opcionales debajo de los subtítulos */
  website?: string;
  whatsapp?: string;
  includeBrandFooter?: boolean;
  /** Motor de video: 'auto' (Omni si hay cuota, luego FFmpeg), 'omni' (Gemini Omni), 'ffmpeg' (FFmpeg + Edge TTS) */
  videoEngine?: 'auto' | 'omni' | 'ffmpeg';
  /** @deprecated Remotion descartado; se mantiene solo por compatibilidad de tipos */
  renderMode?: 'raw' | 'remotion';
}

export async function generatePremiumVideoWithAgent(params: PremiumVideoAgentParams): Promise<string> {
  const { 
    postId, 
    idea, 
    rubro = 'General', 
    businessDescription = '', 
    userId = 'system', 
    logoUrl = '', 
    businessName = '', 
    imageUrl,
    promptOverride,
    motionStyle = 'cinematic_slow_push_in',
    voiceScript,
    website = '',
    whatsapp = '',
    includeBrandFooter = false,
    videoEngine = 'auto',
  } = params;

  console.log(`[AgentVideoPremium] Iniciando generaciÃ³n para post: ${postId} (Motor: ${videoEngine}, Image2Video: ${!!imageUrl})`);

  // 1. Resolver el prompt cinematogrÃ¡fico
  let optimizedPrompt = promptOverride?.trim() || '';

  if (!optimizedPrompt) {
    const sysInstruction = `Eres un experto director de cinematografÃ­a publicitaria.
Tu trabajo es tomar la idea base del usuario y convertirla en un prompt descriptivo, visual y detallado en INGLÃ‰S para generar un video corto promocional de alta calidad de MÃXIMO 10 SEGUNDOS de duraciÃ³n en formato vertical 9:16 (vertical mobile format / TikTok/Reels ratio).
Debes detallar la iluminaciÃ³n, el movimiento de cÃ¡mara, la acciÃ³n principal y la atmÃ³sfera pensando en un encuadre vertical dinÃ¡mico de corta duraciÃ³n (mÃ¡ximo 10s).
El video no tendrÃ¡ texto, debe ser puro impacto visual para el rubro: ${rubro}.
DescripciÃ³n del negocio: ${businessDescription}.
No devuelvas NADA MÃS que el prompt en inglÃ©s. Ni saludos ni comillas.
IMPORTANTE: Finaliza SIEMPRE tu prompt con el texto exacto --ar 9:16`;

    try {
      optimizedPrompt = await generateFreeText(idea || 'Video promocional publicitario', sysInstruction, true);
      optimizedPrompt = optimizedPrompt.trim().replace(/^["']|["']$/g, '');
    } catch (err) {
      console.warn('[AgentVideoPremium] Error generando prompt con agentes, aplicando fallback directo:', err);
      optimizedPrompt = `Cinematic vertical 9:16 commercial shot for a business in the ${rubro} industry. Professional lighting, ultra-clean commercial grading, high quality, photorealistic, shallow depth of field. Maximum 10 seconds duration --ar 9:16`;
    }
  }

  console.log(`[AgentVideoPremium] Prompt de video final:`, optimizedPrompt);

  const runFfmpeg = async () => {
    const { generateReelWithFfmpeg } = await import('../video-ffmpeg-builder');
    return await generateReelWithFfmpeg({
      postId,
      userId,
      script: idea || businessName || rubro,
      rubro,
      businessName,
      baseImageUrl: imageUrl,
      logoUrl,
    });
  };

  // 2A. Si el usuario eligiÃ³ explÃ­citamente 'ffmpeg' o VIDEO_ENGINE=ffmpeg, ir directo a FFmpeg + Edge TTS
  if (videoEngine === 'ffmpeg' || (process.env.VIDEO_ENGINE || '').toLowerCase() === 'ffmpeg') {
    return await runFfmpeg();
  }

  // 2B. En modo 'auto' (planificaciÃ³n por defecto): verificar cuota de video premium del plan.
  //     Si aÃºn tiene cuota -> intentar Gemini Omni primero. Si agotÃ³ la cuota -> ir directo a FFmpeg + Edge TTS.
  let hasPremiumQuota = true;
  if (videoEngine === 'auto' && userId && userId !== 'system' && adminDb) {
    try {
      const userSnap = await adminDb.collection('users').doc(userId).get();
      const userData = userSnap.exists ? userSnap.data() : null;
      const userPlan = userData?.plan || 'free';
      const userEmail = userData?.email || '';
      if (!isAdminAdmin(userEmail)) {
        const [limit, used] = await Promise.all([
          getAiPlanLimitAdmin(userPlan, 'video', userEmail),
          getVideoQuotaUsageAdmin(userId),
        ]);
        if (used >= limit) {
          hasPremiumQuota = false;
          console.log(`[AgentVideoPremium] Cuota de video premium alcanzada (${used}/${limit}) para ${userId}. Generando con motor FFmpeg + Edge TTS.`);
        }
      }
    } catch (quotaErr) {
      console.warn('[AgentVideoPremium] No se pudo verificar cuota premium, continuando con Omni:', quotaErr);
    }
  }

  if (!hasPremiumQuota) {
    return await runFfmpeg();
  }

  // 2C. Intentar generaciÃ³n Premium con Gemini Omni 1.2 Flash (Interactions API)
  try {
    const omniVideoUrl = await generateVideoWithGeminiOmni({
      prompt: optimizedPrompt,
      userId,
      postId,
      durationSeconds: 8,
      hookTitle: idea,
      script: voiceScript || idea,
      logoUrl,
      website,
      whatsapp,
      includeBrandFooter,
    });
    if (omniVideoUrl) {
      return omniVideoUrl;
    }
  } catch (omniErr: any) {
    console.warn(`[AgentVideoPremium] âš ï¸ Gemini Omni 1.2 Flash fallÃ³ (${omniErr?.message || omniErr}). Pasando a motor FFmpeg + Edge TTS...`);
  }

  // 2D. Fallback automÃ¡tico a FFmpeg + Edge TTS (nunca Remotion)
  return await runFfmpeg();
}
