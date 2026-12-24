import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '../../../../lib/firebase-admin';
import { getFreeModel } from '../../../../lib/gemini-free';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { token, currentPost, instruction = '' } = body;

    if (!token || typeof token !== 'string' || !currentPost) {
      return NextResponse.json({ error: 'Datos incompletos para regenerar la publicación.' }, { status: 400 });
    }

    if (!adminDb) {
      return NextResponse.json({ error: 'Base de datos no disponible.' }, { status: 500 });
    }

    const snap = await adminDb.collection('shared_strategies').doc(token).get();
    if (!snap.exists) {
      return NextResponse.json({ error: 'Planificación no encontrada.' }, { status: 404 });
    }

    const shared = snap.data()!;
    if (shared.status === 'approved') {
      return NextResponse.json({ error: 'Esta planificación ya fue aprobada y no se puede modificar.' }, { status: 400 });
    }

    const model = getFreeModel();
    const prompt = `Eres un especialista senior en copywriting y estrategia de redes sociales para "${shared.brandName || 'la marca'}".
Objetivo de la campaña: "${shared.goalTitle || 'Aumentar ventas y alcance'}".

Publicación actual a mejorar:
- Formato: ${currentPost.format || 'Post Fijo'}
- Titular / Idea (hook): ${currentPost.hook || ''}
- Desarrollo / Copy (content): ${currentPost.content || ''}
- Llamado a la acción (cta): ${currentPost.cta || ''}
${currentPost.productName ? `- Producto/Servicio asociado: ${currentPost.productName}` : ''}

Instrucción del cliente para modificar esta publicación:
"${instruction?.trim() || 'Propón un ángulo más atractivo, directo y persuasivo manteniendo la esencia del negocio.'}"

REGLAS ESTRICTAS:
1. Escribe en español natural, directo, cercano y humano (tú a tú), sin frases clichés ni relleno corporativo.
2. Mantén coherencia con el negocio y su llamado a la acción (si el CTA original tiene WhatsApp o web, consérvalo).
3. Devuelve ÚNICAMENTE un JSON válido sin bloques markdown ni texto extra, con esta estructura exacta:
{
  "hook": "Nuevo titular o gancho breve y potente",
  "content": "Nuevo desarrollo o copy claro y directo",
  "cta": "Nuevo llamado a la acción",
  "format": "${currentPost.format || 'Post Fijo'}"
}`;

    const result = await model.generateContent(prompt);
    const rawText = result.response.text().trim();
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No se pudo interpretar la propuesta generada.');
    }

    const parsed = JSON.parse(jsonMatch[0]);
    return NextResponse.json({
      success: true,
      post: {
        hook: typeof parsed.hook === 'string' && parsed.hook.trim() ? parsed.hook.trim() : currentPost.hook,
        content: typeof parsed.content === 'string' && parsed.content.trim() ? parsed.content.trim() : currentPost.content,
        cta: typeof parsed.cta === 'string' && parsed.cta.trim() ? parsed.cta.trim() : currentPost.cta,
        format: typeof parsed.format === 'string' && parsed.format.trim() ? parsed.format.trim() : currentPost.format,
      },
    });
  } catch (error: any) {
    console.error('[api/strategy/regenerate-post] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Error al regenerar la publicación con nuestros agentes.' },
      { status: 500 }
    );
  }
}
