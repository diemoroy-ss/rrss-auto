import { NextResponse } from "next/server";
import { MercadoPagoConfig, Payment, PreApproval } from "mercadopago";
import { adminDb } from "../../../../lib/firebase-admin";
import { normalizePlanId, PlanId, getModulesForPlan } from "../../../../lib/plans";

function parseExternalReference(rawRef?: string | null): {
  userId: string;
  refPlan?: string;
  billingType: "annual_single" | "annual_monthly" | "monthly";
} {
  if (!rawRef) return { userId: "", billingType: "monthly" };
  if (rawRef.includes("|")) {
    const [uid, planPart, billingPart] = rawRef.split("|");
    const billingType =
      billingPart === "annual_single"
        ? "annual_single"
        : billingPart === "annual_monthly"
        ? "annual_monthly"
        : "monthly";
    return { userId: uid.trim(), refPlan: planPart?.trim(), billingType };
  }
  const isAnnualSingle = rawRef.endsWith("_annual_single");
  const isAnnualMonthly = rawRef.endsWith("_annual_monthly");
  const cleanUserId = rawRef.replace(/_(annual_single|annual_monthly|monthly)$/, "");
  return {
    userId: cleanUserId.trim(),
    billingType: isAnnualSingle ? "annual_single" : isAnnualMonthly ? "annual_monthly" : "monthly",
  };
}

function detectPlanFromWebhook(
  rawPlan?: string | null,
  amount?: number | null,
  isAnnualSingle: boolean = false
): PlanId {
  if (rawPlan) {
    const clean = String(rawPlan).toLowerCase().trim();
    if (clean.includes("qr_fideliza") || clean.includes("combo_local") || clean.includes("combo local")) {
      return "qr_fideliza";
    }
    if (clean.includes("carta_qr") || clean.includes("carta digital") || clean.includes("menu_qr")) {
      return "carta_qr";
    }
    if (clean.includes("fideliza") && !clean.includes("crecimiento") && !clean.includes("escala")) {
      return "fideliza";
    }
    if (clean.includes("piloto") || clean.includes("automatico") || clean.includes("business") || clean.includes("agency")) {
      return "piloto_automatico";
    }
    if (clean.includes("escala") || clean.includes("scale") || clean.includes("multicanal")) {
      return "escala";
    }
    if (clean.includes("crecimiento") || clean.includes("growth") || clean.includes("pro")) {
      return "crecimiento";
    }
    if (clean.includes("esencial") || clean.includes("presencia") || clean.includes("starter")) {
      return "esencial";
    }
    return normalizePlanId(clean);
  }

  if (amount) {
    if (isAnnualSingle) {
      if (amount >= 2000000) return "piloto_automatico";
      if (amount >= 1400000) return "escala";
      if (amount >= 800000) return "crecimiento";
      if (amount >= 400000) return "esencial";
      if (amount >= 260000) return "qr_fideliza";
      if (amount >= 190000) return "fideliza";
      return "carta_qr";
    }
    if (amount >= 200000) return "piloto_automatico";
    if (amount >= 135000) return "escala";
    if (amount >= 75000) return "crecimiento";
    if (amount >= 40000) return "esencial";
    if (amount >= 25000) return "qr_fideliza";
    if (amount >= 17000) return "fideliza";
    return "carta_qr";
  }

  return "esencial";
}

const PLAN_HIERARCHY: Record<PlanId, number> = {
  free: 0,
  carta_qr: 1,
  fideliza: 1,
  qr_fideliza: 2,
  esencial: 3,
  crecimiento: 4,
  escala: 5,
  piloto_automatico: 6,
};

async function applyPlanAndModulesToUser(
  userId: string,
  detectedPlan: PlanId,
  extraUserFields: Record<string, any>
) {
  if (!adminDb || !userId) return;
  const userRef = adminDb.collection("users").doc(userId);
  const userSnap = await userRef.get();
  const existingData = userSnap.exists ? userSnap.data() || {} : {};
  const planModules = getModulesForPlan(detectedPlan);

  const existingPlanId = existingData.plan ? normalizePlanId(existingData.plan) : "free";
  const existingSubStatus = String(existingData.subscriptionStatus || "").toLowerCase();
  const hasActivePaidPlan =
    existingPlanId !== "free" &&
    existingSubStatus !== "cancelled" &&
    existingSubStatus !== "expired" &&
    existingSubStatus !== "suspended";

  const isStandaloneLocalAddon =
    detectedPlan === "carta_qr" || detectedPlan === "fideliza" || detectedPlan === "qr_fideliza";

  // Si ya tiene un plan superior activo (ej. Marketing Esencial) y compra un módulo local adicional,
  // conservamos su plan principal y hacemos merge lógico (OR) de módulos contratados.
  const prevModules = existingData.contractedModules || {};
  const mergedModules =
    hasActivePaidPlan && isStandaloneLocalAddon
      ? {
          marketing: Boolean(prevModules.marketing) || Boolean(planModules.marketing),
          qr: Boolean(prevModules.qr) || Boolean(planModules.qr),
          fideliza: Boolean(prevModules.fideliza) || Boolean(planModules.fideliza),
        }
      : planModules;

  const finalPlan: PlanId =
    hasActivePaidPlan &&
    isStandaloneLocalAddon &&
    PLAN_HIERARCHY[existingPlanId] > PLAN_HIERARCHY[detectedPlan]
      ? existingPlanId
      : detectedPlan;

  const payload: Record<string, any> = {
    plan: finalPlan,
    contractedModules: mergedModules,
    ...extraUserFields,
  };

  if (mergedModules.qr) {
    payload.menuDigitalEnabled = true;
  }
  if (mergedModules.fideliza) {
    payload.fidelizacionEnabled = true;
  }

  // Sincronizar también el perfil principal (si existe) para que ProfileContext refleje de inmediato los módulos comprados
  if (Array.isArray(existingData.profiles) && existingData.profiles.length > 0) {
    payload.profiles = existingData.profiles.map((prof: any, index: number) => {
      if (index !== 0) return prof;
      return {
        ...prof,
        contractedModules: mergedModules,
        ...(mergedModules.qr && prof.menuDigitalEnabled !== false ? { menuDigitalEnabled: true } : {}),
        ...(mergedModules.fideliza && prof.fidelizacionEnabled !== false ? { fidelizacionEnabled: true } : {}),
      };
    });
  }

  await userRef.set(payload, { merge: true });
}

export async function POST(req: Request) {
  try {
    const url = new URL(req.url);
    const dataId = url.searchParams.get("data.id") || url.searchParams.get("id");

    let body: any = {};
    try {
      body = await req.json();
    } catch {}

    // El tipo de notificación puede venir en el body (webhook) o query param (IPN)
    const type = body?.type || body?.topic || url.searchParams.get("type") || url.searchParams.get("topic");
    const paymentId = body?.data?.id || dataId;

    if (!paymentId) {
      return NextResponse.json({ message: "No payment/preapproval ID provided." }, { status: 200 });
    }

    const isTest = process.env.NEXT_PUBLIC_MP_ENV !== "prod";
    const accessToken = isTest ? process.env.MP_ACCESS_TOKEN_TEST : process.env.MP_ACCESS_TOKEN_PROD;

    if (!accessToken) {
      console.error("Webhook: MP_ACCESS_TOKEN faltante.");
      return new NextResponse("Server Configuration Error", { status: 500 });
    }

    const client = new MercadoPagoConfig({ accessToken, options: { timeout: 5000 } });

    // CASO 1: Cobro Efectivo (Pago Único o Cuota de Suscripción)
    if (type === "payment" || !type) {
      const payment = new Payment(client);
      const paymentData = await payment.get({ id: paymentId });

      if (paymentData && paymentData.status === "approved") {
        const { userId, refPlan, billingType } = parseExternalReference(paymentData.external_reference);
        const amount = paymentData.transaction_amount;
        const status = paymentData.status;
        const isAnnualSingle =
          billingType === "annual_single" || paymentData.metadata?.billing_type === "annual_single";

        if (userId && adminDb) {
          const rawPlan =
            paymentData.metadata?.plan_id ||
            refPlan ||
            (paymentData.additional_info?.items?.[0] as any)?.id ||
            paymentData.description;

          const detectedPlan = detectPlanFromWebhook(rawPlan, amount, isAnnualSingle);
          const paymentDocId = `mp_${String(paymentData.id)}`;
          const paymentDocRef = adminDb.collection("payments").doc(paymentDocId);

          // Idempotencia atómica: evitar procesar dos veces el mismo pago en reintentos de Mercado Pago
          const alreadyProcessed = await adminDb.runTransaction(async (tx) => {
            const existingPayment = await tx.get(paymentDocRef);
            if (existingPayment.exists && existingPayment.data()?.status === "approved") {
              return true;
            }
            tx.set(
              paymentDocRef,
              {
                userId,
                paymentId: paymentData.id,
                planId: detectedPlan,
                amount,
                currency: paymentData.currency_id,
                status,
                billingType,
                date: new Date().toISOString(),
                type: "payment",
                description: paymentData.description || "Pago SocialPilot",
              },
              { merge: true }
            );
            return false;
          });

          if (alreadyProcessed) {
            console.log(`Webhook: Pago ${paymentData.id} ya procesado anteriormente. Ignorando duplicado.`);
            return NextResponse.json({ success: true, duplicate: true }, { status: 200 });
          }

          const expiryDate = new Date();
          expiryDate.setDate(expiryDate.getDate() + (isAnnualSingle ? 367 : 32));
          const isoExpiry = expiryDate.toISOString();

          await applyPlanAndModulesToUser(userId, detectedPlan, {
            subscriptionStatus: "active",
            billingCycle: isAnnualSingle ? "anual" : "mensual",
            lastPaymentDate: new Date().toISOString(),
            planExpiry: isoExpiry,
            planEndDate: isoExpiry.split("T")[0],
          });

          console.log(
            `Webhook: Pago aprobado para usuario ${userId} por ${amount}. Plan asignado: ${detectedPlan} (vence: ${isoExpiry})`
          );
        }
      }
    }

    // CASO 2: Evento de Suscripción (PreApproval)
    if (type === "preapproval" || type === "subscription_preapproval") {
      const preApproval = new PreApproval(client);
      const paData = await preApproval.get({ id: paymentId });

      if (paData) {
        const { userId, refPlan, billingType } = parseExternalReference(paData.external_reference);
        const rawPlan = refPlan || paData.reason || "";

        if (userId && adminDb) {
          if (paData.status === "authorized") {
            const detectedPlan = detectPlanFromWebhook(
              rawPlan,
              paData.auto_recurring?.transaction_amount,
              false
            );

            const expiryDate = new Date();
            expiryDate.setDate(expiryDate.getDate() + 32);
            const isoExpiry = expiryDate.toISOString();

            await applyPlanAndModulesToUser(userId, detectedPlan, {
              subscriptionId: paData.id,
              subscriptionStatus: paData.status,
              billingCycle: billingType === "annual_monthly" ? "anual" : "mensual",
              lastPaymentDate: new Date().toISOString(),
              planExpiry: isoExpiry,
              planEndDate: isoExpiry.split("T")[0],
            });

            console.log(`Webhook: Suscripción ${paData.id} autorizada para usuario ${userId} (${detectedPlan})`);
          } else if (paData.status === "cancelled" || paData.status === "paused") {
            await adminDb.collection("users").doc(userId).set(
              {
                subscriptionStatus: paData.status,
              },
              { merge: true }
            );
            console.log(`Webhook: Suscripción ${paData.id} marcada como ${paData.status} para usuario ${userId}`);
          }
        }
      }
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Webhook Mercado Pago Error:", error);
    return NextResponse.json({ error: "Internal Error handled" }, { status: 200 });
  }
}
