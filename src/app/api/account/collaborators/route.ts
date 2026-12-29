export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '../../../../lib/firebase-admin';
import { BusinessCollaborator } from '../../../../lib/saas-modules';
import {
  canManageCollaborators,
  extractCollaboratorEmails,
  normalizeEmail,
} from '../../../../lib/delegated-access';
import { TARGET_USER_HEADER } from '../../../../lib/delegated-access-server';
import { sendCollaboratorInviteEmail } from '../../../../lib/email-collaborator';

async function authenticateAndAuthorize(req: Request) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return { error: NextResponse.json({ error: 'Falta token de autenticación' }, { status: 401 }) };
  }
  if (!adminAuth || !adminDb) {
    return { error: NextResponse.json({ error: 'Firebase Admin no configurado' }, { status: 500 }) };
  }

  const token = authHeader.split('Bearer ')[1];
  const decoded = await adminAuth.verifyIdToken(token);
  const callerUid = decoded.uid;
  const callerEmail = normalizeEmail(decoded.email);

  const requestedTarget = (req.headers.get(TARGET_USER_HEADER) || '').trim();
  const targetUid = requestedTarget || callerUid;

  const [callerSnap, targetSnap] = await Promise.all([
    adminDb.collection('users').doc(callerUid).get(),
    adminDb.collection('users').doc(targetUid).get(),
  ]);

  if (!targetSnap.exists) {
    return { error: NextResponse.json({ error: 'Cuenta no encontrada' }, { status: 404 }) };
  }

  const callerData = callerSnap.exists ? callerSnap.data() || {} : {};
  const targetData = targetSnap.data() || {};
  const callerRole = typeof callerData.role === 'string' ? callerData.role : 'user';

  const allowed = canManageCollaborators({
    callerUid,
    callerEmail,
    callerRole,
    targetUid,
    targetManagedByTenvika: Boolean(targetData.managedByTenvika),
  });

  if (!allowed) {
    return {
      error: NextResponse.json(
        { error: 'Solo el dueño de la cuenta o un Administrador de Tenvika puede gestionar colaboradores' },
        { status: 403 }
      ),
    };
  }

  return {
    callerUid,
    callerEmail,
    callerName: String(callerData.name || callerEmail || 'Tu equipo'),
    targetUid,
    targetData,
  };
}

export async function GET(req: Request) {
  try {
    const authResult = await authenticateAndAuthorize(req);
    if ('error' in authResult) return authResult.error;

    const collaborators: BusinessCollaborator[] = Array.isArray(authResult.targetData.collaborators)
      ? authResult.targetData.collaborators
      : [];

    return NextResponse.json({
      success: true,
      collaborators,
    });
  } catch (error: any) {
    console.error('[COLLABORATORS GET] Error:', error);
    return NextResponse.json({ error: 'Error al obtener colaboradores' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const authResult = await authenticateAndAuthorize(req);
    if ('error' in authResult) return authResult.error;

    const body = await req.json();
    const rawEmail = typeof body?.email === 'string' ? body.email : '';
    const email = normalizeEmail(rawEmail);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Ingresa un correo electrónico válido' }, { status: 400 });
    }

    const ownerEmail = normalizeEmail(authResult.targetData.email);
    if (ownerEmail && email === ownerEmail) {
      return NextResponse.json(
        { error: 'Ese correo ya pertenece al dueño de la cuenta' },
        { status: 400 }
      );
    }

    const existing: BusinessCollaborator[] = Array.isArray(authResult.targetData.collaborators)
      ? authResult.targetData.collaborators
      : [];

    if (existing.some((c) => normalizeEmail(c.email) === email)) {
      return NextResponse.json(
        { error: 'Este usuario ya está agregado como colaborador' },
        { status: 409 }
      );
    }

    const newCollab: BusinessCollaborator = {
      email,
      ...(name ? { name } : {}),
      role: 'collaborator',
      profileIds: ['*'],
      addedAt: new Date().toISOString(),
      addedBy: authResult.callerEmail || authResult.callerUid,
    };

    const updatedCollaborators = [...existing, newCollab];
    const updatedEmails = extractCollaboratorEmails(updatedCollaborators);

    await adminDb.collection('users').doc(authResult.targetUid).update({
      collaborators: updatedCollaborators,
      collaboratorEmails: updatedEmails,
    });

    const origin =
      process.env.NEXT_PUBLIC_APP_URL ||
      req.headers.get('origin') ||
      'https://tenvika.cl';
    const inviteUrl = `${origin.replace(/\/$/, '')}/login?invite=${encodeURIComponent(email)}`;
    const companyName = String(
      authResult.targetData.company || authResult.targetData.name || 'la cuenta'
    );

    const emailSent = await sendCollaboratorInviteEmail({
      toEmail: email,
      collaboratorName: name || undefined,
      inviterName: authResult.callerName,
      companyName,
      inviteUrl,
    });

    return NextResponse.json({
      success: true,
      collaborators: updatedCollaborators,
      emailSent,
    });
  } catch (error: any) {
    console.error('[COLLABORATORS POST] Error:', error);
    return NextResponse.json({ error: 'Error al agregar colaborador' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const authResult = await authenticateAndAuthorize(req);
    if ('error' in authResult) return authResult.error;

    const { searchParams } = new URL(req.url);
    const emailToRemove = normalizeEmail(searchParams.get('email'));

    if (!emailToRemove) {
      return NextResponse.json({ error: 'Falta el correo del colaborador a eliminar' }, { status: 400 });
    }

    const existing: BusinessCollaborator[] = Array.isArray(authResult.targetData.collaborators)
      ? authResult.targetData.collaborators
      : [];

    const updatedCollaborators = existing.filter(
      (c) => normalizeEmail(c.email) !== emailToRemove
    );
    const updatedEmails = extractCollaboratorEmails(updatedCollaborators);

    await adminDb.collection('users').doc(authResult.targetUid).update({
      collaborators: updatedCollaborators,
      collaboratorEmails: updatedEmails,
    });

    return NextResponse.json({
      success: true,
      collaborators: updatedCollaborators,
    });
  } catch (error: any) {
    console.error('[COLLABORATORS DELETE] Error:', error);
    return NextResponse.json({ error: 'Error al eliminar colaborador' }, { status: 500 });
  }
}
