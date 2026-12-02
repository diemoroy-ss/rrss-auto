export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "../../../../lib/firebase-admin";
import { decrypt, encrypt } from "../../../../lib/encryption";

export interface NetworkTokenStatus {
  connected: boolean;
  valid: boolean;
  expired: boolean;
  autoRefreshed?: boolean;
  expiresAt?: number | null;
  accountName?: string;
  message?: string;
}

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
    if (pIdx === -1) {
      return NextResponse.json({ error: "Perfil no encontrado" }, { status: 404 });
    }

    const p = { ...profiles[pIdx] };
    let profileModified = false;

    const results: Record<"meta" | "tiktok" | "linkedin", NetworkTokenStatus> = {
      meta: { connected: false, valid: false, expired: false },
      tiktok: { connected: false, valid: false, expired: false },
      linkedin: { connected: false, valid: false, expired: false },
    };

    const expiredNetworks: string[] = [];

    // =========================================================================
    // 1. VALIDAR META (FACEBOOK & INSTAGRAM)
    // =========================================================================
    if (p.facebookToken_enc || p.instagramToken_enc) {
      results.meta.connected = true;
      results.meta.accountName =
        p.facebookPageName || (p.instagramUsername ? `@${p.instagramUsername}` : "Meta");
      results.meta.expiresAt = p.metaTokenExpiresAt || null;

      let fbToken = "";
      try {
        if (p.facebookToken_enc && p.iv_fb && p.tag_fb) {
          fbToken = decrypt(p.facebookToken_enc, p.iv_fb, p.tag_fb);
        } else if (p.instagramToken_enc && p.iv_ig && p.tag_ig) {
          fbToken = decrypt(p.instagramToken_enc, p.iv_ig, p.tag_ig);
        }
      } catch {
        fbToken = "";
      }

      const clockExpired =
        typeof p.metaTokenExpiresAt === "number" && p.metaTokenExpiresAt <= Date.now();

      if (!fbToken || clockExpired) {
        results.meta.valid = false;
        results.meta.expired = true;
        results.meta.message =
          "Tu token de Meta (Facebook / Instagram) expiró. Haz clic en 'Reconectar ahora' para renovarlo.";
        if (!p.metaTokenExpired) {
          p.metaTokenExpired = true;
          profileModified = true;
        }
        expiredNetworks.push("Meta (Facebook/Instagram)");
      } else {
        try {
          const targetId = p.facebookPageId || "me";
          const fbRes = await fetch(
            `https://graph.facebook.com/v19.0/${encodeURIComponent(targetId)}?fields=id,name&access_token=${encodeURIComponent(fbToken)}`
          );
          const fbData = await fbRes.json().catch(() => ({}));

          if (!fbRes.ok || fbData.error) {
            results.meta.valid = false;
            results.meta.expired = true;
            results.meta.message =
              fbData.error?.code === 190
                ? "Tu sesión de Meta caducó o cambió de permisos. Reconecta tu cuenta para seguir publicando."
                : `Meta requiere reconexión (${fbData.error?.message || "Token inválido"}).`;

            p.metaTokenExpired = true;
            p.metaTokenExpiresAt = Date.now() - 1000;
            results.meta.expiresAt = p.metaTokenExpiresAt;
            profileModified = true;
            expiredNetworks.push("Meta (Facebook/Instagram)");
          } else {
            results.meta.valid = true;
            results.meta.expired = false;
            if (p.metaTokenExpired) {
              p.metaTokenExpired = false;
              profileModified = true;
            }
          }
        } catch {
          // Error de red transitorio: no invalidar token guardado si el reloj sigue vigente
          results.meta.valid = !clockExpired;
          results.meta.expired = clockExpired;
        }
      }
    }

    // =========================================================================
    // 2. VALIDAR Y AUTO-RENOVAR TIKTOK (Token 24h + Refresh Token 365d)
    // =========================================================================
    if (p.tiktokToken_enc) {
      results.tiktok.connected = true;
      results.tiktok.accountName = p.tiktokUsername || "TikTok";
      results.tiktok.expiresAt = p.tiktokRefreshExpiresAt || p.tiktokTokenExpiresAt || null;

      let ttToken = "";
      let ttRefresh = "";
      try {
        if (p.tiktokToken_enc && p.iv_tt && p.tag_tt) {
          ttToken = decrypt(p.tiktokToken_enc, p.iv_tt, p.tag_tt);
        }
        if (p.tiktokRefreshToken_enc && p.iv_tt_refresh && p.tag_tt_refresh) {
          ttRefresh = decrypt(p.tiktokRefreshToken_enc, p.iv_tt_refresh, p.tag_tt_refresh);
        }
      } catch {
        ttToken = "";
      }

      const tryRefreshTikTokToken = async (): Promise<boolean> => {
        if (
          !ttRefresh ||
          !process.env.TIKTOK_CLIENT_KEY ||
          !process.env.TIKTOK_CLIENT_SECRET
        ) {
          return false;
        }
        try {
          const tokenRes = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              client_key: process.env.TIKTOK_CLIENT_KEY,
              client_secret: process.env.TIKTOK_CLIENT_SECRET,
              grant_type: "refresh_token",
              refresh_token: ttRefresh,
            }).toString(),
          });
          const tokenData = await tokenRes.json().catch(() => ({}));
          if (tokenData.error || !tokenData.access_token) {
            return false;
          }

          const encNewAccess = encrypt(tokenData.access_token);
          const newExpiresAt = tokenData.expires_in
            ? Date.now() + tokenData.expires_in * 1000
            : Date.now() + 86400 * 1000;

          p.tiktokToken_enc = encNewAccess.encryptedData;
          p.iv_tt = encNewAccess.iv;
          p.tag_tt = encNewAccess.authTag;
          p.tiktokTokenExpiresAt = newExpiresAt;
          p.tiktokTokenExpired = false;

          if (tokenData.refresh_token) {
            const encNewRef = encrypt(tokenData.refresh_token);
            p.tiktokRefreshToken_enc = encNewRef.encryptedData;
            p.iv_tt_refresh = encNewRef.iv;
            p.tag_tt_refresh = encNewRef.authTag;
          }
          if (tokenData.refresh_expires_in) {
            p.tiktokRefreshExpiresAt = Date.now() + tokenData.refresh_expires_in * 1000;
          }

          ttToken = tokenData.access_token;
          results.tiktok.expiresAt = p.tiktokRefreshExpiresAt || newExpiresAt;
          results.tiktok.autoRefreshed = true;
          profileModified = true;
          return true;
        } catch {
          return false;
        }
      };

      const isTtClockExpired =
        typeof p.tiktokTokenExpiresAt === "number" &&
        p.tiktokTokenExpiresAt <= Date.now() + 5 * 60 * 1000; // Renovar si expira en menos de 5 min

      let refreshedOk = false;
      if (isTtClockExpired || !ttToken) {
        refreshedOk = await tryRefreshTikTokToken();
      }

      if (ttToken) {
        try {
          const ttRes = await fetch(
            "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name",
            {
              headers: { Authorization: `Bearer ${ttToken}` },
            }
          );
          const ttData = await ttRes.json().catch(() => ({}));
          const errCode = ttData?.error?.code;

          if (!ttRes.ok || (errCode && errCode !== "ok")) {
            // Intentar auto-refresh si no lo habíamos intentado aún
            if (!refreshedOk && ttRefresh) {
              refreshedOk = await tryRefreshTikTokToken();
            }

            if (refreshedOk) {
              results.tiktok.valid = true;
              results.tiktok.expired = false;
              results.tiktok.message = "Token de TikTok renovado automáticamente por 24h más.";
            } else {
              results.tiktok.valid = false;
              results.tiktok.expired = true;
              results.tiktok.message =
                "Tu token de TikTok (24 horas) expiró. Haz clic en 'Reconectar ahora' para volver a vincular tu cuenta.";
              p.tiktokTokenExpired = true;
              p.tiktokTokenExpiresAt = Date.now() - 1000;
              results.tiktok.expiresAt = p.tiktokTokenExpiresAt;
              profileModified = true;
              expiredNetworks.push("TikTok");
            }
          } else {
            results.tiktok.valid = true;
            results.tiktok.expired = false;
            if (p.tiktokTokenExpired) {
              p.tiktokTokenExpired = false;
              profileModified = true;
            }
          }
        } catch {
          results.tiktok.valid = !isTtClockExpired || refreshedOk;
          results.tiktok.expired = isTtClockExpired && !refreshedOk;
        }
      } else {
        results.tiktok.valid = false;
        results.tiktok.expired = true;
        results.tiktok.message =
          "Tu sesión de TikTok expiró. Reconecta tu cuenta para continuar publicando.";
        p.tiktokTokenExpired = true;
        p.tiktokTokenExpiresAt = Date.now() - 1000;
        results.tiktok.expiresAt = p.tiktokTokenExpiresAt;
        profileModified = true;
        expiredNetworks.push("TikTok");
      }
    }

    // =========================================================================
    // 3. VALIDAR LINKEDIN
    // =========================================================================
    if (p.linkedinUserToken_enc) {
      results.linkedin.connected = true;
      results.linkedin.accountName = p.linkedinCompanyUrn ? "Página de Empresa" : "Perfil Personal";

      let liToken = "";
      try {
        if (p.linkedinUserToken_enc && p.iv_li_user && p.tag_li_user) {
          liToken = decrypt(p.linkedinUserToken_enc, p.iv_li_user, p.tag_li_user);
        }
      } catch {
        liToken = "";
      }

      if (!liToken) {
        results.linkedin.valid = false;
        results.linkedin.expired = true;
        results.linkedin.message = "El token de LinkedIn expiró. Reconecta tu cuenta.";
        p.linkedinTokenExpired = true;
        profileModified = true;
        expiredNetworks.push("LinkedIn");
      } else {
        try {
          const liRes = await fetch("https://api.linkedin.com/v2/userinfo", {
            headers: { Authorization: `Bearer ${liToken}` },
          });
          if (liRes.status === 401 || liRes.status === 403) {
            results.linkedin.valid = false;
            results.linkedin.expired = true;
            results.linkedin.message = "Tu sesión de LinkedIn expiró. Reconecta tu cuenta.";
            p.linkedinTokenExpired = true;
            profileModified = true;
            expiredNetworks.push("LinkedIn");
          } else {
            results.linkedin.valid = true;
            results.linkedin.expired = false;
            if (p.linkedinTokenExpired) {
              p.linkedinTokenExpired = false;
              profileModified = true;
            }
          }
        } catch {
          results.linkedin.valid = true;
          results.linkedin.expired = false;
        }
      }
    }

    if (profileModified) {
      profiles[pIdx] = p;
      await userRef.update({ profiles });
    }

    return NextResponse.json({
      ok: true,
      hasExpiredTokens: expiredNetworks.length > 0,
      expiredNetworks,
      results,
    });
  } catch (error: any) {
    console.error("[social-auth/verify] Error:", error);
    return NextResponse.json(
      { error: error.message || "Error al verificar tokens de redes sociales" },
      { status: 500 }
    );
  }
}
