import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "../../../../../lib/firebase-admin";
import { checkRateLimit } from "../../../../../lib/security";
import { getFreeModel } from "../../../../../lib/gemini-free";
import { sendFidelizaWelcomeEmail } from "../../../../../lib/email-fideliza";
import {
  DEFAULT_FIDELIZACION_CONFIG,
  type FidelizacionConfig,
  computeShortMerchantCode,
  resolveMemberStamps,
  getLoyaltyUnitLabels,
  computeStampsToAdd,
  validatePurchaseRequirement,
  isMemberOwnedByBusiness,
  validateReceiptOcrPayload,
  buildSegmentReminderMessage,
  resolveRewardTiers,
  getNextRewardTier,
  applyStampsWithTiers,
  type CrmSegmentKey,
} from "../../../../../lib/fideliza-helpers";
import * as crypto from "crypto";

export const dynamic = "force-dynamic";

const EVOLUTION_API_URL = (process.env.EVOLUTION_API_URL || "https://evoapi.grupofugas.cl").trim().replace(/\/$/, "");
const EVOLUTION_API_KEY = (process.env.EVOLUTION_API_KEY || "").trim();
const EVOLUTION_INSTANCE = (process.env.EVOLUTION_INSTANCE_NAME || "Santisoft").trim();
const N8N_EVOAPI_WEBHOOK_URL = process.env.N8N_EVOAPI_WEBHOOK_URL || "https://n8n.santisoft.cl/webhook/evoapi";

// Caché en memoria (60s) para evitar escaneo completo de colección `users` ante consultas repetidas por alias o código corto
const ALIAS_CACHE_TTL_MS = 60_000;
const aliasResolutionCache = new Map<
  string,
  { resolved: { uid: string; targetProfileId: string } | null; expiresAt: number }
>();

async function sendWhatsAppNotification(
  phone: string,
  message: string,
  customConfig?: Partial<FidelizacionConfig>
): Promise<{ sent: boolean; error?: string }> {
  if (!phone) return { sent: false, error: "Teléfono vacío" };
  try {
    let cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length === 9 && cleanPhone.startsWith("9")) {
      cleanPhone = `56${cleanPhone}`;
    } else if (cleanPhone.length === 8) {
      cleanPhone = `569${cleanPhone}`;
    }

    const instanceName = (customConfig?.evolutionInstanceName || EVOLUTION_INSTANCE).trim();
    const apiKey = (customConfig?.evolutionApiKey || EVOLUTION_API_KEY).trim();
    const senderPhone = (customConfig?.whatsappSenderPhone || "").replace(/\D/g, "");

    const url = `${EVOLUTION_API_URL}/message/sendText/${encodeURIComponent(instanceName)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: apiKey,
      },
      body: JSON.stringify({
        number: cleanPhone,
        text: message,
      }),
    });

    if (res.ok) {
      return { sent: true };
    }

    // Fallback a N8N Webhook si la instancia directa responde error
    if (N8N_EVOAPI_WEBHOOK_URL) {
      const fbRes = await fetch(N8N_EVOAPI_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: cleanPhone,
          number: cleanPhone,
          text: message,
          instanceName,
          senderPhone,
        }),
      });
      if (fbRes.ok) return { sent: true };
    }

    const errTxt = await res.text().catch(() => `HTTP ${res.status}`);
    return { sent: false, error: errTxt.slice(0, 140) };
  } catch (err: any) {
    console.warn("[Fideliza WhatsApp] No se pudo enviar notificación:", err);
    return { sent: false, error: err.message };
  }
}

function parseLoyaltyIdentifier(rawId: string) {
  const decodedId = decodeURIComponent(rawId);
  let uid = decodedId;
  let targetProfileId = "default";
  if (decodedId.includes("___")) {
    const parts = decodedId.split("___");
    uid = parts[0];
    targetProfileId = parts[1] || "default";
  }
  return { uid, targetProfileId, decodedId };
}

async function resolveBusinessAndConfig(rawId: string) {
  let { uid, targetProfileId, decodedId } = parseLoyaltyIdentifier(rawId);
  let userDocRef = adminDb.collection("users").doc(uid);
  let userSnap = await userDocRef.get();

  // Si no es un UID directo, buscar por Código Corto (SP-XXXX), alias personalizado, email o nombre del negocio
  if (!userSnap.exists) {
    const queryClean = decodedId.trim().toUpperCase().replace(/[^A-Z0-9@.]/g, "");
    const queryLower = decodedId.trim().toLowerCase();
    const cacheKey = `${queryClean}|${queryLower}`;
    const cached = aliasResolutionCache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      if (!cached.resolved) return null;
      uid = cached.resolved.uid;
      targetProfileId = cached.resolved.targetProfileId;
      decodedId = `${uid}___${targetProfileId}`;
      userDocRef = adminDb.collection("users").doc(uid);
      userSnap = await userDocRef.get();
      if (!userSnap.exists) return null;
    } else {
      const allUsersSnap = await adminDb.collection("users").get();

      let matchedDoc: any = null;
      let matchedProfileId = "default";

      for (const docSnap of allUsersSnap.docs) {
        const uData = docSnap.data() || {};
        const uProfiles: any[] = Array.isArray(uData.profiles) && uData.profiles.length > 0
          ? uData.profiles
          : [{ id: "default", name: uData.company || uData.name || "" }];

        // Match por email del dueño
        if (uData.email && String(uData.email).toLowerCase() === queryLower) {
          matchedDoc = docSnap;
          matchedProfileId = uProfiles[0]?.id || "default";
          break;
        }

        for (const p of uProfiles) {
          const pid = p.id || "default";
          const shortCode = computeShortMerchantCode(docSnap.id, pid).replace(/[^A-Z0-9]/g, "");
          const customCode = String(p.fidelizacionConfig?.merchantCode || "")
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "");
          const pName = String(p.name || uData.company || "").trim().toLowerCase();

          if (
            (queryClean && (shortCode === queryClean || (customCode && customCode === queryClean))) ||
            (queryLower.length >= 3 && pName === queryLower)
          ) {
            matchedDoc = docSnap;
            matchedProfileId = pid;
            break;
          }
        }
        if (matchedDoc) break;
      }

      if (!matchedDoc) {
        aliasResolutionCache.set(cacheKey, { resolved: null, expiresAt: Date.now() + ALIAS_CACHE_TTL_MS });
        return null;
      }

      aliasResolutionCache.set(cacheKey, {
        resolved: { uid: matchedDoc.id, targetProfileId: matchedProfileId },
        expiresAt: Date.now() + ALIAS_CACHE_TTL_MS,
      });

      userSnap = matchedDoc;
      uid = matchedDoc.id;
      targetProfileId = matchedProfileId;
      decodedId = `${uid}___${targetProfileId}`;
      userDocRef = adminDb.collection("users").doc(uid);
    }
  }

  const userData = userSnap.data() || {};
  const profiles: any[] = userData.profiles || [];
  let profile = profiles.find((p: any) => p.id === targetProfileId) || profiles[0] || {};

  const config: FidelizacionConfig = {
    ...DEFAULT_FIDELIZACION_CONFIG,
    ...(profile.fidelizacionConfig || {}),
    enabled: profile.fidelizacionEnabled === true || profile.fidelizacionConfig?.enabled === true,
  };

  const business = {
    name: profile.name || userData.company || userData.name || "Nuestro Local",
    rubro: profile.rubro || "Comercio & Servicios",
    description: profile.businessDescription || "",
    logoUrl: profile.logoUrl || null,
    phone: config.whatsappSenderPhone || profile.phone || userData.phone || null,
    whatsapp: config.whatsappSenderPhone || profile.phone || userData.phone || null,
    instagramUsername: profile.instagramUsername || profile.instagramUrl || null,
    website: profile.website || null,
    address: profile.address || userData.address || null,
    menuDigitalEnabled: profile.menuDigitalEnabled === true,
    menuId: `${uid}___${targetProfileId}`,
  };

  return { uid, targetProfileId, decodedId, business, config, userDocRef };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "anonymous";
    const { allowed } = checkRateLimit(`fideliza_get_${ip}`, 30, 60_000);
    if (!allowed) {
      return NextResponse.json(
        { error: "Demasiadas consultas seguidas. Intenta nuevamente en unos segundos." },
        { status: 429 }
      );
    }

    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: "Identificador no proporcionado" }, { status: 400 });
    }

    const resolved = await resolveBusinessAndConfig(id);
    if (!resolved) {
      return NextResponse.json({ error: "Comercio no encontrado" }, { status: 404 });
    }

    const { uid, targetProfileId, business, config } = resolved;

    // Excluir cashierPin y evolutionApiKey de la respuesta pública por seguridad
    const { cashierPin, evolutionApiKey, ...publicConfig } = config;

    const url = new URL(req.url);
    const phoneParam = url.searchParams.get("phone");
    let memberData = null;
    let transactions: any[] = [];

    if (phoneParam) {
      const cleanPhone = phoneParam.replace(/\D/g, "").slice(-9);
      if (cleanPhone.length >= 8) {
        const memberId = `${uid}_${targetProfileId}_${cleanPhone}`;
        const memberSnap = await adminDb.collection("loyalty_members").doc(memberId).get();
        if (memberSnap.exists) {
          memberData = { id: memberSnap.id, ...memberSnap.data() };
          const txSnap = await adminDb
            .collection("loyalty_transactions")
            .where("memberId", "==", memberId)
            .limit(15)
            .get();
          transactions = txSnap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a: any, b: any) => (b.createdAt || "").localeCompare(a.createdAt || ""));
        }
      }
    }

    return NextResponse.json({
      success: true,
      enabled: config.enabled,
      business,
      config: publicConfig,
      member: memberData,
      transactions,
    });
  } catch (err: any) {
    console.error("[FIDELIZA GET ERROR]", err);
    return NextResponse.json({ error: "Error al cargar el club de fidelización" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "anon";

    // Rate limit global previo a resolveBusinessAndConfig para evitar DoS por escaneo de colección users
    const globalLimit = checkRateLimit(`fideliza_post_global_${ip}`, 40, 60_000);
    if (!globalLimit.allowed) {
      return NextResponse.json(
        { error: "Demasiadas solicitudes seguidas. Intenta nuevamente en 1 minuto." },
        { status: 429 }
      );
    }

    const resolved = await resolveBusinessAndConfig(id);
    if (!resolved) {
      return NextResponse.json({ error: "Comercio no encontrado" }, { status: 404 });
    }

    const { uid, targetProfileId, decodedId, business, config } = resolved;
    const body = await req.json();
    const { action } = body;
    const unitLabels = getLoyaltyUnitLabels(config.mode);

    // Bloquear mutaciones de clientes cuando el club está pausado (solo el cajero con PIN puede operar caja)
    const CUSTOMER_MUTATION_ACTIONS = new Set([
      "register_or_login",
      "validate_pin",
      "validate_receipt",
      "claim_instagram_bonus",
    ]);
    const isValidCashierPin =
      Boolean(body.pin) &&
      String(body.pin).trim() === String(config.cashierPin).trim();
    const isCashierStampOverride =
      action === "validate_pin" && Boolean(body.fromCashier) && isValidCashierPin;

    if (!config.enabled && CUSTOMER_MUTATION_ACTIONS.has(action) && !isCashierStampOverride) {
      return NextResponse.json(
        { error: "Este club de fidelización está pausado temporalmente por el comercio." },
        { status: 403 }
      );
    }

    const rewardTiers = resolveRewardTiers(config);

    function applyStampsAndUnlockRewards(
      currentStampsValue: number,
      delta: number,
      initialRewardsEarned: number,
      initialPendingRewards: any[],
      initialUnlockedTierGoalsInCycle: number[] = []
    ) {
      return applyStampsWithTiers({
        currentStampsValue,
        delta,
        initialRewardsEarned,
        initialPendingRewards,
        initialUnlockedTierGoalsInCycle,
        tiers: rewardTiers,
      });
    }

    // 1. REGISTRO O INGRESO DE CLIENTE
    if (action === "register_or_login") {
      const { name, phone, email, birthday } = body;
      const cleanPhone = (phone || "").replace(/\D/g, "").slice(-9);
      if (cleanPhone.length < 8) {
        return NextResponse.json({ error: "Ingresa un número de teléfono válido (mínimo 8 dígitos)." }, { status: 400 });
      }

      const memberId = `${uid}_${targetProfileId}_${cleanPhone}`;
      const memberRef = adminDb.collection("loyalty_members").doc(memberId);
      const memberSnap = await memberRef.get();

      const nowIso = new Date().toISOString();
      const cleanEmail = typeof email === "string" && email.includes("@") ? email.trim() : "";
      const cleanBirthday = typeof birthday === "string" ? birthday.trim().slice(0, 10) : "";

      if (memberSnap.exists) {
        const existing = memberSnap.data() || {};
        const patch: Record<string, any> = {};
        if (name && name.trim() && !existing.name) {
          patch.name = name.trim();
        }
        if (cleanEmail && !existing.email) {
          patch.email = cleanEmail;
        }
        if (cleanBirthday && !existing.birthday) {
          patch.birthday = cleanBirthday;
        }
        if (Object.keys(patch).length > 0) {
          patch.updatedAt = nowIso;
          await memberRef.update(patch);
          Object.assign(existing, patch);
        }
        return NextResponse.json({
          success: true,
          isNew: false,
          member: { id: memberId, ...existing },
        });
      }

      // Crear nuevo miembro
      const initialStamps = config.welcomeBonus ? 1 : 0;
      const newMember = {
        userId: uid,
        profileId: targetProfileId,
        name: (name || "Cliente VIP").trim(),
        phone: phone.trim(),
        cleanPhone,
        email: cleanEmail,
        birthday: cleanBirthday,
        stamps: initialStamps,
        totalVisits: initialStamps,
        totalSpent: 0,
        rewardsEarned: 0,
        rewardsRedeemed: 0,
        pendingRewards: [] as Array<{ code: string; rewardTitle: string; createdAt: string }>,
        instagramBonusClaimed: false,
        welcomeBonusClaimed: config.welcomeBonus,
        lastReminderAt: "",
        createdAt: nowIso,
        lastVisitAt: nowIso,
      };

      await memberRef.set(newMember);

      if (config.welcomeBonus) {
        await adminDb.collection("loyalty_transactions").add({
          memberId,
          memberName: newMember.name,
          memberPhone: newMember.phone,
          userId: uid,
          profileId: targetProfileId,
          type: "bonus",
          method: "welcome",
          stampsAdded: 1,
          amount: 0,
          note: "Sello de bienvenida por registro",
          status: "approved",
          createdAt: nowIso,
        });
      }

      const cardUrl = `https://fideliza.socialpilot.cl/${decodedId}?phone=${cleanPhone}`;

      // Enviar WhatsApp en segundo plano con control de errores para no retrasar el registro
      sendWhatsAppNotification(
        phone,
        `🎉 *¡Bienvenido/a a ${config.programName} de ${business.name}!*\n\nHola ${newMember.name}, tu tarjeta digital ya está activa.${
          config.welcomeBonus ? `\n✨ ¡Te regalamos tu *1er ${unitLabels.stampNoun} de bienvenida*!` : ""
        }\n🎯 Meta: *${config.targetGoal} ${unitLabels.plural}* para ganar *${config.rewardTitle}*.\n\n📲 Guarda tu tarjeta aquí:\n${cardUrl}`,
        config
      ).catch((err) => console.warn("[Fideliza WA] Error enviando bienvenida:", err));

      // Si se proporcionó email, enviar correo de bienvenida con enlace a la tarjeta
      if (cleanEmail) {
        sendFidelizaWelcomeEmail({
          toEmail: cleanEmail,
          memberName: newMember.name,
          businessName: business.name,
          programName: config.programName,
          cardUrl,
          targetGoal: config.targetGoal,
          rewardTitle: config.rewardTitle,
          mode: config.mode,
          welcomeBonus: !!config.welcomeBonus,
        }).catch((err) => console.warn("[Fideliza Email] Error enviando bienvenida:", err));
      }

      return NextResponse.json({
        success: true,
        isNew: true,
        member: { id: memberId, ...newMember },
      });
    }

    // Helper interno atómico para acreditar sellos/puntos y verificar recompensas
    async function awardStampsToMember(
      memberId: string,
      stampsToAdd: number,
      purchaseAmount: number,
      method: string,
      note: string,
      receiptFolioHash?: string,
      bypassCooldown = false,
      extraOptions?: { markInstagramBonus?: boolean }
    ) {
      if (!memberId) {
        throw new Error("Identificador de socio no proporcionado.");
      }

      const memberRef = adminDb.collection("loyalty_members").doc(memberId);
      const txDocRef = adminDb.collection("loyalty_transactions").doc();

      const txResult = await adminDb.runTransaction(async (tx) => {
        const memberSnap = await tx.get(memberRef);
        if (!memberSnap.exists) {
          throw new Error("Socio no encontrado.");
        }

        const member = memberSnap.data() || {};
        if (!isMemberOwnedByBusiness(member, uid, targetProfileId)) {
          throw new Error("Este socio no pertenece a este comercio.");
        }

        if (extraOptions?.markInstagramBonus && member.instagramBonusClaimed) {
          throw new Error("Ya reclamaste tu sello de regalo por Instagram.");
        }

        if (receiptFolioHash) {
          const dupQuery = adminDb
            .collection("loyalty_transactions")
            .where("receiptFolioHash", "==", receiptFolioHash)
            .limit(1);
          const dupSnap = await tx.get(dupQuery);
          if (!dupSnap.empty) {
            throw new Error("⚠️ Este comprobante o boleta ya fue registrado anteriormente.");
          }
        }

        const now = new Date();
        const nowIso = now.toISOString();
        const todayChileStr = now.toLocaleDateString("en-CA", {
          timeZone: "America/Santiago",
        });

        // Validar regla de máximo 1 visita por día si aplica
        if (config.maxOnePerDay && !bypassCooldown && member.lastStampDate) {
          if (member.lastStampDate === todayChileStr) {
            throw new Error("Ya sumaste tu visita del día de hoy. ¡Te esperamos mañana para seguir sumando!");
          }
        }

        const {
          currentStamps,
          rewardsEarned,
          pendingRewards,
          unlockedTierGoalsInCycle,
          newlyUnlockedRewards,
          unlockedNewReward,
          latestRewardCode,
          goal,
        } = applyStampsAndUnlockRewards(
          resolveMemberStamps(member),
          stampsToAdd,
          member.rewardsEarned || 0,
          member.pendingRewards || [],
          member.unlockedTierGoalsInCycle || []
        );

        const updatedFields: Record<string, any> = {
          stamps: currentStamps,
          totalVisits: (member.totalVisits || 0) + 1,
          totalSpent: (member.totalSpent || 0) + (Number(purchaseAmount) || 0),
          rewardsEarned,
          pendingRewards,
          unlockedTierGoalsInCycle,
          lastVisitAt: nowIso,
          lastStampDate: todayChileStr,
        };

        if (extraOptions?.markInstagramBonus) {
          updatedFields.instagramBonusClaimed = true;
        }

        tx.update(memberRef, updatedFields);
        tx.set(txDocRef, {
          memberId,
          memberName: member.name,
          memberPhone: member.phone,
          userId: uid,
          profileId: targetProfileId,
          type: extraOptions?.markInstagramBonus ? "bonus" : "visit",
          method,
          stampsAdded: stampsToAdd,
          amount: Number(purchaseAmount) || 0,
          note,
          ...(receiptFolioHash ? { receiptFolioHash } : {}),
          status: "approved",
          createdAt: nowIso,
        });

        return {
          member: { id: memberId, ...member, ...updatedFields } as Record<string, any>,
          unlockedNewReward,
          newlyUnlockedRewards,
          latestRewardCode,
          currentStamps,
          unlockedTierGoalsInCycle,
          goal,
        };
      });

      const cardUrl = `https://fideliza.socialpilot.cl/${decodedId}?phone=${txResult.member.cleanPhone || ""}`;
      if (txResult.unlockedNewReward) {
        const unlockedLines = txResult.newlyUnlockedRewards
          .map((rw) => `🏆 *${rw.rewardTitle}* (Código: *${rw.code}*)`)
          .join("\n");
        sendWhatsAppNotification(
          txResult.member.phone,
          `🎁 *¡FELICITACIONES ${String(txResult.member.name || "").toUpperCase()}!*\n\nAlcanzaste una meta en *${business.name}* y desbloqueaste:\n${unlockedLines}\n\nMuéstralo en caja en tu próxima compra.\n\n📲 Ver mi tarjeta: ${cardUrl}`,
          config
        ).catch((err) => console.warn("[Fideliza WA] Error enviando premio:", err));
      } else {
        const { tier: nextTier } = getNextRewardTier(
          rewardTiers,
          txResult.currentStamps,
          txResult.unlockedTierGoalsInCycle
        );
        sendWhatsAppNotification(
          txResult.member.phone,
          `✅ *¡${unitLabels.stampNoun === "punto" ? "Puntos acreditados" : "Sello acreditado"} en ${business.name}!*\n\nSumaste +${stampsToAdd} ${
            stampsToAdd === 1 ? unitLabels.singular : unitLabels.plural
          }.\n📊 Tu progreso actual: *${txResult.currentStamps} de ${nextTier.goal}* para tu *${nextTier.rewardTitle}*.\n\n📲 Ver mi tarjeta: ${cardUrl}`,
          config
        ).catch((err) => console.warn("[Fideliza WA] Error enviando sello:", err));
      }

      return {
        member: txResult.member,
        unlockedNewReward: txResult.unlockedNewReward,
        newlyUnlockedRewards: txResult.newlyUnlockedRewards,
        latestRewardCode: txResult.latestRewardCode,
      };
    }

    // 2. VALIDACIÓN POR PIN DE CAJA
    if (action === "validate_pin") {
      const { allowed } = checkRateLimit(`fideliza_pin_${ip}`, 10, 60_000);
      if (!allowed) {
        return NextResponse.json(
          { error: "Demasiados intentos de PIN. Espera 1 minuto." },
          { status: 429 }
        );
      }

      const {
        memberId,
        pin,
        purchaseAmount = 0,
        bypassCooldown = false,
        fromCashier = false,
        bypassMinPurchase = false,
      } = body;

      if (!pin || String(pin).trim() !== String(config.cashierPin).trim()) {
        return NextResponse.json(
          { error: "PIN de cajero incorrecto. Solicita validación al personal del local." },
          { status: 403 }
        );
      }

      if (!fromCashier && config.allowPinValidation === false) {
        return NextResponse.json(
          { error: "La validación con PIN desde el celular del cliente está desactivada. Solicita sumar tu visita directamente en caja." },
          { status: 403 }
        );
      }

      const reqCheck = validatePurchaseRequirement(
        config,
        Number(purchaseAmount) || 0,
        Boolean(bypassMinPurchase)
      );
      if (!reqCheck.valid) {
        return NextResponse.json({ error: reqCheck.error }, { status: 400 });
      }

      const stampsToAdd = computeStampsToAdd(config, Number(purchaseAmount) || 0);

      try {
        const result = await awardStampsToMember(
          memberId,
          stampsToAdd,
          Number(purchaseAmount) || 0,
          fromCashier ? "cashier_pos" : "pin",
          fromCashier ? "Acreditado desde Terminal de Caja" : "Validado con PIN en mostrador",
          undefined,
          Boolean(bypassCooldown)
        );
        return NextResponse.json({ success: true, ...result });
      } catch (e: any) {
        const status = e.message?.includes("no pertenece") ? 403 : 400;
        return NextResponse.json({ error: e.message }, { status });
      }
    }

    // 3. VALIDACIÓN INTELIGENTE DE BOLETA / VOUCHER CON AGENTES DE VISIÓN
    if (action === "validate_receipt") {
      const { allowed } = checkRateLimit(`fideliza_ocr_${ip}`, 5, 60_000);
      if (!allowed) {
        return NextResponse.json(
          { error: "Has superado el límite de lecturas por minuto. Intenta en un momento." },
          { status: 429 }
        );
      }

      if (!config.allowReceiptOcr) {
        return NextResponse.json(
          { error: "La validación por foto de boleta no está habilitada en este comercio." },
          { status: 400 }
        );
      }

      const { memberId, imageBase64 } = body;
      if (!memberId || !imageBase64) {
        return NextResponse.json({ error: "Falta la imagen de la boleta o comprobante." }, { status: 400 });
      }

      const base64Clean = imageBase64.replace(/^data:image\/\w+;base64,/, "");
      const mimeMatch = imageBase64.match(/^data:(image\/\w+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";

      const model = getFreeModel("gemini-2.5-flash");
      const todayChile = new Date().toLocaleDateString("es-CL", { timeZone: "America/Santiago" });

      const prompt = `
Analiza esta foto de una boleta electrónica, ticket de caja, voucher de tarjeta (Transbank/Getnet/MercadoPago) o comprobante de pago.
Comercio esperado: "${business.name}" (Rubro: ${business.rubro}). Fecha actual referencial: ${todayChile}.

Evalúa estrictamente:
1. "merchantMatches": true si el nombre del comercio coincide razonablemente con "${business.name}" o si el voucher no muestra explícitamente otro comercio distinto; false si claramente pertenece a otra tienda diferente.
2. "isRecentDate": true si la fecha impresa está dentro de los últimos 7 días respecto a ${todayChile} (o si la fecha no es legible en voucher parcial); false si tiene más de 7 días.

Extrae los datos y devuelve ÚNICAMENTE un JSON válido con esta estructura exacta:
{
  "isReceipt": true/false,
  "folioOrAuthCode": "número de boleta, folio o código de autorización único (string vacío si no es legible)",
  "totalAmount": número entero con el monto total pagado en pesos (ej: 12500),
  "dateDetected": "fecha impresa en la boleta",
  "merchantDetected": "nombre del comercio en la boleta",
  "merchantMatches": true/false,
  "isRecentDate": true/false,
  "isValid": true/false,
  "rejectionReason": "explicación breve en español si no es una boleta real, es antigua, de otro comercio o ilegible"
}
`;

      let ocrResult: any = null;
      try {
        const aiRes = await model.generateContent([
          prompt,
          {
            inlineData: {
              data: base64Clean,
              mimeType,
            },
          },
        ]);
        const rawText = aiRes.response.text().replace(/```json/g, "").replace(/```/g, "").trim();
        ocrResult = JSON.parse(rawText);
      } catch (err) {
        console.error("[Fideliza OCR Error]", err);
        return NextResponse.json(
          { error: "No pudimos leer la foto con claridad. Asegúrate de que la boleta esté bien iluminada y enfocada." },
          { status: 400 }
        );
      }

      const ocrCheck = validateReceiptOcrPayload(ocrResult, config.minPurchaseAmount || 0);
      if (!ocrCheck.valid) {
        return NextResponse.json({ error: ocrCheck.error }, { status: 400 });
      }

      const detectedAmount = Number(ocrResult.totalAmount) || 0;
      const folioRaw = `${ocrResult.folioOrAuthCode || "sin_folio"}_${detectedAmount}_${ocrResult.dateDetected || ""}`;
      const receiptFolioHash = crypto
        .createHash("sha256")
        .update(`${uid}_${folioRaw}`)
        .digest("hex")
        .slice(0, 24);

      const stampsToAdd = computeStampsToAdd(config, detectedAmount);

      try {
        const result = await awardStampsToMember(
          memberId,
          stampsToAdd,
          detectedAmount,
          "receipt_ocr",
          `Boleta validada (#${ocrResult.folioOrAuthCode || "OK"} · $${detectedAmount.toLocaleString("es-CL")})`,
          receiptFolioHash
        );
        return NextResponse.json({
          success: true,
          ocrDetails: ocrResult,
          ...result,
        });
      } catch (e: any) {
        const status = e.message?.includes("no pertenece") ? 403 : 400;
        return NextResponse.json({ error: e.message }, { status });
      }
    }

    // 4. BONO POR SEGUIR EN INSTAGRAM (Atómico)
    if (action === "claim_instagram_bonus") {
      const { memberId } = body;
      if (!config.instagramBonus) {
        return NextResponse.json({ error: "Bono de Instagram no disponible." }, { status: 400 });
      }
      try {
        const result = await awardStampsToMember(
          memberId,
          1,
          0,
          "instagram_bonus",
          "Bono por seguir en Instagram",
          undefined,
          true,
          { markInstagramBonus: true }
        );
        return NextResponse.json({ success: true, ...result });
      } catch (e: any) {
        const status = e.message?.includes("no pertenece") ? 403 : 400;
        return NextResponse.json({ error: e.message }, { status });
      }
    }

    // 5. CANJEAR PREMIO EN CAJA (Transacción Atómica + Ownership + Rate Limit)
    if (action === "cashier_redeem_reward") {
      const { allowed } = checkRateLimit(`fideliza_pin_redeem_${uid}_${targetProfileId}_${ip}`, 10, 60_000);
      if (!allowed) {
        return NextResponse.json({ error: "Demasiados intentos de PIN. Espera 1 minuto." }, { status: 429 });
      }
      const { memberId, pin, rewardCode } = body;
      if (!pin || String(pin).trim() !== String(config.cashierPin).trim()) {
        return NextResponse.json({ error: "PIN de cajero inválido." }, { status: 403 });
      }

      if (!memberId || !rewardCode) {
        return NextResponse.json({ error: "Datos incompletos para canjear premio." }, { status: 400 });
      }

      const memberRef = adminDb.collection("loyalty_members").doc(memberId);
      const txDocRef = adminDb.collection("loyalty_transactions").doc();

      try {
        const redeemResult = await adminDb.runTransaction(async (tx) => {
          const memberSnap = await tx.get(memberRef);
          if (!memberSnap.exists) {
            throw new Error("Socio no encontrado.");
          }

          const member = memberSnap.data() || {};
          if (!isMemberOwnedByBusiness(member, uid, targetProfileId)) {
            throw new Error("Este socio no pertenece a este comercio.");
          }

          const pendingRewards: any[] = Array.isArray(member.pendingRewards)
            ? [...member.pendingRewards]
            : [];
          const rewardIdx = pendingRewards.findIndex(
            (r) => String(r.code || "").toUpperCase() === String(rewardCode || "").trim().toUpperCase()
          );

          if (rewardIdx === -1) {
            throw new Error("Código de premio no encontrado o ya fue canjeado.");
          }

          const redeemedItem = pendingRewards[rewardIdx];
          pendingRewards.splice(rewardIdx, 1);

          const nowIso = new Date().toISOString();
          const rewardsRedeemed = (member.rewardsRedeemed || 0) + 1;

          tx.update(memberRef, {
            pendingRewards,
            rewardsRedeemed,
            updatedAt: nowIso,
          });

          tx.set(txDocRef, {
            memberId,
            memberName: member.name,
            memberPhone: member.phone,
            userId: uid,
            profileId: targetProfileId,
            type: "redeem",
            method: "cashier_pin",
            stampsAdded: 0,
            amount: 0,
            note: `Premio canjeado: ${redeemedItem.rewardTitle} (${redeemedItem.code})`,
            status: "approved",
            createdAt: nowIso,
          });

          return {
            redeemedItem,
            member: {
              id: memberId,
              ...member,
              pendingRewards,
              rewardsRedeemed,
            } as Record<string, any>,
          };
        });

        sendWhatsAppNotification(
          redeemResult.member.phone,
          `🥳 *¡Premio Canjeado con Éxito!*\n\nHola ${redeemResult.member.name}, acabas de canjear tu *${redeemResult.redeemedItem.rewardTitle}* (Código ${redeemResult.redeemedItem.code}) en *${business.name}*.\n\n¡Gracias por preferirnos! Sigue sumando en tu tarjeta digital.`,
          config
        ).catch((err) => console.warn("[Fideliza WA] Error enviando confirmación de canje:", err));

        return NextResponse.json({
          success: true,
          redeemed: redeemResult.redeemedItem,
          member: redeemResult.member,
        });
      } catch (e: any) {
        const status = e.message?.includes("no pertenece") ? 403 : 400;
        return NextResponse.json({ error: e.message }, { status });
      }
    }

    // 6. TERMINAL DE CAJA Y CRM: LISTAR CLIENTES Y AUDITORÍA CON PIN DE CAJERO
    if (action === "cashier_list_members") {
      const { allowed } = checkRateLimit(`fideliza_cashier_${ip}`, 20, 60_000);
      if (!allowed) {
        return NextResponse.json({ error: "Demasiados intentos. Espera un momento." }, { status: 429 });
      }

      const { pin } = body;
      if (!pin || String(pin).trim() !== String(config.cashierPin).trim()) {
        return NextResponse.json({ error: "PIN de cajero incorrecto." }, { status: 403 });
      }

      const [membersSnap, txSnap] = await Promise.all([
        adminDb.collection("loyalty_members").where("userId", "==", uid).get(),
        adminDb.collection("loyalty_transactions").where("userId", "==", uid).get(),
      ]);

      const members = membersSnap.docs
        .map((d) => {
          const data = d.data() || {};
          return {
            id: d.id,
            ...data,
            stamps: resolveMemberStamps(data),
          };
        })
        .filter((m: any) => (m.profileId || "default") === targetProfileId)
        .sort((a: any, b: any) => (b.lastVisitAt || "").localeCompare(a.lastVisitAt || ""));

      const transactions = txSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((t: any) => (t.profileId || "default") === targetProfileId)
        .sort((a: any, b: any) => (b.createdAt || "").localeCompare(a.createdAt || ""))
        .slice(0, 50);

      return NextResponse.json({
        success: true,
        business,
        config: { ...config, cashierPin: undefined, evolutionApiKey: undefined },
        members,
        transactions,
      });
    }

    // 7. AJUSTE MANUAL / REVERSIÓN DE SELLOS EN CAJA O CRM
    if (action === "cashier_adjust_stamps") {
      const { allowed } = checkRateLimit(`fideliza_pin_adjust_${uid}_${targetProfileId}_${ip}`, 10, 60_000);
      if (!allowed) {
        return NextResponse.json({ error: "Demasiados intentos de PIN. Espera 1 minuto." }, { status: 429 });
      }
      const { memberId, pin, delta, reason = "" } = body;
      if (!pin || String(pin).trim() !== String(config.cashierPin).trim()) {
        return NextResponse.json({ error: "PIN de cajero incorrecto." }, { status: 403 });
      }

      const numericDelta = Number(delta);
      if (
        !memberId ||
        !Number.isInteger(numericDelta) ||
        numericDelta === 0 ||
        numericDelta < -10 ||
        numericDelta > 10
      ) {
        return NextResponse.json(
          { error: "El ajuste debe ser un número entero entre -10 y +10 (distinto de 0)." },
          { status: 400 }
        );
      }

      const memberRef = adminDb.collection("loyalty_members").doc(memberId);
      const txDocRef = adminDb.collection("loyalty_transactions").doc();

      try {
        const adjResult = await adminDb.runTransaction(async (tx) => {
          const memberSnap = await tx.get(memberRef);
          if (!memberSnap.exists) {
            throw new Error("Socio no encontrado.");
          }

          const member = memberSnap.data() || {};
          if (!isMemberOwnedByBusiness(member, uid, targetProfileId)) {
            throw new Error("Este socio no pertenece a este comercio.");
          }

          const {
            currentStamps,
            rewardsEarned,
            pendingRewards,
            unlockedTierGoalsInCycle,
            unlockedNewReward,
            latestRewardCode,
          } = applyStampsAndUnlockRewards(
            resolveMemberStamps(member),
            numericDelta,
            member.rewardsEarned || 0,
            member.pendingRewards || [],
            member.unlockedTierGoalsInCycle || []
          );

          const nowIso = new Date().toISOString();
          const cleanReason = String(reason || "").trim().slice(0, 120);
          const signLabel = numericDelta > 0 ? `+${numericDelta}` : `${numericDelta}`;

          tx.update(memberRef, {
            stamps: currentStamps,
            rewardsEarned,
            pendingRewards,
            unlockedTierGoalsInCycle,
            updatedAt: nowIso,
          });

          tx.set(txDocRef, {
            memberId,
            memberName: member.name,
            memberPhone: member.phone,
            userId: uid,
            profileId: targetProfileId,
            type: "adjustment",
            method: "cashier_adjust",
            stampsAdded: numericDelta,
            amount: 0,
            note: cleanReason
              ? `Ajuste manual (${signLabel}): ${cleanReason}`
              : `Ajuste manual de mostrador (${signLabel})`,
            status: "approved",
            createdAt: nowIso,
          });

          return {
            member: {
              id: memberId,
              ...member,
              stamps: currentStamps,
              rewardsEarned,
              pendingRewards,
            },
            unlockedNewReward,
            latestRewardCode,
          };
        });

        return NextResponse.json({ success: true, ...adjResult });
      } catch (e: any) {
        const status = e.message?.includes("no pertenece") ? 403 : 400;
        return NextResponse.json({ error: e.message }, { status });
      }
    }

    // 8. ENVIAR RECORDATORIO SEGMENTADO POR WHATSAPP (EVOLUTION API)
    if (action === "send_whatsapp_reminder") {
      const { allowed } = checkRateLimit(`fideliza_wa_rem_${ip}`, 15, 60_000);
      if (!allowed) {
        return NextResponse.json(
          { error: "Demasiados recordatorios seguidos. Espera un minuto." },
          { status: 429 }
        );
      }

      const { memberId, pin, segment = "all", customMessage = "" } = body;
      if (!pin || String(pin).trim() !== String(config.cashierPin).trim()) {
        return NextResponse.json({ error: "PIN de cajero incorrecto." }, { status: 403 });
      }

      if (!memberId) {
        return NextResponse.json({ error: "Falta identificador del socio." }, { status: 400 });
      }

      const memberRef = adminDb.collection("loyalty_members").doc(memberId);
      const memberSnap = await memberRef.get();
      if (!memberSnap.exists) {
        return NextResponse.json({ error: "Socio no encontrado." }, { status: 404 });
      }

      const member = memberSnap.data() || {};
      if (!isMemberOwnedByBusiness(member, uid, targetProfileId)) {
        return NextResponse.json({ error: "Este socio no pertenece a este comercio." }, { status: 403 });
      }

      const cardUrl = `https://fideliza.socialpilot.cl/${decodedId}?phone=${member.cleanPhone || ""}`;
      const message =
        String(customMessage || "").trim() ||
        buildSegmentReminderMessage(
          (segment as CrmSegmentKey) || "all",
          member,
          business.name,
          config,
          cardUrl
        );

      const waRes = await sendWhatsAppNotification(member.phone, message, config);
      if (!waRes.sent) {
        return NextResponse.json(
          { error: `No se pudo enviar el recordatorio: ${waRes.error || "Verifica Evolution API"}` },
          { status: 400 }
        );
      }

      const nowIso = new Date().toISOString();
      await memberRef.update({ lastReminderAt: nowIso });

      return NextResponse.json({ success: true, sent: true, lastReminderAt: nowIso });
    }

    // 9. PROBAR CONEXIÓN WHATSAPP (EVOLUTION API) DESDE EL PANEL
    if (action === "test_whatsapp") {
      const { allowed } = checkRateLimit(`fideliza_pin_testwa_${uid}_${targetProfileId}_${ip}`, 5, 60_000);
      if (!allowed) {
        return NextResponse.json({ error: "Demasiados intentos de prueba. Espera 1 minuto." }, { status: 429 });
      }
      const { pin, testPhone, whatsappSenderPhone, evolutionInstanceName, evolutionApiKey } = body;
      if (!pin || String(pin).trim() !== String(config.cashierPin).trim()) {
        return NextResponse.json({ error: "PIN inválido." }, { status: 403 });
      }
      const targetPhone = testPhone || whatsappSenderPhone || config.whatsappSenderPhone;
      if (!targetPhone) {
        return NextResponse.json(
          { error: "Ingresa un número de teléfono para enviar la prueba." },
          { status: 400 }
        );
      }

      const result = await sendWhatsAppNotification(
        targetPhone,
        `✅ *Prueba de Conexión Fideliza*\n\nEl canal de WhatsApp de *${business.name}* (${config.programName}) está correctamente conectado a Evolution API y listo para enviar sellos y premios a tus clientes.`,
        {
          whatsappSenderPhone: whatsappSenderPhone || config.whatsappSenderPhone,
          evolutionInstanceName: evolutionInstanceName || config.evolutionInstanceName,
          evolutionApiKey: evolutionApiKey || config.evolutionApiKey,
        }
      );

      if (!result.sent) {
        return NextResponse.json(
          { error: `No se pudo entregar el mensaje por Evolution API: ${result.error || "Verifica la instancia"}` },
          { status: 400 }
        );
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Acción no reconocida" }, { status: 400 });
  } catch (err: any) {
    console.error("[FIDELIZA POST ERROR]", err);
    return NextResponse.json({ error: err.message || "Error al procesar solicitud" }, { status: 500 });
  }
}
