import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { adminAuth, adminDb } from '../../../../lib/firebase-admin';
import {
  resolveAuthorizedTargetUser,
  TARGET_USER_HEADER,
} from '../../../../lib/delegated-access-server';

export const dynamic = 'force-dynamic';

function stripUndefinedDeep(value: any): any {
  if (Array.isArray(value)) {
    return value.filter((item) => item !== undefined).map((item) => stripUndefinedDeep(item));
  }
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const cleaned: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) cleaned[k] = stripUndefinedDeep(v);
    }
    return cleaned;
  }
  return value;
}

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const idToken = authHeader.split('Bearer ')[1];
    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(idToken);
    } catch {
      return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
    }

    if (!adminDb) {
      return NextResponse.json({ error: 'Base de datos no disponible' }, { status: 500 });
    }

    const requestedTargetUid = req.headers.get(TARGET_USER_HEADER);
    const targetAuth = await resolveAuthorizedTargetUser({
      callerUid: decoded.uid,
      callerEmail: decoded.email,
      requestedTargetUid,
    });
    if (!targetAuth.authorized) {
      return NextResponse.json(
        { error: targetAuth.error || 'No autorizado' },
        { status: targetAuth.status || 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const profileId = searchParams.get('profileId');

    const snap = await adminDb
      .collection('shared_strategies')
      .where('userId', '==', targetAuth.effectiveUserId)
      .get();

    const items = snap.docs
      .map((d) => {
        const data = d.data() || {};
        return {
          token: data.token || d.id,
          profileId: data.profileId || 'default',
          brandName: data.brandName || 'Tu Marca',
          goalTitle: data.goalTitle || 'Planificación Estratégica',
          status: data.status || 'pending',
          channel: data.channel || 'link',
          recipientEmail: data.recipientEmail || null,
          postsCount: Array.isArray(data.posts) ? data.posts.length : 0,
          createdAt: data.createdAt || null,
          approvedAt: data.approvedAt || null,
          approvedByName: data.approvedByName || null,
          scheduledCount: data.scheduledCount || 0,
        };
      })
      .filter((item) => !profileId || item.profileId === profileId)
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    return NextResponse.json({ success: true, strategies: items });
  } catch (error: any) {
    console.error('[STRATEGY SHARE GET] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Error al cargar estrategias enviadas' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const idToken = authHeader.split('Bearer ')[1];
    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(idToken);
    } catch {
      return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
    }

    if (!adminDb) {
      return NextResponse.json({ error: 'Base de datos no disponible' }, { status: 500 });
    }

    const body = await req.json();
    const {
      profileId = 'default',
      brandName = 'Tu Marca',
      brandLogo = null,
      goalTitle = 'Planificación Estratégica',
      startDate,
      startTime = '10:00',
      networks = ['instagram', 'facebook'],
      posts = [],
      channel = 'link',
      recipientEmail = '',
      customMessage = '',
    } = body;

    if (!Array.isArray(posts) || posts.length === 0) {
      return NextResponse.json({ error: 'No hay publicaciones para compartir.' }, { status: 400 });
    }

    if (channel === 'email' && (!recipientEmail || !recipientEmail.includes('@'))) {
      return NextResponse.json({ error: 'Ingresa un correo electrónico válido.' }, { status: 400 });
    }

    const shareToken = crypto.randomBytes(16).toString('hex');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || 'tenvika.cl';
    const isLocal = host.includes('localhost') || host.includes('127.0.0.1');
    const baseUrl = isLocal ? `http://${host}` : 'https://tenvika.cl';
    const shareUrl = `${baseUrl.replace(/\/$/, '')}/aprobar-plan/${shareToken}`;

    const requestedTargetUid = req.headers.get(TARGET_USER_HEADER);
    const targetAuth = await resolveAuthorizedTargetUser({
      callerUid: decoded.uid,
      callerEmail: decoded.email,
      requestedTargetUid,
    });
    if (!targetAuth.authorized) {
      return NextResponse.json(
        { error: targetAuth.error || 'No autorizado' },
        { status: targetAuth.status || 403 }
      );
    }

    const docData = stripUndefinedDeep({
      token: shareToken,
      userId: targetAuth.effectiveUserId,
      ownerEmail: decoded.email || '',
      profileId,
      brandName,
      brandLogo,
      goalTitle,
      startDate,
      startTime,
      networks: Array.isArray(networks) && networks.length > 0 ? networks : ['instagram', 'facebook'],
      posts,
      status: 'pending',
      channel,
      recipientEmail: recipientEmail ? recipientEmail.trim() : null,
      customMessage: customMessage ? customMessage.trim() : null,
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
    });

    await adminDb.collection('shared_strategies').doc(shareToken).set(docData);

    let emailSent = false;
    if (channel === 'email') {
      const SMTP_EMAIL = process.env.SMTP_EMAIL;
      const SMTP_PASSWORD = process.env.SMTP_PASSWORD;

      if (!SMTP_EMAIL || !SMTP_PASSWORD) {
        return NextResponse.json(
          { error: 'El servidor de correo (SMTP) no está configurado en el sistema.' },
          { status: 500 }
        );
      }

      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: SMTP_EMAIL,
          pass: SMTP_PASSWORD,
        },
      });

      const safeNote = customMessage
        ? `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;margin:18px 0;color:#334155;font-size:14px;line-height:1.5;"><strong>Mensaje adjunto:</strong><br/>${String(customMessage).replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>`
        : '';

      await transporter.sendMail({
        from: `"${brandName} · Planificación" <${SMTP_EMAIL}>`,
        to: recipientEmail.trim(),
        subject: `📅 Tu planificación de contenidos para ${brandName} está lista para aprobar`,
        html: `
          <div style="font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;max-width:600px;margin:0 auto;padding:28px;border:1px solid #e2e8f0;border-radius:20px;background:#ffffff;color:#0f172a;">
            <div style="text-align:center;margin-bottom:24px;">
              <div style="display:inline-block;padding:8px 14px;border-radius:999px;background:#eef2ff;color:#4338ca;font-size:11px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;">
                Plan Táctico de Contenidos
              </div>
              <h2 style="margin:14px 0 6px;font-size:24px;font-weight:900;color:#0f172a;">
                ¡Hola! Ya tienes lista tu planificación para ${brandName}
              </h2>
              <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">
                Preparamos <strong>${posts.length} publicaciones</strong> enfocadas en <strong>${goalTitle}</strong>. Revísalas y apruébalas en un clic para agendarlas automáticamente.
              </p>
            </div>
            ${safeNote}
            <div style="text-align:center;margin:28px 0;">
              <a href="${shareUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:15px 28px;border-radius:14px;">
                Revisar y Aprobar Planificación →
              </a>
            </div>
            <p style="font-size:12px;color:#64748b;text-align:center;margin-top:20px;">
              Si el botón no funciona, copia y pega este enlace en tu navegador:<br/>
              <a href="${shareUrl}" style="color:#4f46e5;word-break:break-all;">${shareUrl}</a>
            </p>
          </div>
        `,
      });
      emailSent = true;
    }

    return NextResponse.json({
      success: true,
      token: shareToken,
      shareUrl,
      emailSent,
    });
  } catch (error: any) {
    console.error('[api/strategy/share] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Error al compartir la planificación.' },
      { status: 500 }
    );
  }
}
