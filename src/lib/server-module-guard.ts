import { NextResponse } from 'next/server';
import {
  ContractedModules,
  SaasModuleId,
  SAAS_MODULES_CATALOG,
  hasModuleAccess,
  isGeneralAdmin,
  resolveContractedModules,
} from './saas-modules';

export interface ServerModuleAccessResult {
  allowed: boolean;
  isAdmin: boolean;
  requiredModule: SaasModuleId;
  modules: ContractedModules;
}

/**
 * Función pura que evalúa si los datos de un documento de usuario en Firestore
 * (y opcionalmente un perfil específico dentro de `profiles`) habilitan el módulo requerido.
 * Respeta siempre a administradores generales y la retrocompatibilidad legacy.
 */
export function evaluateUserModuleAccess(
  userData: Record<string, any> | null | undefined,
  requiredModule: SaasModuleId,
  profileId?: string | null,
  callerEmail?: string | null
): ServerModuleAccessResult {
  const email = callerEmail || userData?.email || null;
  const isAdmin = isGeneralAdmin(email, userData?.role);

  if (isAdmin) {
    return {
      allowed: true,
      isAdmin: true,
      requiredModule,
      modules: { marketing: true, qr: true, fideliza: true },
    };
  }

  let targetProfile: Record<string, any> | null = null;
  if (Array.isArray(userData?.profiles)) {
    if (profileId) {
      targetProfile =
        userData.profiles.find((p: any) => p?.id === profileId) || null;
    }
    if (!targetProfile && userData.profiles.length > 0) {
      targetProfile = userData.profiles[0] || null;
    }
  }

  const modules = resolveContractedModules(userData, targetProfile, false);
  const allowed = hasModuleAccess(modules, requiredModule);

  return {
    allowed,
    isAdmin: false,
    requiredModule,
    modules,
  };
}

/**
 * Valida en Firestore (Firebase Admin SDK) si un usuario tiene contratado el módulo requerido.
 */
export async function checkUserModuleAccessAdmin(
  uid: string,
  requiredModule: SaasModuleId,
  profileId?: string | null,
  callerEmail?: string | null
): Promise<ServerModuleAccessResult> {
  if (isGeneralAdmin(callerEmail, null)) {
    return {
      allowed: true,
      isAdmin: true,
      requiredModule,
      modules: { marketing: true, qr: true, fideliza: true },
    };
  }

  const { adminDb } = await import('./firebase-admin');
  if (!adminDb || !uid) {
    return {
      allowed: false,
      isAdmin: false,
      requiredModule,
      modules: { marketing: false, qr: false, fideliza: false },
    };
  }

  const userSnap = await adminDb.collection('users').doc(uid).get();
  if (!userSnap.exists) {
    return {
      allowed: false,
      isAdmin: false,
      requiredModule,
      modules: { marketing: false, qr: false, fideliza: false },
    };
  }

  return evaluateUserModuleAccess(
    userSnap.data(),
    requiredModule,
    profileId,
    callerEmail
  );
}

/**
 * Respuesta HTTP 403 estandarizada cuando un usuario intenta operar un endpoint
 * perteneciente a un módulo que no está dentro de su plan.
 */
export function moduleAccessDeniedResponse(requiredModule: SaasModuleId) {
  const moduleMeta = SAAS_MODULES_CATALOG[requiredModule];
  return NextResponse.json(
    {
      error: `El módulo ${moduleMeta.name} no está incluido en tu plan actual. Actívalo desde /panel/planes para usar esta función.`,
      code: 'MODULE_NOT_CONTRACTED',
      requiredModule,
    },
    { status: 403 }
  );
}
