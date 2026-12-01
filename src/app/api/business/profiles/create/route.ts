import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '../../../../../lib/firebase-admin';
import { resolveMultiAccountCapabilities } from '../../../../../lib/saas-modules';

export async function POST(req: Request) {
    try {
        if (!adminAuth || !adminDb) {
            return NextResponse.json({ error: 'Firebase Admin no inicializado' }, { status: 500 });
        }

        const authHeader = req.headers.get('Authorization');
        if (!authHeader?.startsWith('Bearer ')) {
            return NextResponse.json({ error: 'Falta token de autenticación' }, { status: 401 });
        }
        const token = authHeader.split('Bearer ')[1];
        const decodedToken = await adminAuth.verifyIdToken(token);
        const uid = decodedToken.uid;

        const { name, icon } = await req.json();
        const trimmedName = typeof name === 'string' ? name.trim() : '';

        if (!trimmedName) {
            return NextResponse.json({ error: 'El nombre de la marca es obligatorio' }, { status: 400 });
        }

        const userRef = adminDb.collection('users').doc(uid);
        const userDoc = await userRef.get();

        if (!userDoc.exists) {
            return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
        }

        const userData = userDoc.data() || {};
        const plansDoc = await adminDb.collection('system_config').doc('plans').get();
        const allPlans = plansDoc.exists ? (plansDoc.data() as Record<string, any>) : {};
        const userPlan = userData.plan || 'free';
        const planInfo = allPlans[userPlan] || {};

        const { canMultiAccount, maxAccounts } = resolveMultiAccountCapabilities(
            {
                email: decodedToken.email || userData.email,
                role: userData.role,
                plan: userPlan,
                commercialMeta: userData.commercialMeta,
                customLimits: userData.customLimits,
            },
            planInfo
        );

        if (!canMultiAccount) {
            return NextResponse.json(
                { error: 'Tu plan actual permite 1 marca. Actualiza a un plan multi-marca para agregar más cuentas.' },
                { status: 403 }
            );
        }

        const existingProfiles = userData.profiles || [];
        const realProfilesCount = existingProfiles.filter(
            (p: any) => !p?.isTestProfile && !String(p?.id || '').startsWith('prof_test_')
        ).length;

        if (realProfilesCount >= maxAccounts) {
            return NextResponse.json(
                { error: `Alcanzaste el límite de ${maxAccounts} marcas permitidas en tu cuenta.` },
                { status: 400 }
            );
        }

        const newProfile = {
            id: `prof_${Date.now()}`,
            name: trimmedName,
            businessName: trimmedName,
            icon: icon || '🏢',
            createdAt: new Date().toISOString()
        };

        await userRef.update({
            profiles: [...existingProfiles, newProfile]
        });

        return NextResponse.json({ success: true, profile: newProfile });
    } catch (error: any) {
        console.error('Error creating profile:', error);
        return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
    }
}
