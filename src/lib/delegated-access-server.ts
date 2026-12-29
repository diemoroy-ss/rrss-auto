/**
 * Resolución y validación de acceso delegado en el servidor (Firebase Admin).
 * Toda ruta API que soporte operación sobre una cuenta de cliente (X-Target-User-Id)
 * debe usar `resolveAuthorizedTargetUser` antes de leer o escribir datos.
 */

import { adminDb } from './firebase-admin';
import {
  canAccessTargetAccount,
  resolveDelegatedAccessMode,
  type DelegatedAccessMode,
} from './delegated-access';

export const TARGET_USER_HEADER = 'x-target-user-id';

export interface AuthorizedTargetResolution {
  authorized: boolean;
  effectiveUserId: string;
  callerUid: string;
  callerEmail: string;
  callerRole: string;
  accessMode: DelegatedAccessMode | null;
  error?: string;
  status?: number;
}

export async function resolveAuthorizedTargetUser(params: {
  callerUid: string;
  callerEmail?: string | null;
  requestedTargetUid?: string | null;
}): Promise<AuthorizedTargetResolution> {
  const callerUid = params.callerUid;
  const callerEmail = (params.callerEmail || '').trim().toLowerCase();
  const requestedTargetUid = (params.requestedTargetUid || '').trim();

  if (!requestedTargetUid || requestedTargetUid === callerUid) {
    return {
      authorized: true,
      effectiveUserId: callerUid,
      callerUid,
      callerEmail,
      callerRole: 'user',
      accessMode: 'own',
    };
  }

  if (!adminDb) {
    return {
      authorized: false,
      effectiveUserId: callerUid,
      callerUid,
      callerEmail,
      callerRole: 'user',
      accessMode: null,
      error: 'Firebase Admin no configurado en el servidor',
      status: 500,
    };
  }

  const [callerSnap, targetSnap] = await Promise.all([
    adminDb.collection('users').doc(callerUid).get(),
    adminDb.collection('users').doc(requestedTargetUid).get(),
  ]);

  if (!targetSnap.exists) {
    return {
      authorized: false,
      effectiveUserId: callerUid,
      callerUid,
      callerEmail,
      callerRole: 'user',
      accessMode: null,
      error: 'Cuenta destino no encontrada',
      status: 404,
    };
  }

  const callerData = callerSnap.exists ? callerSnap.data() : {};
  const targetData = targetSnap.data() || {};
  const callerRole = typeof callerData?.role === 'string' ? callerData.role : 'user';

  const accessParams = {
    callerUid,
    callerEmail,
    callerRole,
    targetUid: requestedTargetUid,
    targetManagedByTenvika: Boolean(targetData.managedByTenvika),
    targetCollaboratorEmails: Array.isArray(targetData.collaboratorEmails)
      ? targetData.collaboratorEmails
      : [],
    targetCollaborators: Array.isArray(targetData.collaborators)
      ? targetData.collaborators
      : [],
  };

  if (!canAccessTargetAccount(accessParams)) {
    return {
      authorized: false,
      effectiveUserId: callerUid,
      callerUid,
      callerEmail,
      callerRole,
      accessMode: null,
      error: 'No tienes permiso para operar esta cuenta',
      status: 403,
    };
  }

  return {
    authorized: true,
    effectiveUserId: requestedTargetUid,
    callerUid,
    callerEmail,
    callerRole,
    accessMode: resolveDelegatedAccessMode(accessParams),
  };
}
