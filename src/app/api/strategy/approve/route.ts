import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '../../../../lib/firebase-admin';
import { enqueuePostTask } from '../../../../lib/gcp-tasks';
import {
  loadUpcomingScheduledVideoSlots,
  validateVideoScheduleSlot,
} from '../../../../lib/video-schedule-guard';
import { getGoogleQuotaDayKey } from '../../../../lib/video-rate-limiter';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { token, approvedByName = '', feedback = '', posts: editedPosts } = body;

    if (!token || typeof token !== 'string') {
      return NextResponse.json({ error: 'Token inválido.' }, { status: 400 });
    }

    if (!adminDb) {
      return NextResponse.json({ error: 'Base de datos no disponible.' }, { status: 500 });
    }

    const sharedRef = adminDb.collection('shared_strategies').doc(token);
    const snap = await sharedRef.get();

    if (!snap.exists) {
      return NextResponse.json({ error: 'Esta planificación no existe o expiró.' }, { status: 404 });
    }

    const shared = snap.data()!;
    if (shared.status === 'approved') {
      return NextResponse.json({
        success: true,
        alreadyApproved: true,
        scheduledCount: shared.scheduledCount || (shared.posts?.length || 0),
        approvedAt: shared.approvedAt || null,
      });
    }

    const posts = Array.isArray(editedPosts) && editedPosts.length > 0
      ? editedPosts
      : Array.isArray(shared.posts)
      ? shared.posts
      : [];
    if (posts.length === 0) {
      return NextResponse.json({ error: 'No hay publicaciones en esta planificación.' }, { status: 400 });
    }

    // Marcar primero como approving para evitar doble clic concurrente
    await sharedRef.update({ status: 'approving' });

    const networks = Array.isArray(shared.networks) && shared.networks.length > 0
      ? shared.networks
      : ['instagram', 'facebook'];

    let scheduledCount = 0;
    const now = new Date();
    const existingVideoIndex = await loadUpcomingScheduledVideoSlots({ windowDays: 45 });

    for (const post of posts) {
      const scheduledDate = post.scheduledForIso ? new Date(post.scheduledForIso) : new Date(now.getTime() + 3600 * 1000);
      let safeDate = Number.isNaN(scheduledDate.getTime()) ? new Date(now.getTime() + 3600 * 1000) : scheduledDate;

      const fmt = String(post.format || '').toLowerCase();
      const postType = fmt.includes('reel') || fmt.includes('video')
        ? 'Reel'
        : fmt.includes('historia') || fmt.includes('story')
        ? 'Story'
        : 'Post';

      let resolvedVideoEngine: 'auto' | 'ffmpeg' | null = post.videoEngine || null;

      // Garantizar horarios escalonados y sin colisiones para cada Reel al aprobar una estrategia compartida
      if (postType === 'Reel' && resolvedVideoEngine !== 'ffmpeg') {
        const slotCheck = await validateVideoScheduleSlot({
          userId: shared.userId,
          targetDate: safeDate < now ? new Date(now.getTime() + 30000) : safeDate,
          autoAdjustMinute: true,
          skipUserQuotaCheck: true, // La estrategia ya validó la cuota del plan al generarse
          existingIndexOverride: existingVideoIndex,
        });

        if (slotCheck.allowed) {
          safeDate = slotCheck.scheduledDate;
          const dayKey = getGoogleQuotaDayKey(safeDate.getTime());
          existingVideoIndex.countByDayKey[dayKey] = (existingVideoIndex.countByDayKey[dayKey] || 0) + 1;
          existingVideoIndex.timestampsMs.push(safeDate.getTime());
        } else {
          // Si ese día se llenó el tope global de videos premium, asignar FFmpeg para no fallar la aprobación del cliente
          resolvedVideoEngine = 'ffmpeg';
        }
      }

      const postText = post.content || post.cta
        ? `${post.content || ''}${post.cta ? `\n\n${post.cta}` : ''}`.trim()
        : (post.finalText || '');

      const newPostRef = await adminDb.collection('social_posts').add({
        userId: shared.userId,
        profileId: shared.profileId || 'default',
        text: postText,
        idea: post.hook || '',
        type: postType,
        status: 'confirmed',
        scheduledFor: safeDate,
        createdAt: new Date(),
        networks,
        generatedBy: 'ai_strategy',
        approvedViaShareToken: token,
        visualStyle: post.visualStyle || null,
        promptTemplateId: post.promptTemplateId || null,
        previewUrl: post.previewUrl || null,
        imageDirection: post.imageDirection || null,
        productId: post.productId || null,
        productName: post.productName || null,
        productDescription: post.productDescription || null,
        productPrice: post.productPrice || null,
        productOfferPrice: post.productOfferPrice || null,
        baseImageUrl: post.baseImageUrl || null,
        hasProductImage: Boolean(post.baseImageUrl),
        imageUrl: post.baseImageUrl || null,
        imageUrls: post.baseImageUrl ? [post.baseImageUrl] : [],
        isPromotion: Boolean(post.isPromotion),
        promoImageMode: post.promoImageMode || null,
        isCommercialPoster: Boolean(post.isCommercialPoster),
        layoutPosition: post.layoutPosition || null,
        fontStyle: post.fontStyle || null,
        textFormatLabel: post.textFormatLabel || null,
        artDirectionReasoning: post.artDirectionReasoning || null,
        videoCommand: post.videoCommand || null,
        videoTemplateName: post.videoTemplateName || null,
        videoCategory: post.videoCategory || null,
        videoMotionStyle: post.videoMotionStyle || null,
        videoPrompt: post.videoPrompt || null,
        videoDuration: postType === 'Reel' ? 10 : null,
        videoEngine: postType === 'Reel' ? (resolvedVideoEngine || 'auto') : null,
        needsBaseImageFirst: Boolean(postType === 'Reel' && (post.needsBaseImageFirst || !post.baseImageUrl)),
      });

      scheduledCount++;

      try {
        const targetDate = safeDate < now ? new Date(now.getTime() + 30000) : safeDate;
        const taskName = await enqueuePostTask(newPostRef.id, targetDate);
        if (taskName) {
          await newPostRef.update({ gcpTaskName: taskName, publishError: null });
        }
      } catch (taskErr) {
        console.warn('[api/strategy/approve] Warning: could not enqueue GCP task:', taskErr);
      }
    }

    const approvedAt = new Date().toISOString();
    await sharedRef.update({
      status: 'approved',
      approvedAt,
      approvedByName: approvedByName ? String(approvedByName).trim() : null,
      feedback: feedback ? String(feedback).trim() : null,
      scheduledCount,
      posts,
    });

    return NextResponse.json({
      success: true,
      scheduledCount,
      approvedAt,
    });
  } catch (error: any) {
    console.error('[api/strategy/approve] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Error al aprobar la planificación.' },
      { status: 500 }
    );
  }
}
