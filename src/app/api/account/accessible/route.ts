export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '../../../../lib/firebase-admin';
import { isGeneralAdmin, isTenvikaAdmin } from '../../../../lib/saas-modules';
import {
  normalizeEmail,
  type AccessibleAccountSummary,
} from '../../../../lib/delegated-access';

function toSummary(
  docSnap: FirebaseFirestore.QueryDocumentSnapshot,
  accessMode: 'tenvika_managed' | 'collaborator'
): AccessibleAccountSummary {
  const data = docSnap.data() || {};
  const profiles = Array.isArray(data.profiles) ? data.profiles : [];
  const realProfiles = profiles.filter(
    (p: any) => !p?.isTestProfile && !String(p?.id || '').startsWith('prof_test_')
  );
  const firstProfile = realProfiles[0] || profiles[0];

  return {
    uid: docSnap.id,
    name: String(data.name || data.company || data.email || 'Cliente'),
    company: String(
      data.company || firstProfile?.businessName || firstProfile?.name || data.name || 'Sin empresa'
    ),
    email: String(data.email || ''),
    plan: String(data.plan || 'free'),
    accessMode,
    managedByTenvika: Boolean(data.managedByTenvika),
    profilesCount: Math.max(realProfiles.length, 1),
    primaryProfileName: firstProfile?.businessName || firstProfile?.name || data.company || data.name,
    primaryProfileIcon: firstProfile?.icon || '🏢',
  };
}

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Missing or invalid token' }, { status: 401 });
    }

    if (!adminAuth || !adminDb) {
      return NextResponse.json({ error: 'Firebase Admin no configurado' }, { status: 500 });
    }

    const token = authHeader.split('Bearer ')[1];
    const decoded = await adminAuth.verifyIdToken(token);
    const callerUid = decoded.uid;
    const callerEmail = normalizeEmail(decoded.email);

    const callerDoc = await adminDb.collection('users').doc(callerUid).get();
    const callerData = callerDoc.exists ? callerDoc.data() || {} : {};
    const callerRole = typeof callerData.role === 'string' ? callerData.role : 'user';
    const canSeeTenvikaManaged =
      isGeneralAdmin(callerEmail, callerRole) || isTenvikaAdmin(callerEmail, callerRole);

    const accountsMap = new Map<string, AccessibleAccountSummary>();

    // 1. Cuentas marcadas como "Administrado por Tenvika" (para admin y tenvika_admin)
    if (canSeeTenvikaManaged) {
      const managedSnap = await adminDb
        .collection('users')
        .where('managedByTenvika', '==', true)
        .get();

      for (const docSnap of managedSnap.docs) {
        if (docSnap.id === callerUid) continue;
        accountsMap.set(docSnap.id, toSummary(docSnap, 'tenvika_managed'));
      }
    }

    // 2. Cuentas donde el usuario fue invitado como colaborador
    if (callerEmail) {
      const colabSnap = await adminDb
        .collection('users')
        .where('collaboratorEmails', 'array-contains', callerEmail)
        .get();

      for (const docSnap of colabSnap.docs) {
        if (docSnap.id === callerUid) continue;
        if (!accountsMap.has(docSnap.id)) {
          accountsMap.set(docSnap.id, toSummary(docSnap, 'collaborator'));
        }
      }
    }

    const accounts = Array.from(accountsMap.values()).sort((a, b) =>
      a.company.localeCompare(b.company, 'es')
    );

    return NextResponse.json({
      success: true,
      role: callerRole,
      isTenvikaAdmin: canSeeTenvikaManaged,
      accounts,
    });
  } catch (error: any) {
    console.error('[ACCOUNT ACCESSIBLE API] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Error al cargar cuentas accesibles' },
      { status: 500 }
    );
  }
}
