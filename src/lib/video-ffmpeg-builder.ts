import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { adminStorage } from './firebase-admin';

const execFileAsync = promisify(execFile);

export interface FfmpegReelParams {
  postId: string;
  userId?: string;
  script: string;
  rubro?: string;
  businessName?: string;
  baseImageUrl?: string;
  logoUrl?: string;
  website?: string;
  whatsapp?: string;
  includeBrandFooter?: boolean;
  voice?: string;
}

function slugifyRubro(rubro?: string): string {
  return (rubro || 'general')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'general';
}

function listFilesByExt(dirPath: string, exts: string[]): string[] {
  if (!fs.existsSync(dirPath)) return [];
  return fs
    .readdirSync(dirPath)
    .filter((f) => exts.some((ext) => f.toLowerCase().endsWith(ext)))
    .map((f) => path.join(dirPath, f));
}

function formatAssTime(seconds: number): string {
  const s = Math.max(0, seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  const cs = Math.floor((s - Math.floor(s)) * 100);
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function cleanTextForDisplay(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/#\S+/g, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeTextForSpanishSpeech(raw: string): string {
  return cleanTextForDisplay(raw)
    .replace(/\b24\s*\/\s*7\b/g, 'veinticuatro siete')
    .replace(/\b365\s*\/\s*24\b/g, 'todos los días del año')
    .replace(/\b100\s*%/g, 'cien por ciento')
    .replace(/(\d+)\s*%/g, '$1 por ciento')
    .replace(/\bm2\b|\bm²\b/gi, 'metros cuadrados')
    .replace(/\bhrs\.?\b|\bhs\.?\b/gi, 'horas')
    .replace(/\bkm\b/gi, 'kilómetros')
    .replace(/\bCLP\b/g, 'pesos')
    .replace(/\bN[°º]\s*/g, 'número ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildAssSubtitlesFromText(text: string, totalDurationSec: number): string {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks: string[] = [];
  const wordsPerChunk = 4;
  for (let i = 0; i < words.length; i += wordsPerChunk) {
    chunks.push(words.slice(i, i + wordsPerChunk).join(' '));
  }
  if (chunks.length === 0) chunks.push(' ');

  const safeDuration = Math.max(3, totalDurationSec);
  const sliceSec = safeDuration / chunks.length;

  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: ReelSub,Arial,68,&H00FFFFFF,&H0000FFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,5,2,2,80,80,340,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const events = chunks.map((chunk, idx) => {
    const start = formatAssTime(idx * sliceSec);
    const end = formatAssTime((idx + 1) * sliceSec);
    const escaped = chunk.replace(/[{}\\]/g, '');
    return `Dialogue: 0,${start},${end},ReelSub,,0,0,0,,${escaped}`;
  });

  return header + events.join('\n') + '\n';
}

async function getMediaDurationSeconds(filePath: string): Promise<number> {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]);
    const parsed = parseFloat(stdout.trim());
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 10;
  } catch {
    return 10;
  }
}

async function synthesizeEdgeTts(text: string, voice: string, outMp3Path: string): Promise<void> {
  const { MsEdgeTTS, OUTPUT_FORMAT } = await import('msedge-tts');
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(text);

  await new Promise<void>((resolve, reject) => {
    const writeStream = fs.createWriteStream(outMp3Path);
    audioStream.pipe(writeStream);
    audioStream.on('error', reject);
    writeStream.on('error', reject);
    writeStream.on('finish', () => resolve());
  });
}

async function downloadToFile(url: string, destPath: string): Promise<boolean> {
  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 100) return false;
    fs.writeFileSync(destPath, buf);
    return true;
  } catch {
    return false;
  }
}

function escapePathForFfmpegFilter(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
}

/**
 * Genera un Reel vertical 1080x1920 (9:16) 100% local con FFmpeg + Edge TTS + subtítulos .ass
 * usando clips de referencia por rubro (public/video-refs/<rubro>/) o animando la imagen base.
 * Sin límite de 10 segundos y costo $0.
 */
export async function generateReelWithFfmpeg(params: FfmpegReelParams): Promise<string> {
  const {
    postId,
    userId = 'system',
    script,
    rubro = 'general',
    baseImageUrl,
    logoUrl = '',
    website = '',
    whatsapp = '',
    includeBrandFooter = false,
    voice = process.env.EDGE_TTS_VOICE || 'es-CL-LorenzoNeural',
  } = params;

  const displayScript = cleanTextForDisplay(script || 'Descubre cómo podemos ayudarte hoy.');
  const speechScript = normalizeTextForSpanishSpeech(script || 'Descubre cómo podemos ayudarte hoy.');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `reel-${postId}-`));

  try {
    const voicePath = path.join(tmpDir, 'voice.mp3');
    const subsPath = path.join(tmpDir, 'subs.ass');
    const rawVideoPath = path.join(tmpDir, 'base_video.mp4');
    const finalVideoPath = path.join(tmpDir, 'final_reel.mp4');

    // 1. Generar voz con Edge TTS
    console.log(`[FfmpegReelBuilder] 🎙️ Generando voz Edge TTS (${voice}) para post ${postId}...`);
    await synthesizeEdgeTts(speechScript, voice, voicePath);
    const voiceDuration = await getMediaDurationSeconds(voicePath);
    const targetDuration = Math.max(5, Math.min(60, Math.ceil(voiceDuration + 0.8)));

    // 2. Generar subtítulos dinámicos .ass sincronizados + pie de marca opcional
    let assContent = buildAssSubtitlesFromText(displayScript, voiceDuration);
    const cleanWeb = (website || '').replace(/^https?:\/\//i, '').replace(/\/$/, '').replace(/[{}\\]/g, '').trim();
    const cleanWa = (whatsapp || '').replace(/[{}\\]/g, '').trim();
    const footerParts = [
      cleanWeb ? `${cleanWeb}` : '',
      cleanWa ? `WhatsApp: ${cleanWa}` : '',
    ].filter(Boolean);
    const footerText = includeBrandFooter && footerParts.length > 0 ? footerParts.join('  •  ') : '';

    if (includeBrandFooter && (footerText || logoUrl)) {
      const footerStyleLine = `Style: BrandFooter,Arial,34,&H00FFFFFF,&H00FFFFFF,&H00000000,&HC0000000,-1,0,0,0,100,100,0,0,3,12,0,2,60,60,115,1`;
      const footerEventLine = footerText
        ? `Dialogue: 2,0:00:00.00,${formatAssTime(targetDuration)},BrandFooter,,0,0,0,,${footerText}\n`
        : '';
      assContent = assContent
        .replace('Style: ReelSub,', `${footerStyleLine}\nStyle: ReelSub,`)
        .replace(',80,80,340,1', ',80,80,430,1')
        + footerEventLine;
    }
    fs.writeFileSync(subsPath, assContent, 'utf8');

    // 3. Buscar clips de referencia 9:16 por rubro (o carpeta general)
    const refsRoot = path.join(process.cwd(), 'public', 'video-refs');
    const rubroSlug = slugifyRubro(rubro);
    let refClips = listFilesByExt(path.join(refsRoot, rubroSlug), ['.mp4', '.mov', '.webm']);
    if (refClips.length === 0) {
      refClips = listFilesByExt(path.join(refsRoot, 'general'), ['.mp4', '.mov', '.webm']);
    }

    if (refClips.length > 0) {
      // Mezclar / encadenar clips de referencia hasta cubrir targetDuration
      const shuffled = [...refClips].sort(() => Math.random() - 0.5);
      const concatListPath = path.join(tmpDir, 'concat.txt');
      const normalizedClips: string[] = [];
      let accumulated = 0;
      let clipIdx = 0;

      while (accumulated < targetDuration && clipIdx < 12) {
        const srcClip = shuffled[clipIdx % shuffled.length];
        const normPath = path.join(tmpDir, `clip_${clipIdx}.mp4`);
        const clipLen = Math.min(5, Math.max(2, targetDuration - accumulated));
        await execFileAsync('ffmpeg', [
          '-y',
          '-i',
          srcClip,
          '-t',
          String(clipLen),
          '-vf',
          'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,format=yuv420p',
          '-an',
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '23',
          normPath,
        ]);
        normalizedClips.push(normPath);
        accumulated += clipLen;
        clipIdx++;
      }

      const concatTxt = normalizedClips
        .map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`)
        .join('\n');
      fs.writeFileSync(concatListPath, concatTxt, 'utf8');

      await execFileAsync('ffmpeg', [
        '-y',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        concatListPath,
        '-t',
        String(targetDuration),
        '-c',
        'copy',
        rawVideoPath,
      ]);
    } else if (baseImageUrl && baseImageUrl.startsWith('http')) {
      // Animar la imagen base con zoom suave (Ken Burns) 1080x1920
      const baseImgPath = path.join(tmpDir, 'base_img.jpg');
      const downloaded = await downloadToFile(baseImageUrl, baseImgPath);
      if (downloaded) {
        const totalFrames = targetDuration * 30;
        await execFileAsync('ffmpeg', [
          '-y',
          '-loop',
          '1',
          '-i',
          baseImgPath,
          '-vf',
          `scale=1280:2276:force_original_aspect_ratio=increase,crop=1280:2276,zoompan=z='min(zoom+0.0008,1.15)':d=${totalFrames}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=30,format=yuv420p`,
          '-t',
          String(targetDuration),
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '23',
          rawVideoPath,
        ]);
      }
    }

    // Si no hubo clips ni imagen descargable, crear fondo oscuro degradado
    if (!fs.existsSync(rawVideoPath)) {
      await execFileAsync('ffmpeg', [
        '-y',
        '-f',
        'lavfi',
        '-i',
        `color=c=#0f172a:s=1080x1920:d=${targetDuration}:r=30`,
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-pix_fmt',
        'yuv420p',
        rawVideoPath,
      ]);
    }

    // 4. Buscar música de fondo opcional en public/audio/bg-music/
    const bgMusicFiles = listFilesByExt(
      path.join(process.cwd(), 'public', 'audio', 'bg-music'),
      ['.mp3', '.m4a', '.wav']
    );
    const bgMusicPath = bgMusicFiles.length > 0
      ? bgMusicFiles[Math.floor(Math.random() * bgMusicFiles.length)]
      : null;

    // 4B. Descargar logo si includeBrandFooter está activo
    let localLogoPath: string | null = null;
    if (includeBrandFooter && logoUrl && logoUrl.startsWith('http')) {
      const candidateLogo = path.join(tmpDir, 'brand_logo.png');
      const ok = await downloadToFile(logoUrl, candidateLogo);
      if (ok) localLogoPath = candidateLogo;
    }

    // 5. Ensamblar video final: video + subtítulos .ass + logo opcional + voz + música opcional
    const escapedSubs = escapePathForFfmpegFilter(subsPath);
    const ffmpegArgs: string[] = ['-y', '-i', rawVideoPath, '-i', voicePath];
    let bgMusicIdx = -1;
    let logoIdx = -1;

    if (bgMusicPath) {
      bgMusicIdx = 2;
      ffmpegArgs.push('-stream_loop', '-1', '-i', bgMusicPath);
    }
    if (localLogoPath) {
      logoIdx = bgMusicIdx !== -1 ? 3 : 2;
      ffmpegArgs.push('-i', localLogoPath);
    }

    const logoY = footerText ? 'H-300' : 'H-220';
    const videoChain = logoIdx !== -1
      ? `[0:v]ass='${escapedSubs}'[vbase];[${logoIdx}:v]scale=120:-1[logo];[vbase][logo]overlay=(W-w)/2:${logoY}[vout]`
      : `[0:v]ass='${escapedSubs}'[vout]`;

    if (bgMusicIdx !== -1) {
      ffmpegArgs.push(
        '-filter_complex',
        `${videoChain};[1:a]volume=1.0[voice];[${bgMusicIdx}:a]volume=0.14[bgm];[voice][bgm]amix=inputs=2:duration=first:dropout_transition=2[aout]`,
        '-map',
        '[vout]',
        '-map',
        '[aout]'
      );
    } else if (logoIdx !== -1) {
      ffmpegArgs.push(
        '-filter_complex',
        videoChain,
        '-map',
        '[vout]',
        '-map',
        '1:a:0'
      );
    } else {
      ffmpegArgs.push(
        '-vf',
        `ass='${escapedSubs}'`,
        '-map',
        '0:v:0',
        '-map',
        '1:a:0'
      );
    }

    ffmpegArgs.push(
      '-t',
      String(targetDuration),
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '22',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      finalVideoPath
    );

    console.log(`[FfmpegReelBuilder] 🎬 Renderizando Reel final (${targetDuration}s, 1080x1920)...`);
    await execFileAsync('ffmpeg', ffmpegArgs);

    // 6. Subir a Firebase Storage
    if (!adminStorage) {
      throw new Error('Firebase Admin Storage no disponible para guardar el Reel.');
    }

    const bucket = adminStorage.bucket();
    const storagePath = `videos/${userId}/${postId}_ffmpeg_${Date.now()}.mp4`;
    const videoBuffer = fs.readFileSync(finalVideoPath);
    const file = bucket.file(storagePath);
    await file.save(videoBuffer, {
      metadata: { contentType: 'video/mp4' },
      public: true,
    });

    const publicUrl = `https://storage.googleapis.com/${bucket.name}/${storagePath}`;
    console.log(`[FfmpegReelBuilder] ✅ Reel local generado y subido: ${publicUrl}`);
    return publicUrl;
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignorar limpieza temporal
    }
  }
}

/**
 * Toma un Buffer MP4 generado por Gemini Omni y le superpone:
 * - Titular superior (hook) en zona segura
 * - Locución en off con Edge TTS (ajustada a la duración del clip)
 * - Subtítulos dinámicos .ass sincronizados
 */
export async function enhanceVideoBufferWithTextAndSubtitles(params: {
  videoBuffer: Buffer;
  postId: string;
  hookTitle?: string;
  script: string;
  voice?: string;
  logoUrl?: string;
  website?: string;
  whatsapp?: string;
  includeBrandFooter?: boolean;
}): Promise<Buffer> {
  const {
    videoBuffer,
    postId,
    hookTitle = '',
    script,
    voice = process.env.EDGE_TTS_VOICE || 'es-CL-LorenzoNeural',
    logoUrl = '',
    website = '',
    whatsapp = '',
    includeBrandFooter = false,
  } = params;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `omni-enh-${postId}-`));
  try {
    const inputPath = path.join(tmpDir, 'omni_raw.mp4');
    const voicePath = path.join(tmpDir, 'voice.mp3');
    const subsPath = path.join(tmpDir, 'subs.ass');
    const outPath = path.join(tmpDir, 'omni_enhanced.mp4');

    fs.writeFileSync(inputPath, videoBuffer);
    const clipDuration = await getMediaDurationSeconds(inputPath);

    // Recortar guión si es muy largo para un clip corto (~2.5 palabras/seg)
    const rawDisplay = cleanTextForDisplay(script || hookTitle || '');
    const maxWords = Math.max(12, Math.round(clipDuration * 2.5));
    const displayWords = rawDisplay.split(/\s+/).filter(Boolean).slice(0, maxWords);
    const shortDisplay = displayWords.join(' ');
    const shortSpeech = normalizeTextForSpanishSpeech(shortDisplay);

    let hasVoice = false;
    let voiceDuration = clipDuration;
    if (shortSpeech.length > 3) {
      try {
        await synthesizeEdgeTts(shortSpeech, voice, voicePath);
        voiceDuration = await getMediaDurationSeconds(voicePath);
        hasVoice = true;
      } catch (ttsErr) {
        console.warn('[FfmpegReelBuilder] Edge TTS falló al enriquecer video Omni, continuando solo con subtítulos:', ttsErr);
      }
    }

    // Wrap automático del titular superior (máx 26 caracteres por línea, máx 2 líneas) para que nunca se corte
    const wrapAssText = (text: string, maxCharsPerLine = 26, maxLines = 2): string => {
      const words = text.split(/\s+/).filter(Boolean);
      const lines: string[] = [];
      let current = '';
      for (const w of words) {
        if ((current + ' ' + w).trim().length <= maxCharsPerLine) {
          current = (current + ' ' + w).trim();
        } else {
          if (current) lines.push(current);
          current = w;
          if (lines.length >= maxLines) break;
        }
      }
      if (current && lines.length < maxLines) lines.push(current);
      return lines.join('\\N');
    };

    // Construir archivo .ass con subtítulos + titular superior (hook) + pie de marca opcional
    const baseAss = buildAssSubtitlesFromText(shortDisplay, Math.min(clipDuration, voiceDuration));
    const cleanHookRaw = cleanTextForDisplay(hookTitle || '').replace(/[{}\\]/g, '');
    const wrappedHook = cleanHookRaw ? wrapAssText(cleanHookRaw, 26, 2) : '';
    const hookStyleLine = `Style: HookBanner,Arial,46,&H00FFFFFF,&H00FFFFFF,&H00000000,&HB0000000,-1,0,0,0,100,100,0,0,3,14,0,8,90,90,200,1`;
    const hookEventLine = wrappedHook
      ? `Dialogue: 1,0:00:00.00,${formatAssTime(clipDuration)},HookBanner,,0,0,0,,${wrappedHook}\n`
      : '';

    // Pie de marca (sitio web + WhatsApp) debajo de los subtítulos
    const cleanWeb = (website || '').replace(/^https?:\/\//i, '').replace(/\/$/, '').replace(/[{}\\]/g, '').trim();
    const cleanWa = (whatsapp || '').replace(/[{}\\]/g, '').trim();
    const footerParts = [
      cleanWeb ? `${cleanWeb}` : '',
      cleanWa ? `WhatsApp: ${cleanWa}` : '',
    ].filter(Boolean);
    const footerText = includeBrandFooter && footerParts.length > 0 ? footerParts.join('  •  ') : '';
    const footerStyleLine = `Style: BrandFooter,Arial,34,&H00FFFFFF,&H00FFFFFF,&H00000000,&HC0000000,-1,0,0,0,100,100,0,0,3,12,0,2,60,60,115,1`;
    const footerEventLine = footerText
      ? `Dialogue: 2,0:00:00.00,${formatAssTime(clipDuration)},BrandFooter,,0,0,0,,${footerText}\n`
      : '';

    let fullAss = baseAss
      .replace('Style: ReelSub,', `${hookStyleLine}\n${footerStyleLine}\nStyle: ReelSub,`)
      + hookEventLine
      + footerEventLine;

    // Si hay pie de marca o logo, subir un poco los subtítulos para que no se solapen
    if (includeBrandFooter && (footerText || logoUrl)) {
      fullAss = fullAss.replace(',80,80,340,1', ',80,80,430,1');
    }
    fs.writeFileSync(subsPath, fullAss, 'utf8');

    // Descargar logo si includeBrandFooter está activo
    let localLogoPath: string | null = null;
    if (includeBrandFooter && logoUrl && logoUrl.startsWith('http')) {
      const candidateLogo = path.join(tmpDir, 'brand_logo.png');
      const ok = await downloadToFile(logoUrl, candidateLogo);
      if (ok) localLogoPath = candidateLogo;
    }

    const escapedSubs = escapePathForFfmpegFilter(subsPath);
    const args: string[] = ['-y', '-i', inputPath];
    let voiceInputIdx = -1;
    let logoInputIdx = -1;

    if (hasVoice) {
      voiceInputIdx = 1;
      args.push('-i', voicePath);
    }
    if (localLogoPath) {
      logoInputIdx = hasVoice ? 2 : 1;
      args.push('-i', localLogoPath);
    }

    if (logoInputIdx !== -1) {
      const logoY = footerText ? 'H-300' : 'H-220';
      args.push(
        '-filter_complex',
        `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,ass='${escapedSubs}'[vbase];[${logoInputIdx}:v]scale=120:-1[logo];[vbase][logo]overlay=(W-w)/2:${logoY}[vout]`,
        '-map',
        '[vout]',
        '-map',
        hasVoice ? `${voiceInputIdx}:a:0` : '0:a?',
        '-t',
        String(clipDuration)
      );
    } else {
      args.push(
        '-vf',
        `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,ass='${escapedSubs}'`,
        '-map',
        '0:v:0',
        '-map',
        hasVoice ? `${voiceInputIdx}:a:0` : '0:a?',
        '-t',
        String(clipDuration)
      );
    }

    args.push(
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '22',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      outPath
    );

    await execFileAsync('ffmpeg', args);
    return fs.readFileSync(outPath);
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignorar limpieza temporal
    }
  }
}

export interface CarouselSlideshowParams {
  postId: string;
  userId?: string;
  imageUrls: string[];
  secondsPerSlide?: number;
  rubro?: string;
}

/**
 * Convierte 1 o más imágenes (carrusel o post estático) en un video MP4 vertical 9:16
 * con fondo difuminado, transiciones suaves y música de fondo, listo para TikTok (FILE_UPLOAD)
 * y YouTube Shorts sin requerir verificación de dominios en TikTok Developers.
 */
export async function buildCarouselSlideshowVideo(params: CarouselSlideshowParams): Promise<string> {
  const { postId, userId, imageUrls, secondsPerSlide = 3 } = params;
  const cleanUrls = (imageUrls || []).filter((u) => typeof u === 'string' && u.startsWith('http'));
  if (cleanUrls.length === 0) {
    throw new Error('Se requiere al menos una imagen válida para generar el video slideshow.');
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `tenvika-slideshow-${postId}-`));
  try {
    const localImages: string[] = [];
    for (let i = 0; i < cleanUrls.length; i++) {
      const res = await fetch(cleanUrls[i]);
      if (!res.ok) {
        throw new Error(`No se pudo descargar la imagen ${i + 1} para slideshow (HTTP ${res.status})`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      const contentType = res.headers.get('content-type') || '';
      const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
      const imgPath = path.join(tmpDir, `slide_${i}.${ext}`);
      fs.writeFileSync(imgPath, buf);
      localImages.push(imgPath);
    }

    // Buscar música de fondo opcional en public/audio
    const audioDir = path.join(process.cwd(), 'public', 'audio');
    const audioFiles = listFilesByExt(audioDir, ['.mp3', '.m4a', '.wav', '.aac']);
    const bgAudioPath = audioFiles.length > 0 ? audioFiles[Math.floor(Math.random() * audioFiles.length)] : null;

    const slideDur = Math.max(2, Math.min(6, secondsPerSlide));
    const fadeDur = localImages.length > 1 ? 0.5 : 0;
    const totalDuration =
      localImages.length === 1
        ? Math.max(5, slideDur)
        : localImages.length * slideDur - (localImages.length - 1) * fadeDur;

    const args: string[] = ['-y'];
    for (const imgPath of localImages) {
      args.push('-loop', '1', '-t', String(localImages.length === 1 ? totalDuration : slideDur), '-i', imgPath);
    }

    const audioInputIdx = localImages.length;
    if (bgAudioPath) {
      args.push('-stream_loop', '-1', '-i', bgAudioPath);
    } else {
      args.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100');
    }

    // Cada imagen se compone en 1080x1920 con fondo blur + imagen centrada nítida (sin barras negras)
    const filterParts: string[] = [];
    for (let i = 0; i < localImages.length; i++) {
      filterParts.push(
        `[${i}:v]split=2[bg${i}][fg${i}];` +
          `[bg${i}]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=25:5,setsar=1[bgb${i}];` +
          `[fg${i}]scale=1080:1920:force_original_aspect_ratio=decrease,setsar=1[fgs${i}];` +
          `[bgb${i}][fgs${i}]overlay=(W-w)/2:(H-h)/2,fps=30,format=yuv420p[v${i}]`
      );
    }

    let finalVideoLabel = '[v0]';
    if (localImages.length > 1) {
      let prevLabel = '[v0]';
      for (let i = 1; i < localImages.length; i++) {
        const offset = Number((i * (slideDur - fadeDur)).toFixed(2));
        const outLabel = i === localImages.length - 1 ? '[vout]' : `[vx${i}]`;
        filterParts.push(
          `${prevLabel}[v${i}]xfade=transition=fade:duration=${fadeDur}:offset=${offset}${outLabel}`
        );
        prevLabel = outLabel;
      }
      finalVideoLabel = '[vout]';
    }

    const fadeOutStart = Math.max(0, Number((totalDuration - 1.0).toFixed(2)));
    const audioFilter = bgAudioPath
      ? `[${audioInputIdx}:a]volume=0.35,afade=t=out:st=${fadeOutStart}:d=1.0[aout]`
      : `[${audioInputIdx}:a]anull[aout]`;
    filterParts.push(audioFilter);

    const outPath = path.join(tmpDir, 'slideshow.mp4');
    args.push(
      '-filter_complex',
      filterParts.join(';'),
      '-map',
      finalVideoLabel,
      '-map',
      '[aout]',
      '-t',
      String(Number(totalDuration.toFixed(2))),
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '22',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      outPath
    );

    await execFileAsync('ffmpeg', args);
    const mp4Buffer = fs.readFileSync(outPath);

    const bucket = adminStorage.bucket();
    const safeUser = userId || 'anon';
    const storagePath = `users/${safeUser}/slideshows/${postId}_${Date.now()}.mp4`;
    const file = bucket.file(storagePath);
    await file.save(mp4Buffer, {
      metadata: {
        contentType: 'video/mp4',
        cacheControl: 'public, max-age=31536000',
      },
    });
    await file.makePublic();
    return `https://storage.googleapis.com/${bucket.name}/${storagePath}`;
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignorar limpieza temporal
    }
  }
}
