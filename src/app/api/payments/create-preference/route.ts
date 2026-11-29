import { NextResponse } from "next/server";
import { MercadoPagoConfig, Preference } from "mercadopago";
import { normalizePlanId, PLAN_CONFIGS, getModulesForPlan } from "../../../../lib/plans";
import { PANEL_ROUTES } from "../../../../lib/panel-routes";

export async function POST(req: Request) {
  try {
    const { planId, userId, userEmail } = await req.json();

    if (!planId || !userId) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const normalizedPlan = normalizePlanId(planId);
    if (normalizedPlan === "free") {
      return NextResponse.json({ error: "Invalid plan ID" }, { status: 400 });
    }

    const isTest = process.env.NEXT_PUBLIC_MP_ENV !== "prod";
    const accessToken =
      process.env.MP_ACCESS_TOKEN ||
      (isTest ? process.env.MP_ACCESS_TOKEN_TEST : process.env.MP_ACCESS_TOKEN_PROD);

    if (!accessToken) {
      console.error("Missing MP_ACCESS_TOKEN in env");
      return NextResponse.json({ error: "Configuration error" }, { status: 500 });
    }

    const { adminDb } = await import("../../../../lib/firebase-admin");
    let dbPlanConfig: any = null;
    if (adminDb) {
      const plansSnap = await adminDb.collection("system_config").doc("plans").get();
      if (plansSnap.exists) {
        const plansData = plansSnap.data();
        dbPlanConfig = plansData?.[normalizedPlan] || plansData?.[planId] || null;
      }
    }

    const staticPlan = PLAN_CONFIGS[normalizedPlan];
    const title = `Suscripción SocialPilot ${dbPlanConfig?.name || staticPlan.name} - Santisoft`;
    const unitPrice = Number(dbPlanConfig?.price || staticPlan.priceClp);

    const client = new MercadoPagoConfig({ accessToken, options: { timeout: 5000 } });
    const preference = new Preference(client);

    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://socialpilot.cl").replace(/\/$/, "");

    const body = {
      items: [
        {
          id: normalizedPlan,
          title,
          quantity: 1,
          unit_price: unitPrice,
          currency_id: "CLP",
        },
      ],
      payer: {
        email: userEmail || "usuario@ejemplo.com",
      },
      back_urls: {
        success: `${baseUrl}${PANEL_ROUTES.planesExito}?payment=success`,
        failure: `${baseUrl}${PANEL_ROUTES.planesError}?payment=failure`,
        pending: `${baseUrl}${PANEL_ROUTES.planes}?payment=pending`,
      },
      auto_return: "approved" as "approved" | "all" | undefined,
      notification_url: `${baseUrl}/api/webhooks/mercadopago`,
      external_reference: `${userId}|${normalizedPlan}|monthly`,
      metadata: {
        user_id: userId,
        plan_id: normalizedPlan,
        included_modules: getModulesForPlan(normalizedPlan),
      },
    };

    const result = await preference.create({ body });
    return NextResponse.json({ initPoint: result.init_point || result.sandbox_init_point });
  } catch (error) {
    console.error("Error creating preference:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
