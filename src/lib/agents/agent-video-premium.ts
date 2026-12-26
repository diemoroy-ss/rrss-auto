import { generateFreeText } from '../gemini-free';
import { adminStorage } from '../firebase-admin';

async function generateVideoWithGeminiOmni(params: {
  prompt: string;
  userId: string;
  postId: string;
  durationSeconds?: number;
}): Promise<string> {
  const apiKey = process.env.GOOGLE_GENAI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GOOGLE_GENAI_API_KEY no está configurada.');
  }

  const cleanPrompt = params.prompt.replace(/--ar\s+\d+:\d+/gi, '').trim();
  const durationSec = Math.max(3, Math.min(15, Math.round(params.durationSeconds || 8)));

  console.log(`[AgentVideoPremium] 🎬 Iniciando generación directa con gemini-omni-1.2-flash (Interactions API, ${durationSec}s, 9:16)...`);

  const createRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/interactions?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gemini-omni-1.2-flash',
        input: cleanPrompt,
        generation_config: {
          video_config: { task: 'text_to_video' },
        },
        response_format: {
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
    throw new Error(`Respuesta inválida de Gemini Interactions API (HTTP ${createRes.status}): ${createRaw.slice(0, 200)}`);
  }

  if (!createRes.ok) {
    const errMsg = interaction?.error?.message || createRaw.slice(0, 300);
    throw new Error(`Error HTTP ${createRes.status} en Gemini Omni Interactions API: ${errMsg}`);
  }

  const interactionId = interaction?.id;
  let current = interaction;

  // Polling si la interacción es asíncrona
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
    throw new Error(`Gemini Omni falló: ${current?.error?.message || JSON.stringify(current?.error || current)}`);
  }

  // Extraer el video (base64 inline o URI descargable)
  const outputs: any[] = Array.isArray(current?.outputs) ? current.outputs : [];
  let videoBuffer: Buffer | null = null;
  let mimeType = 'video/mp4';

  for (const out of outputs) {
    const parts = Array.isArray(out?.parts) ? out.parts : [out];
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
  console.log(`[AgentVideoPremium] ✅ Video generado con gemini-omni-1.2-flash y guardado en Storage: ${publicUrl}`);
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
  /** URL de imagen base para animación Image-to-Video */
  imageUrl?: string;
  /** Prompt cinematográfico directo (desde la biblioteca de prompts) */
  promptOverride?: string;
  /** Nombre o ID del estilo de movimiento (ej: cinematic_slow_push_in) */
  motionStyle?: string;
  /** 'raw': devuelve video puro de n8n; 'remotion': compone subtítulos y logo por encima */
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
    showWatermark = false,
    imageUrl,
    promptOverride,
    motionStyle = 'cinematic_slow_push_in',
    renderMode = 'raw'
  } = params;

  console.log(`[AgentVideoPremium] Iniciando generación para post: ${postId} (Modo: ${renderMode}, Image2Video: ${!!imageUrl})`);

  // 1. Resolver el prompt cinematográfico
  let optimizedPrompt = promptOverride?.trim() || '';

  if (!optimizedPrompt) {
    const sysInstruction = `Eres un experto director de cinematografía publicitaria.
Tu trabajo es tomar la idea base del usuario y convertirla en un prompt descriptivo, visual y detallado en INGLÉS para generar un video corto promocional de alta calidad de MÁXIMO 10 SEGUNDOS de duración en formato vertical 9:16 (vertical mobile format / TikTok/Reels ratio).
Debes detallar la iluminación, el movimiento de cámara, la acción principal y la atmósfera pensando en un encuadre vertical dinámico de corta duración (máximo 10s).
El video no tendrá texto, debe ser puro impacto visual para el rubro: ${rubro}.
Descripción del negocio: ${businessDescription}.
No devuelvas NADA MÁS que el prompt en inglés. Ni saludos ni comillas.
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

  // 2A. Si VIDEO_ENGINE=ffmpeg, usar el motor local FFmpeg + Edge TTS directamente (sin Gemini, sin límite de 10s)
  if ((process.env.VIDEO_ENGINE || '').toLowerCase() === 'ffmpeg') {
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
  }

  // 2B. Intentar generación directa con Gemini Omni 1.2 Flash (Interactions API) sin depender de n8n
  try {
    const omniVideoUrl = await generateVideoWithGeminiOmni({
      prompt: optimizedPrompt,
      userId,
      postId,
      durationSeconds: 8,
    });
    if (omniVideoUrl) {
      return omniVideoUrl;
    }
  } catch (omniErr: any) {
    console.warn(`[AgentVideoPremium] ⚠️ Gemini Omni 1.2 Flash falló (${omniErr?.message || omniErr}). Intentando fallback local FFmpeg + Edge TTS...`);
  }

  // 2C. Fallback local gratuito con FFmpeg + Edge TTS + clips de referencia / imagen animada
  try {
    const { generateReelWithFfmpeg } = await import('../video-ffmpeg-builder');
    const localVideoUrl = await generateReelWithFfmpeg({
      postId,
      userId,
      script: idea || businessName || rubro,
      rubro,
      businessName,
      baseImageUrl: imageUrl,
      logoUrl,
    });
    if (localVideoUrl) {
      return localVideoUrl;
    }
  } catch (ffmpegErr: any) {
    console.warn(`[AgentVideoPremium] ⚠️ Fallback FFmpeg + Edge TTS falló (${ffmpegErr?.message || ffmpegErr}). Intentando webhook n8n...`);
  }

  // 2D. Último respaldo: Determinar webhooks (en n8n el flujo activo y verificado es video-premium)
  const startWebhookUrl = process.env.NEXT_PUBLIC_N8N_VIDEO_PREMIUM_URL || 
    'https://n8n.santisoft.cl/webhook/video-premium';

  const statusWebhookUrl = process.env.NEXT_PUBLIC_N8N_VIDEO_PREMIUM_STATUS_URL || 
    'https://n8n.santisoft.cl/webhook/video-premium-status';

  let jobId = '';

  try {
    const payload: Record<string, any> = {
      postId,
      prompt: optimizedPrompt,
      rubro,
      businessName,
      aspectRatio: '9:16',
      ratio: '9:16',
      orientation: 'portrait',
      dimension: '1080x1920',
      motionStyle,
      renderMode,
      duration: 10,
      durationSeconds: 10,
      maxDuration: 10,
      seconds: 10
    };

    if (imageUrl) {
      payload.imageUrl = imageUrl;
      payload.baseImageUrl = imageUrl;
    }

    const startRes = await fetch(startWebhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!startRes.ok) {
      throw new Error(`Error HTTP iniciando video en n8n: ${startRes.status}`);
    }

    const startData = await startRes.json();

    // Si n8n generó y entregó el video de inmediato (ej: Cloudinary)
    if (startData.videoUrl || startData.url) {
      const directVideoUrl = startData.videoUrl || startData.url;
      console.log(`[AgentVideoPremium] ✅ Video recibido directamente de n8n: ${directVideoUrl}`);

      if (renderMode === 'remotion') {
        try {
          const { generateVideoPoCComposition } = await import('../video-poc-service');
          const composition = await generateVideoPoCComposition({
            topic: idea || businessName || rubro,
            rubro,
            style: 'vibrante',
            skipImages: true
          });

          const { renderAndUploadReel } = await import('../video-renderer');
          const finalCompositedUrl = await renderAndUploadReel({
            id: postId,
            bgVideoUrl: directVideoUrl,
            scenes: composition.scenes,
            audioScript: composition.audioScript,
            showWatermark: showWatermark,
            logoUrl: logoUrl,
            businessName: businessName
          }, userId, postId);

          return finalCompositedUrl;
        } catch (remotionErr: any) {
          console.warn('[AgentVideoPremium] Fallo al componer con Remotion, usando video directo:', remotionErr.message);
          return directVideoUrl;
        }
      }

      return directVideoUrl;
    }

    jobId = startData.jobId;

    if (!jobId) {
       console.warn('[AgentVideoPremium] n8n no devolvió un jobId explícito, usando postId como fallback.');
       jobId = postId;
    }
  } catch (err: any) {
    throw new Error(`Fallo al iniciar el webhook de video en n8n (${startWebhookUrl}): ${err.message}`);
  }

  console.log(`[AgentVideoPremium] Trabajo iniciado en n8n con jobId: ${jobId}. Iniciando polling en ${statusWebhookUrl}...`);

  // 3. Polling: Revisar el estado cada 10 segundos
  const MAX_POLLING_TIME_MS = 150000; // 2.5 minutos máximo
  const POLLING_INTERVAL_MS = 10000;  // 10 segundos
  const startTime = Date.now();

  while (Date.now() - startTime < MAX_POLLING_TIME_MS) {
    try {
      const statusRes = await fetch(`${statusWebhookUrl}?jobId=${encodeURIComponent(jobId)}`);
      if (statusRes.ok) {
        const statusData = await statusRes.json();
        
        if (statusData.status === 'done' && (statusData.videoUrl || statusData.url)) {
          const rawVideoUrl = statusData.videoUrl || statusData.url;
          console.log(`[AgentVideoPremium] ✅ Video recibido de n8n: ${rawVideoUrl}`);

          // Si el switch está en 'raw', persistimos el video en Firebase Storage de forma permanente
          if (renderMode === 'raw') {
            console.log(`[AgentVideoPremium] ⚡ Modo 'raw' activo: persistiendo video de n8n en Firebase Storage...`);
            try {
              const { persistRemoteVideoToStorage } = await import('../video-renderer');
              const permanentStorageUrl = await persistRemoteVideoToStorage(rawVideoUrl, userId, postId);
              return permanentStorageUrl;
            } catch (persistErr: any) {
              console.warn('[AgentVideoPremium] Fallo al persistir en Storage, usando URL cruda:', persistErr.message);
              return rawVideoUrl;
            }
          }

          // Si el switch está en 'remotion', componemos subtítulos dinámicos y logo
          console.log(`[AgentVideoPremium] ✨ Modo 'remotion' activo: componiendo subtítulos Hormozi y logo...`);
          
          try {
            const { generateVideoPoCComposition } = await import('../video-poc-service');
            const composition = await generateVideoPoCComposition({
              topic: idea || businessName || rubro,
              rubro,
              style: 'vibrante',
              skipImages: true
            });

            const { renderAndUploadReel } = await import('../video-renderer');
            const finalCompositedUrl = await renderAndUploadReel({
              id: postId,
              bgVideoUrl: rawVideoUrl,
              scenes: composition.scenes,
              audioScript: composition.audioScript,
              showWatermark: showWatermark,
              logoUrl: logoUrl,
              businessName: businessName
            }, userId, postId);

            console.log(`[AgentVideoPremium] 🚀 Video compuesto con Remotion finalizado: ${finalCompositedUrl}`);
            return finalCompositedUrl;
          } catch (remotionErr: any) {
            console.warn('[AgentVideoPremium] Fallo al componer con Remotion, usando video n8n directo:', remotionErr.message);
            return rawVideoUrl;
          }
        } else if (statusData.status === 'error') {
          throw new Error(statusData.message || 'n8n reportó un error durante la generación del video.');
        } else {
          console.log(`[AgentVideoPremium] Video en progreso (jobId: ${jobId}, progreso: ${statusData.progress || 'calculando'}%)...`);
        }
      }
    } catch (pollErr: any) {
      console.warn(`[AgentVideoPremium] Error consultando estado (jobId: ${jobId}):`, pollErr.message);
    }

    // Esperar antes del siguiente intento
    await new Promise(resolve => setTimeout(resolve, POLLING_INTERVAL_MS));
  }

  // Si salimos del bucle es porque se superó el timeout
  throw new Error(`Tiempo de espera agotado (${MAX_POLLING_TIME_MS/1000}s) esperando que n8n entregue el video.`);
}
