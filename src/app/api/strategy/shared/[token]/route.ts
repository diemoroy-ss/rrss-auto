import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '../../../../../lib/firebase-admin';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    if (!token || token.length < 16) {
      return NextResponse.json({ error: 'Enlace inválido.' }, { status: 400 });
    }

    if (!adminDb) {
      return NextResponse.json({ error: 'Base de datos no disponible.' }, { status: 500 });
    }

    const snap = await adminDb.collection('shared_strategies').doc(token).get();
    if (!snap.exists) {
      return NextResponse.json({ error: 'Planificación no encontrada o expirada.' }, { status: 404 });
    }

    const data = snap.data()!;
    return NextResponse.json({
      success: true,
      strategy: {
        token: data.token,
        brandName: data.brandName,
        brandLogo: data.brandLogo || null,
        goalTitle: data.goalTitle,
        startDate: data.startDate,
        startTime: data.startTime,
        networks: data.networks || [],
        posts: data.posts || [],
        status: data.status || 'pending',
        createdAt: data.createdAt || null,
        approvedAt: data.approvedAt || null,
        approvedByName: data.approvedByName || null,
        feedback: data.feedback || null,
        scheduledCount: data.scheduledCount || 0,
        customMessage: data.customMessage || null,
      },
    });
  } catch (error: any) {
    console.error('[api/strategy/shared/[token]] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Error al cargar la planificación.' },
      { status: 500 }
    );
  }
}
