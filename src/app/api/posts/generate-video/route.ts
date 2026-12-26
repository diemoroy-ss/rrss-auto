import { NextRequest, NextResponse } from 'next/server';
import { adminAuth, adminDb } from '../../../../lib/firebase-admin';
import { generatePremiumVideoWithAgent } from '../../../../lib/agents/agent-video-premium';
import { isAdminAdmin } from '../../../../lib/quota-admin';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const token = authHeader.split('Bearer ')[1];
    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(token);
    } catch {
      return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
    }

    if (!adminDb) {
      return NextResponse.json({ error: 'Base de datos no disponible' }, { status: 500 });
    }

    const body = await req.json();
    const { postId, videoEngine = 'auto', includeBrandFooter = true } = body;
    if (!postId) {
      return NextResponse.json({ error: 'Falta postId' }, { status: 400 });
    }

    const postRef = adminDb.collection('social_posts').doc(postId);
    const postSnap = await postRef.get();
    if (!postSnap.exists) {
      return NextResponse.json({ error: 'Publicación no encontrada' }, { status: 404 });
    }

    const post = postSnap.data()!;
    const isOwner = post.userId === decoded.uid;
    const isAdmin = isAdminAdmin(decoded.email);
    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: 'No tienes permiso para modificar esta publicación' }, { status: 403 });
    }

    const userSnap = await adminDb.collection('users').doc(post.userId).get();
    const userData = userSnap.exists ? userSnap.data()! : {};
    const profiles = Array.isArray(userData.profiles) ? userData.profiles : [];
    const targetProfile =
      profiles.find((p: any) => p.id === (post.profileId || 'default')) ||
      profiles[0] ||
      {};

    await postRef.update({ isGeneratingImage: true });

    try {
      const resolvedBaseImage =
        post.baseImageUrl && typeof post.baseImageUrl === 'string' && post.baseImageUrl.startsWith('http')
          ? post.baseImageUrl
          : post.imageUrl && typeof post.imageUrl === 'string' && post.imageUrl.startsWith('http') && !post.imageUrl.includes('.mp4')
          ? post.imageUrl
          : undefined;

      const videoUrl = await generatePremiumVideoWithAgent({
        postId,
        idea: post.idea || post.text || post.copy || '',
        voiceScript: post.text || post.copy || post.idea || '',
        rubro: targetProfile?.rubro || targetProfile?.businessType || 'General',
        businessDescription: targetProfile?.businessDescription || '',
        userId: post.userId,
        logoUrl: targetProfile?.logoUrl || targetProfile?.logo || post.logoUrl || '',
        website: targetProfile?.website || '',
        whatsapp: targetProfile?.whatsapp || targetProfile?.phone || '',
        includeBrandFooter: Boolean(includeBrandFooter),
        businessName: targetProfile?.name || '',
        imageUrl: resolvedBaseImage,
        promptOverride: post.videoPrompt || undefined,
        motionStyle: post.videoCommand || post.videoMotionStyle || 'cinematic_slow_push_in',
        videoEngine: videoEngine === 'ffmpeg' ? 'ffmpeg' : videoEngine === 'omni' ? 'omni' : 'auto',
      });

      await postRef.update({
        videoUrl,
        imageUrl: videoUrl,
        imageUrls: [videoUrl],
        isGeneratingImage: false,
        publishError: null,
        videoGeneratedAt: new Date().toISOString(),
      });

      return NextResponse.json({ success: true, videoUrl });
    } catch (genErr: any) {
      await postRef.update({ isGeneratingImage: false }).catch(() => {});
      throw genErr;
    }
  } catch (error: any) {
    console.error('[api/posts/generate-video] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Error al generar el video para previsualización.' },
      { status: 500 }
    );
  }
}
