import { NextRequest, NextResponse } from "next/server";
import { generatePremiumVideoWithAgent } from "../../../../lib/agents/agent-video-premium";
import { generateReelWithFfmpeg } from "../../../../lib/video-ffmpeg-builder";
import { adminAuth, adminDb } from "../../../../lib/firebase-admin";
import { logAiGenerationAdmin } from "../../../../lib/quota-admin";
import { validateManualVideoGeneration } from "../../../../lib/video-schedule-guard";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("Authorization");
    let effectiveUserId = "system";
    let userEmail = "";
    let userPlan = "free";

    if (authHeader?.startsWith("Bearer ") && adminAuth) {
      try {
        const token = authHeader.split("Bearer ")[1];
        const decoded = await adminAuth.verifyIdToken(token);
        effectiveUserId = decoded.uid;
        userEmail = decoded.email || "";

        if (adminDb) {
          const userDoc = await adminDb.collection("users").doc(effectiveUserId).get();
          if (userDoc.exists) {
            userPlan = userDoc.data()?.plan || "free";
          }
        }
      } catch (authErr) {
        console.warn("[API /ai/image-to-video] Token verification notice:", authErr);
      }
    }

    const body = await req.json();
    const {
      imageUrl,
      prompt,
      motionStyle = "cinematic_slow_push_in",
      businessName = "",
      rubro = "General",
      videoEngine = "auto",
      postId = `vid_${Date.now()}`,
      logoUrl = "",
      profileId = "default",
      userId: reqUserId
    } = body;

    const finalUserId = reqUserId || effectiveUserId;

    if (!imageUrl || typeof imageUrl !== "string" || !imageUrl.startsWith("http")) {
      return NextResponse.json(
        { error: "La URL de la imagen base (imageUrl) es requerida y debe ser válida para animar el video." },
        { status: 400 }
      );
    }

    // Validar cuota mensual del usuario + cantidad de videos del día (RPD) + capacidad del momento actual (RPM)
    const requestedEngine: "auto" | "omni" | "ffmpeg" =
      videoEngine === "ffmpeg" ? "ffmpeg" : videoEngine === "omni" ? "omni" : "auto";

    const validation = await validateManualVideoGeneration({
      userId: finalUserId,
      userEmail,
      userPlan,
      requestedEngine,
    });

    if (!validation.allowed) {
      return NextResponse.json(
        {
          error: validation.error || "No hay capacidad disponible para generar este video ahora.",
          code: validation.code,
          retryAfterSeconds: validation.retryAfterSeconds,
          quota: validation.quota,
        },
        {
          status: validation.httpStatus || 429,
          headers: validation.retryAfterSeconds
            ? { "Retry-After": String(validation.retryAfterSeconds) }
            : undefined,
        }
      );
    }

    const resolvedEngine = validation.resolvedEngine;
    console.log(`[API /ai/image-to-video] Generando video (${resolvedEngine}) para usuario ${finalUserId}.`);

    const videoUrl = resolvedEngine === "ffmpeg"
      ? await generateReelWithFfmpeg({
          postId,
          userId: finalUserId,
          script: prompt || `Descubre lo mejor de ${businessName || rubro}. Escríbenos hoy mismo.`,
          rubro,
          businessName,
          baseImageUrl: imageUrl,
          logoUrl,
        })
      : await generatePremiumVideoWithAgent({
          postId,
          idea: prompt || `Video publicitario para ${businessName || rubro}`,
          imageUrl,
          promptOverride: prompt,
          motionStyle,
          videoEngine: "omni",
          rubro,
          businessName,
          logoUrl,
          userId: finalUserId,
        });

    // Registrar consumo en cuota solo si se usó motor premium Omni
    if (resolvedEngine === "omni" && finalUserId && finalUserId !== "system") {
      await logAiGenerationAdmin(finalUserId, profileId, "video", {
        prompt,
        motionStyle,
        imageUrl,
        videoUrl,
        videoEngine: resolvedEngine,
      }).catch(err => console.warn("Error logging video generation quota:", err));
    }

    return NextResponse.json({
      success: true,
      videoUrl,
      videoEngine: resolvedEngine,
      fallbackReason: validation.fallbackReason || null,
      quota: validation.quota,
      motionStyle,
      postId,
    });
  } catch (err: any) {
    console.error("[API /ai/image-to-video] Error generando video:", err);
    return NextResponse.json(
      { error: err.message || "Error al procesar el video con nuestros agentes." },
      { status: 500 }
    );
  }
}
