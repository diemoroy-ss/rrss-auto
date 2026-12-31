import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '../../../../lib/firebase-admin';
import { enqueuePostTask, deletePostTask } from '../../../../lib/gcp-tasks';
import { isAdminAdmin } from '../../../../lib/quota-admin';
import {
    hasPreRenderedVideoUrl,
    isVideoPostType,
    validateVideoScheduleSlot,
} from '../../../../lib/video-schedule-guard';

export async function POST(req: Request) {
    try {
        const authHeader = req.headers.get('Authorization');
        if (!authHeader?.startsWith('Bearer ')) {
            return NextResponse.json({ error: 'Falta token' }, { status: 401 });
        }
        
        const token = authHeader.split('Bearer ')[1];
        let decodedToken;
        try {
            decodedToken = await adminAuth.verifyIdToken(token);
        } catch (e) {
            return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
        }

        const body = await req.json();
        const { postId, scheduledFor: scheduledForIso } = body;
        
        if (!postId || !scheduledForIso) {
            return NextResponse.json({ error: 'Falta postId o fecha' }, { status: 400 });
        }

        if (!adminDb) {
            return NextResponse.json({ error: 'Database no disponible' }, { status: 500 });
        }

        const postRef = adminDb.collection('social_posts').doc(postId);
        const postSnap = await postRef.get();
        if (!postSnap.exists) {
            return NextResponse.json({ error: 'Post no encontrado' }, { status: 404 });
        }

        const postData = postSnap.data()!;
        const isOwner = postData.userId === decodedToken.uid;
        const isAdmin = isAdminAdmin(decodedToken.email);

        if (!isOwner && !isAdmin) {
            return NextResponse.json({ error: 'No tienes permiso para modificar este post' }, { status: 403 });
        }

        const scheduledDate = new Date(scheduledForIso);
        
        // Check if date is strictly in the future (plus a 30 sec buffer)
        // If it's in the past, Tasks returns an error. We want at least now + 30s.
        const now = new Date();
        let targetDate = scheduledDate < now ? new Date(now.getTime() + 30000) : scheduledDate;
        let slotAdjusted = false;

        // Si el post es un Reel/Video sin MP4 pre-renderizado (y no está forzado a FFmpeg),
        // validar cuota del usuario + capacidad del día + des-colisionar el minuto exacto.
        if (
            isVideoPostType(postData.type || postData.format) &&
            !hasPreRenderedVideoUrl(postData) &&
            postData.videoEngine !== 'ffmpeg'
        ) {
            const ownerSnap = await adminDb.collection('users').doc(postData.userId).get();
            const ownerData = ownerSnap.exists ? ownerSnap.data()! : {};
            const slotCheck = await validateVideoScheduleSlot({
                userId: postData.userId,
                userEmail: isAdmin ? decodedToken.email : ownerData.email || decodedToken.email || '',
                userPlan: ownerData.plan || 'free',
                targetDate,
                excludePostId: postId,
                autoAdjustMinute: true,
            });

            if (!slotCheck.allowed) {
                return NextResponse.json(
                    {
                        error: slotCheck.error || 'No hay capacidad de video disponible para esa fecha/horario.',
                        code: slotCheck.code,
                        dayVideoCount: slotCheck.dayVideoCount,
                        maxDailyVideos: slotCheck.maxDailyVideos,
                    },
                    { status: slotCheck.httpStatus || 429 }
                );
            }

            if (slotCheck.adjusted) {
                targetDate = slotCheck.scheduledDate;
                slotAdjusted = true;
                console.log(
                    `[api/tasks/schedule] 🕒 Horario de video ${postId} ajustado automáticamente a ${targetDate.toISOString()} para evitar colisión.`
                );
            }
        }

        // Borrar tarea previa en GCP si existe
        const oldTaskName = postData.gcpTaskName;
        if (oldTaskName) {
            await deletePostTask(oldTaskName);
        }

        const taskName = await enqueuePostTask(postId, targetDate);

        if (!taskName) {
             return NextResponse.json({ error: 'GCP Tasks config missing' }, { status: 500 });
        }

        // Guardar el identificador nativo de la tarea (y nueva fecha si se ajustó para evitar choque de videos)
        await postRef.update({
            gcpTaskName: taskName,
            publishError: null,
            ...(slotAdjusted ? { scheduledFor: targetDate } : {}),
        });

        return NextResponse.json({
            success: true,
            taskName,
            adjusted: slotAdjusted,
            scheduledFor: targetDate.toISOString(),
        });

    } catch (error: any) {
        console.error("Error scheduling GCP Task:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
