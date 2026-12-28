import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '../../../../lib/firebase-admin';
import { decrypt, encrypt } from '../../../../lib/encryption';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

async function runRefreshAllTikTokTokens(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = req.headers.get('Authorization') || '';
      const querySecret = req.nextUrl.searchParams.get('secret') || '';
      const valid =
        authHeader === `Bearer ${cronSecret}` ||
        querySecret === cronSecret;
      if (!valid) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    if (!adminDb) {
      return NextResponse.json({ error: 'Database not available' }, { status: 500 });
    }

    const clientKey = process.env.TIKTOK_CLIENT_KEY;
    const clientSecret = process.env.TIKTOK_CLIENT_SECRET;
    if (!clientKey || !clientSecret) {
      return NextResponse.json({ error: 'TIKTOK_CLIENT_KEY/SECRET missing' }, { status: 500 });
    }

    const usersSnap = await adminDb.collection('users').get();
    const sixHoursMs = 6 * 60 * 60 * 1000;
    const now = Date.now();

    let checked = 0;
    let refreshed = 0;
    let failed = 0;

    for (const userDoc of usersSnap.docs) {
      const data = userDoc.data();
      const profiles = Array.isArray(data.profiles) ? [...data.profiles] : [];
      let userModified = false;

      for (let i = 0; i < profiles.length; i++) {
        const p = profiles[i];
        if (!p?.tiktokRefreshToken_enc || !p?.iv_tt_refresh || !p?.tag_tt_refresh) continue;

        // Si el refresh token de 365 días ya venció, no se puede renovar automáticamente
        if (typeof p.tiktokRefreshExpiresAt === 'number' && p.tiktokRefreshExpiresAt <= now) {
          continue;
        }

        // Renovar si el access token vence en menos de 6 horas, ya venció, o está marcado como expirado
        const needsRefresh =
          Boolean(p.tiktokTokenExpired) ||
          typeof p.tiktokTokenExpiresAt !== 'number' ||
          p.tiktokTokenExpiresAt <= now + sixHoursMs;

        if (!needsRefresh) continue;
        checked++;

        try {
          const refreshToken = decrypt(p.tiktokRefreshToken_enc, p.iv_tt_refresh, p.tag_tt_refresh);
          if (!refreshToken) continue;

          const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              client_key: clientKey,
              client_secret: clientSecret,
              grant_type: 'refresh_token',
              refresh_token: refreshToken,
            }).toString(),
          });

          const tokenData = await tokenRes.json().catch(() => ({}));
          if (!tokenRes.ok || !tokenData?.access_token) {
            failed++;
            console.warn(`[cron/refresh-tiktok-tokens] Fallo renovando user=${userDoc.id} profile=${p.id}:`, tokenData);
            continue;
          }

          const encAccess = encrypt(tokenData.access_token);
          const newExpiresAt = tokenData.expires_in
            ? Date.now() + tokenData.expires_in * 1000
            : Date.now() + 86400 * 1000;

          profiles[i] = {
            ...p,
            tiktokToken_enc: encAccess.encryptedData,
            iv_tt: encAccess.iv,
            tag_tt: encAccess.authTag,
            tiktokTokenExpiresAt: newExpiresAt,
            tiktokTokenExpired: false,
            ...(tokenData.refresh_token
              ? (() => {
                  const encRef = encrypt(tokenData.refresh_token);
                  return {
                    tiktokRefreshToken_enc: encRef.encryptedData,
                    iv_tt_refresh: encRef.iv,
                    tag_tt_refresh: encRef.authTag,
                  };
                })()
              : {}),
            ...(tokenData.refresh_expires_in
              ? { tiktokRefreshExpiresAt: Date.now() + tokenData.refresh_expires_in * 1000 }
              : {}),
          };

          userModified = true;
          refreshed++;
        } catch (err: any) {
          failed++;
          console.error(`[cron/refresh-tiktok-tokens] Error en user=${userDoc.id} profile=${p.id}:`, err?.message || err);
        }
      }

      if (userModified) {
        await userDoc.ref.update({ profiles });
      }
    }

    return NextResponse.json({
      success: true,
      checked,
      refreshed,
      failed,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('[cron/refresh-tiktok-tokens] Critical error:', error);
    return NextResponse.json({ error: error?.message || 'Internal error' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return runRefreshAllTikTokTokens(req);
}

export async function POST(req: NextRequest) {
  return runRefreshAllTikTokTokens(req);
}
