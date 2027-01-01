export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { adminAuth, adminDb } from "../../../../lib/firebase-admin";
import { PLAN_CONFIGS } from "../../../../lib/plans";
import admin from "firebase-admin";

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    if (!adminAuth || !adminDb) {
      return NextResponse.json({ error: "Firebase Admin no configurado" }, { status: 500 });
    }

    const token = authHeader.split("Bearer ")[1];
    const decoded = await adminAuth.verifyIdToken(token);
    const uid = decoded.uid;

    const userSnap = await adminDb.collection("users").doc(uid).get();
    if (!userSnap.exists) {
      return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
    }

    const userData = userSnap.data() || {};
    const profiles = Array.isArray(userData.profiles) ? userData.profiles : [];
    const profile = profiles[0] || { id: "default" };
    const profileId = profile.id || "default";

    // Respetar estrictamente el límite del plan free (máximo 5 posts totales; creamos hasta 3)
    const maxFreePosts = PLAN_CONFIGS.free.maxPostsPerMonth; // 5
    const existingSnap = await adminDb
      .collection("social_posts")
      .where("userId", "==", uid)
      .get();

    const remainingQuota = Math.max(0, maxFreePosts - existingSnap.size);
    const postsToCreate = Math.min(3, remainingQuota);

    if (postsToCreate <= 0) {
      return NextResponse.json(
        {
          error: `Ya alcanzaste el límite de ${maxFreePosts} publicaciones del plan Prueba Gratuita.`,
        },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const businessName = String(
      body.businessName || profile.businessName || profile.name || userData.company || "Tu Negocio"
    ).trim();
    const rubro = String(
      body.rubro || profile.rubro || userData.rubro || "Negocio Local"
    ).trim();
    const description = String(
      body.description || profile.businessDescription || ""
    ).trim();
    const whatsapp = String(body.whatsapp || profile.whatsapp || "").trim();

    // Solo Facebook e Instagram en Prueba Gratis
    const connectedNetworks: string[] = [];
    if (profile.instagramToken_enc || userData.instagramToken_enc) {
      connectedNetworks.push("instagram");
    }
    if (profile.facebookToken_enc || userData.facebookToken_enc) {
      connectedNetworks.push("facebook");
    }

    const hasConnectedSocial = connectedNetworks.length > 0;
    const status = hasConnectedSocial ? "confirmed" : "draft";
    const networks = hasConnectedSocial ? connectedNetworks : ["instagram", "facebook"];

    const contactLine = whatsapp ? `\n📲 Escríbenos directo al WhatsApp: ${whatsapp}` : "";
    const descLine = description ? `\n\n${description}` : "";

    const templates = [
      {
        dayOffset: 1,
        idea: `Presentación de ${businessName}`,
        copy: `¡Hola! Somos ${businessName} 👋✨\n\nNos especializamos en ${rubro} y estamos listos para atenderte con la mejor calidad y cercanía.${descLine}${contactLine}\n\n¿Qué te gustaría conocer primero? Déjanos un comentario 👇`,
      },
      {
        dayOffset: 2,
        idea: `Por qué elegir ${businessName}`,
        copy: `¿Buscas confianza y resultados reales en ${rubro}? 🎯\n\nEn ${businessName} cuidamos cada detalle para que tu experiencia sea excelente de principio a fin.${descLine}${contactLine}\n\nGuarda esta publicación para cuando nos necesites 📌`,
      },
      {
        dayOffset: 3,
        idea: `Llamado a la acción / Cotiza hoy en ${businessName}`,
        copy: `Esta semana es el mejor momento para dar el paso con ${businessName} 🚀\n\nConsulta disponibilidad, precios o promociones vigentes directamente con nosotros.${contactLine}\n\n¡Te esperamos!`,
      },
    ].slice(0, postsToCreate);

    const createdIds: string[] = [];
    const now = new Date();

    for (const tpl of templates) {
      const targetDate = new Date(now.getTime() + tpl.dayOffset * 24 * 60 * 60 * 1000);
      targetDate.setHours(19, 0, 0, 0);
      const ts = admin.firestore.Timestamp.fromDate(targetDate);

      const ref = await adminDb.collection("social_posts").add({
        userId: uid,
        profileId,
        type: "post",
        postType: "post",
        format: "Post Fijo",
        status,
        idea: tpl.idea,
        text: tpl.copy,
        copy: tpl.copy,
        networks,
        scheduledFor: ts,
        scheduledForIso: targetDate.toISOString(),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        source: "trial_onboarding_starter",
      });
      createdIds.push(ref.id);
    }

    return NextResponse.json({
      success: true,
      createdCount: createdIds.length,
      scheduled: hasConnectedSocial,
      postIds: createdIds,
    });
  } catch (err: any) {
    console.error("[TRIAL POSTS API] Error:", err);
    return NextResponse.json(
      { error: err?.message || "No se pudieron crear las publicaciones de prueba" },
      { status: 500 }
    );
  }
}
