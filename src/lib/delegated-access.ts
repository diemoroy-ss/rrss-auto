/**
 * Helpers puros (client-safe) para Gestión Delegada ("Administrado por Tenvika")
 * y acceso multi-usuario por colaboradores.
 */

import {
  BusinessCollaborator,
  UserRole,
  isGeneralAdmin,
  isTenvikaAdmin,
} from './saas-modules';

export type DelegatedAccessMode = 'own' | 'tenvika_managed' | 'collaborator';

export interface AccessibleAccountSummary {
  uid: string;
  name: string;
  company: string;
  email: string;
  plan: string;
  accessMode: Exclude<DelegatedAccessMode, 'own'>;
  managedByTenvika?: boolean;
  profilesCount: number;
  primaryProfileName?: string;
  primaryProfileIcon?: string;
}

export function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

export function extractCollaboratorEmails(
  collaborators?: BusinessCollaborator[] | null
): string[] {
  if (!Array.isArray(collaborators)) return [];
  const unique = new Set<string>();
  for (const colab of collaborators) {
    const normalized = normalizeEmail(colab?.email);
    if (normalized) {
      unique.add(normalized);
    }
  }
  return Array.from(unique);
}

export interface TargetAccountAccessParams {
  callerUid: string;
  callerEmail?: string | null;
  callerRole?: UserRole | string | null;
  targetUid: string;
  targetManagedByTenvika?: boolean;
  targetCollaboratorEmails?: string[] | null;
  targetCollaborators?: BusinessCollaborator[] | null;
}

/**
 * Evalúa si un usuario autenticado puede operar una cuenta destino (`targetUid`).
 */
export function canAccessTargetAccount(params: TargetAccountAccessParams): boolean {
  if (!params.callerUid || !params.targetUid) return false;
  if (params.callerUid === params.targetUid) return true;

  if (isGeneralAdmin(params.callerEmail, params.callerRole)) {
    return true;
  }

  if (
    isTenvikaAdmin(params.callerEmail, params.callerRole) &&
    Boolean(params.targetManagedByTenvika)
  ) {
    return true;
  }

  const callerEmail = normalizeEmail(params.callerEmail);
  if (!callerEmail) return false;

  if (
    Array.isArray(params.targetCollaboratorEmails) &&
    params.targetCollaboratorEmails.map(normalizeEmail).includes(callerEmail)
  ) {
    return true;
  }

  if (
    Array.isArray(params.targetCollaborators) &&
    extractCollaboratorEmails(params.targetCollaborators).includes(callerEmail)
  ) {
    return true;
  }

  return false;
}

/**
 * Determina el modo de acceso que tiene el caller sobre la cuenta destino.
 */
export function resolveDelegatedAccessMode(
  params: TargetAccountAccessParams
): DelegatedAccessMode | null {
  if (!canAccessTargetAccount(params)) return null;
  if (params.callerUid === params.targetUid) return 'own';

  if (
    isTenvikaAdmin(params.callerEmail, params.callerRole) &&
    (Boolean(params.targetManagedByTenvika) ||
      isGeneralAdmin(params.callerEmail, params.callerRole))
  ) {
    return 'tenvika_managed';
  }

  return 'collaborator';
}

/**
 * Solo el dueño de la cuenta o un Administrador de Tenvika puede gestionar colaboradores.
 * Un colaborador invitado NO puede agregar ni eliminar otros colaboradores.
 */
export function canManageCollaborators(params: {
  callerUid: string;
  callerEmail?: string | null;
  callerRole?: UserRole | string | null;
  targetUid: string;
  targetManagedByTenvika?: boolean;
}): boolean {
  if (!params.callerUid || !params.targetUid) return false;
  if (params.callerUid === params.targetUid) return true;
  if (isGeneralAdmin(params.callerEmail, params.callerRole)) return true;
  if (
    isTenvikaAdmin(params.callerEmail, params.callerRole) &&
    Boolean(params.targetManagedByTenvika)
  ) {
    return true;
  }
  return false;
}

/**
 * Solo el dueño de la cuenta o un superadmin puede gestionar facturación/planes.
 */
export function canManageBilling(params: {
  callerUid: string;
  callerEmail?: string | null;
  callerRole?: UserRole | string | null;
  targetUid: string;
}): boolean {
  if (!params.callerUid || !params.targetUid) return false;
  if (params.callerUid === params.targetUid) return true;
  return isGeneralAdmin(params.callerEmail, params.callerRole);
}
