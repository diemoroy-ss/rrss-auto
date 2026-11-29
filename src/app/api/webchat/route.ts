import { NextRequest, NextResponse } from "next/server";
import { getChatHistory, saveChatMessage } from "../../../lib/chatHistory";
import { generateChatbotResponse } from "../../../lib/gemini";
import { checkRateLimit, sanitizeInput } from "../../../lib/security";

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "anonymous";

    const ipRate = checkRateLimit(`webchat_ip_${ip}`, 10, 60_000);
    if (!ipRate.allowed) {
      return NextResponse.json(
        { error: "Has enviado demasiados mensajes seguidos. Espera un minuto e intenta nuevamente." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { phone, name, text } = body;

    if (!phone || !text) {
      return NextResponse.json({ error: "Faltan datos (phone o text)" }, { status: 400 });
    }

    const cleanPhone = String(phone).replace(/[^a-zA-Z0-9+_-]/g, "").slice(0, 32);
    const cleanText = sanitizeInput(String(text), 500);
    const cleanName = sanitizeInput(String(name || "Visitante Web"), 80) || "Visitante Web";

    if (!cleanPhone || !cleanText) {
      return NextResponse.json({ error: "Mensaje o identificador inválido" }, { status: 400 });
    }

    const phoneRate = checkRateLimit(`webchat_phone_${cleanPhone}`, 8, 60_000);
    if (!phoneRate.allowed) {
      return NextResponse.json(
        { error: "Por favor espera unos segundos antes de enviar otro mensaje." },
        { status: 429 }
      );
    }

    // Prefijo especial para distinguir rápidamente chats web en el admin
    const sessionPhone = `web_${cleanPhone}`;
    const pushName = cleanName;

    console.log(`[WebChat] Mensaje de ${pushName} (${sessionPhone}): ${cleanText}`);

    // 1. Guardar mensaje del usuario web
    await saveChatMessage(sessionPhone, "user", cleanText, pushName);

    // 2. Obtener historial para darle contexto a nuestro agente
    const history = await getChatHistory(sessionPhone);

    // 3. Generar respuesta con Gemini
    const aiResponseText = await generateChatbotResponse(history, cleanText, pushName);
    console.log(`[WebChat] Respuesta:`, aiResponseText);

    if (!aiResponseText) {
        throw new Error("Gemini no devolvió texto.");
    }

    // 4. Guardar respuesta de la IA en la bd
    await saveChatMessage(sessionPhone, "ai", aiResponseText, pushName);

    // 5. Retornar el texto al frontend widget
    return NextResponse.json({ reply: aiResponseText }, { status: 200 });

  } catch (error: any) {
    console.error("[WebChat] Error procesando mensaje:", error.message || error);
    
    // Detectar si fue un error de Rate Limit (429) de Google Gemini
    if (error.message && error.message.includes("429") || error.message && error.message.includes("retry")) {
        return NextResponse.json({ error: "El asistente está analizando tus mensajes anteriores. Por favor, espera 30 segundos e intenta de nuevo." }, { status: 429 });
    }

    return NextResponse.json({ error: error.message || "Error interno del servidor" }, { status: 500 });
  }
}
