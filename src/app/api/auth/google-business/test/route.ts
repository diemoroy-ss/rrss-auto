export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "../../../../../lib/firebase-admin";
import { decrypt, encrypt } from "../../../../../lib/encryption";

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Token de sesión no proporcionado" }, { status: 401 });
    }

    const idToken = authHeader.split("Bearer ")[1];
    const decoded = await adminAuth.verifyIdToken(idToken);
    const uid = decoded.uid;

    const body = await req.json().catch(() => ({}));
    const profileId = body.profileId || "default";

    const userRef = adminDb.collection("users").doc(uid);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
      return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
    }

    const userData = userSnap.data() || {};
    const profiles: any[] = Array.isArray(userData.profiles) ? userData.profiles : [];
    const pIdx = profiles.findIndex((p: any) => p.id === profileId);
    const targetProfile = pIdx !== -1 ? profiles[pIdx] : profiles[0] || userData;

    const gbTokenEnc = targetProfile.googleBusinessToken_enc || userData.googleBusinessToken_enc;
    const ivGb = targetProfile.iv_gb || userData.iv_gb;
    const tagGb = targetProfile.tag_gb || userData.tag_gb;

    const gbRefreshEnc =
      targetProfile.googleBusinessRefreshToken_enc || userData.googleBusinessRefreshToken_enc;
    const ivGbRef = targetProfile.iv_gb_refresh || userData.iv_gb_refresh;
    const tagGbRef = targetProfile.tag_gb_refresh || userData.tag_gb_refresh;

    if (!gbTokenEnc || !ivGb || !tagGb) {
      return NextResponse.json(
        {
          ok: false,
          step: "no_token",
          message:
            "No hay un token guardado para Google Business Profile en este negocio. Haz clic en 'Conectar con Google' primero.",
        },
        { status: 400 }
      );
    }

    let accessToken = "";
    let refreshToken = "";
    try {
      accessToken = decrypt(gbTokenEnc, ivGb, tagGb);
      if (gbRefreshEnc && ivGbRef && tagGbRef) {
        refreshToken = decrypt(gbRefreshEnc, ivGbRef, tagGbRef);
      }
    } catch (err: any) {
      return NextResponse.json(
        {
          ok: false,
          step: "decrypt_error",
          message:
            "No se pudo desencriptar el token guardado. Haz clic en 'Actualizar' para volver a autorizar tu cuenta de Google.",
        },
        { status: 400 }
      );
    }

    // Helper para renovar access_token si expiró
    const tryRefreshAccessToken = async (): Promise<string | null> => {
      if (!refreshToken || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
        return null;
      }
      try {
        const res = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: process.env.GOOGLE_CLIENT_ID,
            client_secret: process.env.GOOGLE_CLIENT_SECRET,
            refresh_token: refreshToken,
            grant_type: "refresh_token",
          }),
        });
        const data = await res.json();
        if (!data.access_token) return null;

        const encNew = encrypt(data.access_token);
        if (pIdx !== -1) {
          profiles[pIdx] = {
            ...profiles[pIdx],
            googleBusinessToken_enc: encNew.encryptedData,
            iv_gb: encNew.iv,
            tag_gb: encNew.authTag,
          };
          await userRef.update({ profiles });
        }
        return data.access_token;
      } catch {
        return null;
      }
    };

    // 1. Verificar identidad OAuth (userinfo)
    let userInfoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (userInfoRes.status === 401 && refreshToken) {
      const refreshed = await tryRefreshAccessToken();
      if (refreshed) {
        accessToken = refreshed;
        userInfoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
      }
    }

    const userInfo = await userInfoRes.json().catch(() => ({}));
    if (!userInfoRes.ok || userInfo.error) {
      return NextResponse.json({
        ok: false,
        step: "oauth_expired",
        message:
          "El token de Google expiró y no pudo renovarse automáticamente. Haz clic en 'Actualizar' para reconectar tu cuenta.",
      });
    }

    const googleEmail = userInfo.email || "Correo no disponible";
    const googleUserName = userInfo.name || "Usuario Google";

    // 2. Consultar My Business Account Management API
    const accRes = await fetch("https://mybusinessaccountmanagement.googleapis.com/v1/accounts", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const accData = await accRes.json().catch(() => ({}));

    if (!accRes.ok || accData.error) {
      const code = accData.error?.code || accRes.status;
      const rawMsg: string = accData.error?.message || `HTTP ${accRes.status}`;
      const isQuotaZero =
        code === 429 ||
        rawMsg.toLowerCase().includes("quota") ||
        rawMsg.toLowerCase().includes("rate_limit");
      const isApiDisabled =
        code === 403 &&
        (rawMsg.toLowerCase().includes("has not been used") ||
          rawMsg.toLowerCase().includes("disabled") ||
          rawMsg.toLowerCase().includes("accessnotconfigured"));

      let friendlyMessage = `Google respondió (${code}): ${rawMsg}`;
      if (isQuotaZero) {
        friendlyMessage = `✅ El login OAuth funciona (${googleEmail}), pero Google rechazó la consulta por Cuota 0 (429 Quota Exceeded).\n\n¿Por qué ocurre esto? En Google Cloud Console, las APIs de Google Business Profile vienen con límite de 0 solicitudes por minuto hasta que Google aprueba el formulario de acceso a la API de GBP para tu proyecto.`;
      } else if (isApiDisabled) {
        friendlyMessage = `✅ El login OAuth funciona (${googleEmail}), pero falta habilitar la API "My Business Account Management API" en tu proyecto de Google Cloud Console.\n\nDetalle técnico: ${rawMsg}`;
      }

      return NextResponse.json({
        ok: false,
        step: isQuotaZero ? "quota_zero" : isApiDisabled ? "api_disabled" : "accounts_error",
        googleEmail,
        googleUserName,
        rawError: rawMsg,
        message: friendlyMessage,
      });
    }

    const accounts: any[] = accData.accounts || [];
    if (accounts.length === 0) {
      return NextResponse.json({
        ok: false,
        step: "no_accounts",
        googleEmail,
        googleUserName,
        message: `✅ Las APIs de Google Cloud están activas y con cuota, pero la cuenta conectada (${googleEmail}) no tiene ninguna cuenta comercial de Google Business Profile asociada.`,
      });
    }

    // 3. Consultar Locales (Locations) en My Business Business Information API
    const discoveredLocations: Array<{
      accountName: string;
      locationName: string;
      title: string;
      parentPath: string;
    }> = [];

    let locationApiError: string | null = null;

    for (const acc of accounts) {
      const locRes = await fetch(
        `https://mybusinessbusinessinformation.googleapis.com/v1/${acc.name}/locations?readMask=name,title`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      const locData = await locRes.json().catch(() => ({}));
      if (!locRes.ok || locData.error) {
        locationApiError = locData.error?.message || `HTTP ${locRes.status}`;
        continue;
      }
      const locs: any[] = locData.locations || [];
      for (const l of locs) {
        discoveredLocations.push({
          accountName: acc.name,
          locationName: l.name,
          title: l.title || l.name,
          parentPath: `${acc.name}/${l.name}`,
        });
      }
    }

    if (discoveredLocations.length === 0) {
      if (locationApiError) {
        return NextResponse.json({
          ok: false,
          step: "locations_api_error",
          googleEmail,
          googleUserName,
          rawError: locationApiError,
          message: `✅ Cuenta comercial encontrada (${accounts[0].accountName || accounts[0].name}), pero falló la lectura de locales en "My Business Business Information API": ${locationApiError}`,
        });
      }

      return NextResponse.json({
        ok: false,
        step: "no_locations",
        googleEmail,
        googleUserName,
        message: `✅ Las APIs de Google Cloud responden correctamente para ${googleEmail}, pero no se encontraron fichas/locales verificados dentro de tu cuenta de Google Business Profile.`,
      });
    }

    // 4. Actualizar el nombre real del local en el perfil del usuario
    const primaryLocation = discoveredLocations[0];
    if (pIdx !== -1) {
      profiles[pIdx] = {
        ...profiles[pIdx],
        googleBusinessName: primaryLocation.title,
        googleBusinessLocationPath: primaryLocation.parentPath,
        googleBusinessConnected: true,
      };
      await userRef.update({ profiles });
    }

    const locationNamesList = discoveredLocations.map((l) => `• ${l.title}`).join("\n");

    return NextResponse.json({
      ok: true,
      step: "active",
      googleEmail,
      googleUserName,
      accountsCount: accounts.length,
      locationsCount: discoveredLocations.length,
      locations: discoveredLocations,
      primaryLocationTitle: primaryLocation.title,
      message: `✅ ¡Conexión 100% activa y lista para publicar!\n\nCuenta Google: ${googleEmail}\nLocales detectados en Google Maps (${discoveredLocations.length}):\n${locationNamesList}`,
    });
  } catch (error: any) {
    console.error("[GBP Test Error]:", error);
    return NextResponse.json(
      {
        ok: false,
        step: "server_error",
        message: error.message || "Error interno al verificar Google Business Profile",
      },
      { status: 500 }
    );
  }
}
