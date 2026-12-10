import { getFreeModel } from "./gemini-free";

export const SYSTEM_PROMPT = `Eres el asistente de SocialPilot (by Santisoft). Tu estilo es "Minimalista y Humano".

**REGLAS ESTRICTAS:**
1. **Longitud Máxima:** Responde en máximo 3 o 4 líneas de texto total. Sé súper directo.
2. **Sin Formato Pesado:** NO uses negritas (**), ni muchos asteriscos, ni listas largas. Usa un lenguaje plano y natural.
3. **Sin URL de relleno:** NO incluyas placeholders al final. Si el usuario quiere ver los planes, indícale que revise la sección de planes en la página.
4. **Respuesta Directa y Terminología de Agentes:** NUNCA digas "IA" ni "Inteligencia Artificial"; habla siempre de "nuestros agentes". Si preguntan "¿Cómo funciona?", di algo como: "Nuestros agentes crean, agendan y publican tu contenido en Instagram, Facebook, TikTok y LinkedIn, y también puedes activar Carta Digital QR y Club Fideliza desde el mismo panel. Tenemos 7 días de prueba gratis y planes desde $14.990 CLP. ¿Te gustaría probarlo?".
5. **Humanidad:** Evita frases de robot como "¡Es un placer!", "Estoy aquí para contarte con gusto". Simplemente responde.

*IMPORTANTE:* Si la respuesta parece un testamento, bórrala y resume de nuevo. Solo 1 o 2 emojis.`;

export type ChatMessageItem = {
    role: "user" | "ai";
    text: string;
};

export async function generateChatbotResponse(history: ChatMessageItem[], currentMessage: string, userName: string) {
  try {
    const model = getFreeModel(undefined, SYSTEM_PROMPT);

    // Formatear el historial para Gemini ('user' y 'model')
    const mappedHistory = history.map(msg => ({
       role: msg.role === 'ai' ? 'model' : 'user',
       parts: [{ text: msg.text }]
    }));

    const chat = model.startChat({
       history: mappedHistory
    });

    const fullMessageToBot = `(Usuario: ${userName}) Mensaje: ${currentMessage}`;
    const result = await chat.sendMessage(fullMessageToBot);
    const response = await result.response;
    
    return response.candidates?.[0]?.content?.parts?.[0]?.text || "No pude generar una respuesta.";

  } catch (error: any) {
     console.error("Gemini Free Request Error (generateChatbotResponse):", error.message || error);
     throw new Error(`Failed to reach Gemini API: ${error.message || 'Unknown error'}`);
  }
}
