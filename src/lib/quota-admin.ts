import { adminDb } from './firebase-admin';
import { resolveContractedModules } from './saas-modules';

export async function getQuotaUsageAdmin(
    userId: string,
    profileId: string = 'default',
    excludePostId?: string
): Promise<number> {
    if (!adminDb) {
        return 0;
    }
    try {
        const firstDayOfMonth = new Date();
        firstDayOfMonth.setDate(1);
        firstDayOfMonth.setHours(0, 0, 0, 0);

        const snap = await adminDb.collection("social_posts")
            .where("userId", "==", userId)
            .get();

        let used = 0;
        snap.docs.forEach(d => {
            if (excludePostId && d.id === excludePostId) {
                return;
            }
            const data = d.data();
            if (profileId && profileId !== 'default' && data.profileId && data.profileId !== profileId) {
                return;
            }
            // In firebase-admin, Timestamp fields have a .toDate() method
            const dateObj = data.scheduledFor?.toDate ? data.scheduledFor.toDate() : (data.createdAt?.toDate ? data.createdAt.toDate() : new Date());
            
            // Conteo transparente: 1 pieza publicada/programada = 1 posteo (sin multiplicar por redes)
            if (dateObj >= firstDayOfMonth && ['published', 'processing', 'confirmed'].includes(data.status)) {
                used += 1;
            }
        });

        return used;
    } catch (err) {
        console.error("Error in getQuotaUsageAdmin:", err);
        return 0;
    }
}

const ADMIN_EMAILS = ['diemoroy@gmail.com', 'admin@santisoft.cl', 'spalezcom@gmail.com', 'santisoftai@gmail.com'];

export function isAdminAdmin(email?: string): boolean {
    if (!email) return false;
    return ADMIN_EMAILS.includes(email.toLowerCase().trim());
}

export interface TrialStatus {
    isTrial: boolean;
    isExpired: boolean;
    daysRemaining: number;
    hoursRemaining: number;
    trialEndsAt: Date | null;
}

export function checkUserTrialStatus(userData?: any, userEmail?: string): TrialStatus {
    if (!userData) {
        return { isTrial: false, isExpired: false, daysRemaining: 0, hoursRemaining: 0, trialEndsAt: null };
    }
    
    // Admins are never expired
    if (isAdminAdmin(userEmail || userData.email)) {
        return { isTrial: false, isExpired: false, daysRemaining: 999, hoursRemaining: 999, trialEndsAt: null };
    }

    const plan = (userData.plan || 'free').toLowerCase().trim();
    const isFreePlan = plan === 'free' || plan === 'demo' || plan === 'prueba';
    if (!isFreePlan) {
        const rawExpiry = userData.planExpiry || userData.planEndDate;
        if (rawExpiry) {
            const expiryDate: Date = rawExpiry.toDate ? rawExpiry.toDate() : new Date(rawExpiry);
            const diffMs = expiryDate.getTime() - Date.now();
            if (!isNaN(expiryDate.getTime()) && diffMs <= 0) {
                return { isTrial: false, isExpired: true, daysRemaining: 0, hoursRemaining: 0, trialEndsAt: expiryDate };
            }
            const daysRemaining = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
            const hoursRemaining = Math.max(0, Math.ceil(diffMs / (60 * 60 * 1000)));
            return { isTrial: false, isExpired: false, daysRemaining, hoursRemaining, trialEndsAt: expiryDate };
        }
        return { isTrial: false, isExpired: false, daysRemaining: 999, hoursRemaining: 999, trialEndsAt: null };
    }

    const TRIAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // Estrictamente 7 días
    const now = Date.now();

    let trialEnd: Date;

    if (userData.trialEndsAt) {
        trialEnd = userData.trialEndsAt.toDate ? userData.trialEndsAt.toDate() : new Date(userData.trialEndsAt);
    } else if (userData.trialStartedAt) {
        const start = userData.trialStartedAt.toDate ? userData.trialStartedAt.toDate() : new Date(userData.trialStartedAt);
        trialEnd = new Date(start.getTime() + TRIAL_DURATION_MS);
    } else if (userData.createdAt) {
        const start = userData.createdAt.toDate ? userData.createdAt.toDate() : new Date(userData.createdAt);
        trialEnd = new Date(start.getTime() + TRIAL_DURATION_MS);
    } else {
        // Usuario sin fecha de creación: prueba caducada
        trialEnd = new Date(0);
    }

    const diffMs = trialEnd.getTime() - now;
    const isExpired = diffMs <= 0;
    const daysRemaining = isExpired ? 0 : Math.ceil(diffMs / (24 * 60 * 60 * 1000));
    const hoursRemaining = isExpired ? 0 : Math.max(0, Math.ceil(diffMs / (60 * 60 * 1000)));

    return {
        isTrial: true,
        isExpired,
        daysRemaining,
        hoursRemaining,
        trialEndsAt: trialEnd
    };
}

export async function getPlanLimitAdmin(plan: string, email?: string, userData?: any): Promise<number> {
    if (isAdminAdmin(email)) return 999999;
    const planId = (plan || 'free').toLowerCase();
    if (planId === 'unlimited') return 999999;

    // Si la prueba de 7 días o la suscripción pagada caducó, límite 0
    if (userData) {
        const trialStatus = checkUserTrialStatus(userData, email);
        if (trialStatus.isExpired) {
            return 0;
        }
        const modules = resolveContractedModules(userData, undefined, isAdminAdmin(email || userData.email));
        if (!modules.marketing) {
            return 0;
        }
        if (typeof userData.customLimits?.postsLimit === 'number' && userData.customLimits.postsLimit >= 0) {
            return userData.customLimits.postsLimit;
        }
    }
    if (planId === 'carta_qr' || planId === 'menu_qr' || planId === 'fideliza' || planId === 'qr_fideliza') return 0;
    if (!adminDb) {
        return 3; // fallback
    }
    try {
        const plansDoc = await adminDb.collection("system_config").doc("plans").get();
        if (plansDoc.exists) {
            const config = plansDoc.data() as any;
            if (typeof config[planId]?.postsLimit === 'number') {
                return config[planId].postsLimit;
            }
        }
    } catch (e) {
        console.error("Error fetching plans config in admin:", e);
    }
    
    // Fallback to hardcoded values if Firestore fails
    const fallbacks: Record<string, number> = {
        free:                5,   // 5 posts totales (prueba de 7 días)
        carta_qr:            0,
        fideliza:            0,
        qr_fideliza:         0,
        esencial:            12,  // 12 piezas/mes (3 por semana)
        presencia:           12,  // alias → esencial
        starter:             12,  // alias legacy → esencial
        crecimiento:         30,  // 30 piezas/mes (1 diario)
        growth:              30,  // alias legacy → crecimiento
        pro:                 30,  // alias legacy → crecimiento
        elite:               30,  // alias legacy → crecimiento
        escala:              60,  // 60 piezas/mes (2 diarios)
        "piloto-automatico": 60,  // 60 piezas/mes
        piloto_automatico:   60,  // 60 piezas/mes
        business:            60,  // alias legacy → piloto automático
        agency:              999  // 999 piezas/mes (ilimitado)
    };
    return fallbacks[planId] ?? 12;
}

export async function getAiPlanLimitAdmin(plan: string, type: 'image' | 'video' | 'blog', email?: string, userData?: any): Promise<number> {
    if (isAdminAdmin(email)) return 999999;
    const planId = (plan || 'free').toLowerCase();
    if (planId === 'unlimited') return 999999;

    // Si la prueba de 7 días o la suscripción pagada caducó, se anulan límites
    if (userData) {
        const trialStatus = checkUserTrialStatus(userData, email);
        if (trialStatus.isExpired) {
            return 0;
        }
        const modules = resolveContractedModules(userData, undefined, isAdminAdmin(email || userData.email));
        if (!modules.marketing) {
            return 0;
        }
        if (type === 'image' && typeof userData.customLimits?.aiImagesLimit === 'number' && userData.customLimits.aiImagesLimit >= 0) {
            return userData.customLimits.aiImagesLimit;
        }
        if (type === 'video' && typeof userData.customLimits?.videosLimit === 'number' && userData.customLimits.videosLimit >= 0) {
            return userData.customLimits.videosLimit;
        }
    }
    if (planId === 'carta_qr' || planId === 'menu_qr' || planId === 'fideliza' || planId === 'qr_fideliza') return 0;
    if (!adminDb) return type === 'image' ? 15 : 0;
    try {
        const plansDoc = await adminDb.collection("system_config").doc("plans").get();
        if (plansDoc.exists) {
            const config = plansDoc.data() as any;
            if (config[planId]) {
                if (type === 'image' && typeof config[planId].aiImagesLimit === 'number') return config[planId].aiImagesLimit;
                if (type === 'video' && typeof (config[planId].aiVideosLimit ?? config[planId].videosLimit) === 'number') return config[planId].aiVideosLimit ?? config[planId].videosLimit;
                if (type === 'blog' && typeof config[planId].seoBlogsLimit === 'number') return config[planId].seoBlogsLimit;
            }
        }
    } catch (e) {
        console.error("Error fetching AI plans config in admin:", e);
    }
    // image: imágenes con nuestros agentes
    // video: videos (Reels/TikTok/Shorts)
    // blog: artículos SEO/GEO
    const fallbacks: Record<string, { image: number, video: number, blog: number }> = {
        free:                { image: 5,   video: 2,   blog: 0  },
        carta_qr:            { image: 0,   video: 0,   blog: 0  },
        fideliza:            { image: 0,   video: 0,   blog: 0  },
        qr_fideliza:         { image: 0,   video: 0,   blog: 0  },
        esencial:            { image: 15,  video: 4,   blog: 0  },
        presencia:           { image: 15,  video: 4,   blog: 0  },
        starter:             { image: 15,  video: 4,   blog: 0  },
        crecimiento:         { image: 45,  video: 15,  blog: 0  },
        growth:              { image: 45,  video: 15,  blog: 0  },
        pro:                 { image: 45,  video: 15,  blog: 0  },
        elite:               { image: 45,  video: 15,  blog: 0  },
        escala:              { image: 100, video: 30,  blog: 8  },
        "piloto-automatico": { image: 120, video: 60,  blog: 20 },
        piloto_automatico:   { image: 120, video: 60,  blog: 20 },
        business:            { image: 120, video: 60,  blog: 20 },
        agency:              { image: 999, video: 999, blog: 50 },
    };
    return fallbacks[planId]?.[type] ?? (type === 'image' ? 15 : 0);
}

export async function getAiGenerationUsageAdmin(userId: string, type: 'image' | 'video' | 'blog'): Promise<number> {
    if (!adminDb) throw new Error("Firebase Admin DB not initialized");
    
    const firstDayOfMonth = new Date();
    firstDayOfMonth.setDate(1);
    firstDayOfMonth.setHours(0, 0, 0, 0);

    const snap = await adminDb.collection("ai_generations")
        .where("userId", "==", userId)
        .where("type", "==", type)
        .get();

    let used = 0;
    snap.docs.forEach(d => {
        const data = d.data();
        const dateObj = data.createdAt?.toDate ? data.createdAt.toDate() : (data.createdAt ? new Date(data.createdAt) : new Date());
        if (dateObj >= firstDayOfMonth) {
            used += (data.count || 1);
        }
    });

    return used;
}

/**
 * Retorna el total de videos consumidos o comprometidos este mes para un usuario:
 * Considera el mayor valor entre generaciones de video registradas y publicaciones
 * agendadas/publicadas con formato Reel o Video.
 */
export async function getVideoQuotaUsageAdmin(userId: string): Promise<number> {
    if (!adminDb) return 0;
    try {
        const firstDayOfMonth = new Date();
        firstDayOfMonth.setDate(1);
        firstDayOfMonth.setHours(0, 0, 0, 0);

        const [aiVideosUsed, postsSnap] = await Promise.all([
            getAiGenerationUsageAdmin(userId, 'video').catch(() => 0),
            adminDb.collection("social_posts")
                .where("userId", "==", userId)
                .get()
        ]);

        let scheduledVideos = 0;
        postsSnap.docs.forEach(d => {
            const data = d.data();
            const dateObj = data.scheduledFor?.toDate ? data.scheduledFor.toDate() : (data.createdAt?.toDate ? data.createdAt.toDate() : new Date());
            if (dateObj >= firstDayOfMonth && ['published', 'processing', 'confirmed'].includes(data.status)) {
                const t = (data.type || '').toLowerCase();
                if (t.includes('reel') || t.includes('video')) {
                    scheduledVideos += 1;
                }
            }
        });

        return Math.max(aiVideosUsed, scheduledVideos);
    } catch (err) {
        console.error("Error in getVideoQuotaUsageAdmin:", err);
        return 0;
    }
}

export async function logAiGenerationAdmin(userId: string, profileId: string, type: 'image' | 'video' | 'blog', metadata: any = {}): Promise<void> {
    if (!adminDb) return;
    try {
        await adminDb.collection("ai_generations").add({
            userId,
            profileId,
            type,
            metadata,
            createdAt: new Date()
        });
    } catch (e) {
        console.error("Error logging AI generation:", e);
    }
}
