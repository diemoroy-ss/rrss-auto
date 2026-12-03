import { GoogleGenerativeAI, GenerativeModel } from "@google/generative-ai";
import nodemailer from "nodemailer";
import { getTaskModel } from "./ai-model-config";

const DEFAULT_PRIMARY_MODEL = "gemini-3.7-flash";

export const PUBLIC_AI_SERVICE_ERROR_MESSAGE =
  "Ocurrió un problema temporal al procesar tu solicitud. Por favor, contáctate con los administradores para ayudarte.";

const BILLING_ALERT_RECIPIENT = "santisoftai@gmail.com";
const BILLING_ALERT_COOLDOWN_MS = 30 * 60 * 1000; // Máximo 1 alerta cada 30 minutos
let lastBillingAlertSentAt = 0;

export function isBillingDepletedError(error: any): boolean {
  const msg = String(error?.message || error || "");
  const status = Number(error?.status || msg.match(/\[(\d+)\]/)?.[1] || 0);
  return (
    status === 402 ||
    /payment required|prepayment credits|credits are depleted|billing#prepay/i.test(msg)
  );
}

export async function notifyAdminBillingAlert(details: {
  taskKey?: string;
  modelName?: string;
  errorMessage: string;
}): Promise<void> {
  const now = Date.now();
  if (now - lastBillingAlertSentAt < BILLING_ALERT_COOLDOWN_MS) {
    return;
  }
  lastBillingAlertSentAt = now;

  if (!process.env.SMTP_EMAIL || !process.env.SMTP_PASSWORD) {
    console.error("[BILLING ALERT] SMTP_EMAIL o SMTP_PASSWORD no configurados; no se pudo enviar correo a", BILLING_ALERT_RECIPIENT);
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.SMTP_EMAIL,
        pass: process.env.SMTP_PASSWORD,
      },
    });

    const fechaHora = new Date().toLocaleString("es-CL", {
      timeZone: "America/Santiago",
      dateStyle: "medium",
      timeStyle: "short",
    });

    await transporter.sendMail({
      from: `"Alertas SocialPilot" <${process.env.SMTP_EMAIL}>`,
      to: BILLING_ALERT_RECIPIENT,
      subject: "⚠️ URGENTE: Recarga de saldo requerida en Google AI Studio (SocialPilot)",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
          <h2 style="color: #dc2626; margin-bottom: 8px;">⚠️ Saldo prepago agotado en Google AI Studio</h2>
          <p style="font-size: 14px; line-height: 1.5;">
            SocialPilot detectó un error <strong>402 (Payment Required)</strong> al intentar generar contenido. Es necesario recargar saldo prepago para restablecer la generación de textos e imágenes.
          </p>
          <div style="background-color: #f8fafc; padding: 16px; border-radius: 10px; border: 1px solid #e2e8f0; margin: 18px 0; font-size: 13px;">
            <p style="margin: 4px 0;"><strong>Fecha y hora (Chile):</strong> ${fechaHora}</p>
            <p style="margin: 4px 0;"><strong>Tarea afectada:</strong> ${details.taskKey || "general"}</p>
            <p style="margin: 4px 0;"><strong>Modelo consultado:</strong> ${details.modelName || "N/A"}</p>
            <p style="margin: 8px 0 0; color: #991b1b;"><strong>Detalle técnico:</strong> ${details.errorMessage}</p>
          </div>
          <p style="margin: 20px 0;">
            <a href="https://ai.studio/projects" style="display: inline-block; background-color: #ea580c; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px;">
              Ir a Google AI Studio para recargar saldo
            </a>
          </p>
          <p style="font-size: 11px; color: #64748b;">
            Esta alerta automática se enviará como máximo una vez cada 30 minutos mientras persista el error.
          </p>
        </div>
      `,
    });
    console.log(`[BILLING ALERT] Correo de recarga enviado a ${BILLING_ALERT_RECIPIENT}`);
  } catch (mailErr) {
    console.error("[BILLING ALERT] Error enviando correo de alerta:", mailErr);
  }
}

const DEFAULT_FALLBACK_MODELS = [
  "gemini-3.7-flash",
  "gemini-2.5-flash",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
  "gemini-2.0-flash"
];

let genAIInstance: GoogleGenerativeAI | null = null;

function getGenAI(): GoogleGenerativeAI {
  if (genAIInstance) return genAIInstance;

  const apiKey = process.env.GOOGLE_GENAI_API_KEY;
  if (!apiKey) {
    throw new Error("GOOGLE_GENAI_API_KEY is not configured. Set it in .env.local.");
  }

  genAIInstance = new GoogleGenerativeAI(apiKey);
  return genAIInstance;
}

/**
 * Returns a configured generative model from the Gemini API.
 */
export function getFreeModel(
  modelName: string = DEFAULT_PRIMARY_MODEL,
  systemInstruction?: string
): GenerativeModel {
  const genAI = getGenAI();

  return genAI.getGenerativeModel({
    model: modelName,
    ...(systemInstruction && {
      systemInstruction: { role: "system", parts: [{ text: systemInstruction }] },
    }),
  });
}

/**
 * Convenience wrapper: generates text with a single prompt.
 * Resolves the active model from Firestore for the given task, and includes automatic fallback.
 */
export async function generateFreeText(
  prompt: string,
  systemInstruction?: string,
  jsonMode = false,
  imageUrl?: string,
  taskKey?: string
): Promise<string> {
  let lastError: any = null;

  // Resolve assigned model from dynamic config if taskKey is provided
  let configuredModel: string | null = null;
  try {
    configuredModel = await getTaskModel(taskKey);
  } catch {
    configuredModel = DEFAULT_PRIMARY_MODEL;
  }

  // Pre-process image if provided
  let imagePart: any = null;
  if (imageUrl) {
    try {
      const response = await fetch(imageUrl);
      const buffer = await response.arrayBuffer();
      const base64 = Buffer.from(buffer).toString("base64");
      const mimeType = response.headers.get("content-type") || "image/jpeg";
      imagePart = {
        inlineData: {
          data: base64,
          mimeType,
        },
      };
    } catch (e) {
      console.error("[GEMINI-FREE] Failed to fetch image context:", e);
    }
  }

  // Build model execution queue: configuredModel first, then unique fallbacks
  const modelQueue = Array.from(
    new Set([configuredModel, ...DEFAULT_FALLBACK_MODELS].filter(Boolean))
  ) as string[];

  for (const modelName of modelQueue) {
    try {
      console.log(`[GEMINI-EXEC] Task [${taskKey || "general"}] generating with [${modelName}]...`);
      const model = getFreeModel(modelName, systemInstruction);

      const parts: any[] = [{ text: prompt }];
      if (imagePart) parts.push(imagePart);

      const result = await model.generateContent({
        contents: [{ role: "user", parts }],
        generationConfig: jsonMode ? { responseMimeType: "application/json" } : undefined,
      });

      const text = result.response.text();
      if (text) return text.trim();
    } catch (error: any) {
      lastError = error;
      const status = error.status || error.message?.match(/\[(\d+)\]/)?.[1];
      console.warn(
        `[GEMINI-EXEC] Model ${modelName} failed (Status: ${status}). Detail: ${error.message}`
      );

      if (isBillingDepletedError(error)) {
        void notifyAdminBillingAlert({
          taskKey: taskKey || "general",
          modelName,
          errorMessage: String(error?.message || error),
        });
        const safeErr: any = new Error(PUBLIC_AI_SERVICE_ERROR_MESSAGE);
        safeErr.code = "AI_BILLING_DEPLETED";
        safeErr.status = 503;
        throw safeErr;
      }

      continue;
    }
  }

  throw lastError || new Error("All Gemini models failed to respond.");
}
