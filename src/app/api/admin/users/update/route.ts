import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '../../../../../lib/firebase-admin';
import { isGeneralAdmin, isTenvikaAdmin } from '../../../../../lib/saas-modules';

const ALLOWED_FIELDS = new Set([
  'plan',
  'role',
  'managedByTenvika',
  'isDisabled',
  'commercialNotes',
]);

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Falta token de autenticación' }, { status: 401 });
    }
    const token = authHeader.split('Bearer ')[1];
    const decodedToken = await adminAuth.verifyIdToken(token);

    const userDoc = await adminDb.collection('users').doc(decodedToken.uid).get();
    const userData = userDoc.data();
    const userEmail = (decodedToken.email || '').toLowerCase();
    const callerRole = typeof userData?.role === 'string' ? userData.role : 'user';

    const generalAdmin = isGeneralAdmin(userEmail, callerRole);
    const tenvikaAdmin = isTenvikaAdmin(userEmail, callerRole);

    if (!tenvikaAdmin) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 });
    }

    const body = await req.json();
    const { userId, field, value } = body;

    if (!userId || !field || value === undefined) {
      return NextResponse.json({ error: 'Faltan parámetros' }, { status: 400 });
    }

    if (!ALLOWED_FIELDS.has(field)) {
      return NextResponse.json({ error: `Campo no permitido: ${field}` }, { status: 400 });
    }

    // Solo superadmin general puede cambiar roles o planes críticos
    if ((field === 'role' || field === 'plan') && !generalAdmin) {
      return NextResponse.json(
        { error: 'Solo un Administrador General puede modificar roles o planes' },
        { status: 403 }
      );
    }

    const updatePayload: Record<string, unknown> = {
      [field]: value,
    };

    if (field === 'managedByTenvika') {
      const enabled = Boolean(value);
      updatePayload.managedByTenvika = enabled;
      updatePayload.managedByTenvikaAt = enabled ? new Date().toISOString() : null;
      updatePayload.managedByTenvikaBy = enabled ? userEmail : null;
    }

    await adminDb.collection('users').doc(userId).update(updatePayload);

    // Registrar en auditoría
    try {
      const targetSnap = await adminDb.collection('users').doc(userId).get();
      const targetEmail = targetSnap.exists ? String(targetSnap.data()?.email || '') : '';
      await adminDb.collection('admin_audit_logs').add({
        actionType: `update_${field}`,
        targetUserId: userId,
        targetEmail,
        adminUid: decodedToken.uid,
        adminEmail: userEmail,
        details: { field, value },
        createdAt: new Date().toISOString(),
      });
    } catch (auditErr) {
      console.warn('[ADMIN UPDATE] Audit log warning:', auditErr);
    }

    return NextResponse.json({
      success: true,
      message: `Usuario actualizado (${field}: ${String(value)})`,
    });
  } catch (error: any) {
    console.error('Error actualizando usuario:', error);
    return NextResponse.json({ error: 'Error del servidor' }, { status: 500 });
  }
}
