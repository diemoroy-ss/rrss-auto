import nodemailer from 'nodemailer';

interface SendCollaboratorInviteEmailParams {
  toEmail: string;
  collaboratorName?: string;
  inviterName: string;
  companyName: string;
  inviteUrl: string;
}

export async function sendCollaboratorInviteEmail({
  toEmail,
  collaboratorName,
  inviterName,
  companyName,
  inviteUrl,
}: SendCollaboratorInviteEmailParams): Promise<boolean> {
  try {
    const SMTP_EMAIL = process.env.SMTP_EMAIL;
    const SMTP_PASSWORD = process.env.SMTP_PASSWORD;

    if (!SMTP_EMAIL || !SMTP_PASSWORD || !toEmail || !toEmail.includes('@')) {
      return false;
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: SMTP_EMAIL,
        pass: SMTP_PASSWORD,
      },
    });

    const greeting = collaboratorName ? `¡Hola, ${collaboratorName}!` : '¡Hola!';

    await transporter.sendMail({
      from: `"TENVIKA" <${SMTP_EMAIL}>`,
      to: toEmail,
      subject: `Te invitaron a gestionar ${companyName} en TENVIKA`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 28px; border: 1px solid #e2e8f0; border-radius: 20px; background-color: #ffffff;">
          <div style="text-align: center; margin-bottom: 24px;">
            <h1 style="color: #0f172a; font-size: 24px; margin: 0; font-weight: 800;">${greeting}</h1>
            <p style="color: #475569; font-size: 15px; margin: 10px 0 0 0;">
              <strong>${inviterName}</strong> te invitó como colaborador para gestionar la cuenta de <strong>${companyName}</strong> en TENVIKA.
            </p>
          </div>

          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 18px; margin: 20px 0; color: #334155; font-size: 14px; line-height: 1.6;">
            No necesitas contratar un plan propio. Solo inicia sesión o crea tu cuenta gratuita con este mismo correo (<strong>${toEmail}</strong>) y tendrás acceso directo al panel de <strong>${companyName}</strong>.
          </div>

          <div style="text-align: center; margin: 28px 0 20px 0;">
            <a href="${inviteUrl}" target="_blank" style="background-color: #0f172a; color: #ffffff; padding: 14px 30px; text-decoration: none; font-weight: 700; border-radius: 12px; display: inline-block; font-size: 15px;">
              Acceder a ${companyName}
            </a>
          </div>

          <hr style="border: none; border-top: 1px solid #e2e8f0; margin-top: 24px;" />
          <p style="text-align: center; color: #94a3b8; font-size: 12px; margin-top: 12px;">
            TENVIKA &bull; Plataforma de Gestión y Marketing
          </p>
        </div>
      `,
    });

    return true;
  } catch (err) {
    console.warn('[COLLABORATOR EMAIL] Error sending invitation email:', err);
    return false;
  }
}
