import { NextResponse } from 'next/server';
import { generateReelWithFfmpeg } from '../../../../../lib/video-ffmpeg-builder';
import { adminDb } from '../../../../../lib/firebase-admin';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const { composition, userId, postId: inputPostId } = body;

    if (!composition || !composition.scenes || composition.scenes.length === 0) {
      return NextResponse.json({ error: 'La composición debe tener al menos una escena.' }, { status: 400 });
    }

    if (!userId) {
      return NextResponse.json({ error: 'userId es requerido.' }, { status: 400 });
    }

    const postId = inputPostId || ('reel_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7));

    const scriptFromScenes = composition.scenes
      .map((s: any) => s.text || s.caption || s.narration || '')
      .filter(Boolean)
      .join('. ');
    const finalScript = (composition.audioScript || '').trim() || scriptFromScenes || 'Descubre lo mejor de nuestra marca.';

    const firstSceneImage = composition.scenes.find((s: any) =>
      typeof (s.bgImageUrl || s.imageUrl) === 'string' && (s.bgImageUrl || s.imageUrl).startsWith('http')
    );
    const baseImageUrl = firstSceneImage?.bgImageUrl || firstSceneImage?.imageUrl || undefined;

    console.log(`[API PoC Render] Renderizando Reel con FFmpeg + Edge TTS para post ${postId}...`);
    const videoUrl = await generateReelWithFfmpeg({
      postId,
      userId,
      script: finalScript,
      rubro: composition.rubro || 'general',
      businessName: composition.businessName || '',
      baseImageUrl,
      logoUrl: composition.logoUrl || '',
      website: composition.website || '',
      whatsapp: composition.whatsapp || '',
      includeBrandFooter: Boolean(composition.includeBrandFooter),
      voice: composition.voice || undefined,
    });

    // Si ya existe en Firestore, actualizarlo también
    if (inputPostId && adminDb) {
      try {
        await adminDb.collection('social_posts').doc(inputPostId).update({
          videoUrl,
          mediaUrl: videoUrl,
          renderedAt: new Date().toISOString()
        });
      } catch (e) {
        console.warn('[API PoC Render] No se actualizó el doc en Firestore:', e);
      }
    }

    return NextResponse.json({ success: true, videoUrl, postId });
  } catch (error: any) {
    console.error('Error al renderizar Reel con FFmpeg + Edge TTS en API:', error);
    return NextResponse.json(
      { error: error?.message || 'Error interno al renderizar el Reel con FFmpeg + Edge TTS.' },
      { status: 500 }
    );
  }
}
