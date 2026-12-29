import { NextRequest, NextResponse } from "next/server";
import { adminAuth } from "../../../../lib/firebase-admin";
import {
  generateFreeText,
  getFreeModel,
  isBillingDepletedError,
  notifyAdminBillingAlert,
  PUBLIC_AI_SERVICE_ERROR_MESSAGE,
} from "../../../../lib/gemini-free";

export interface ParsedCatalogItem {
  name: string;
  description: string;
  type: "producto" | "servicio" | "promocion";
  category: string;
  price: string;
  offerPrice: string;
}

async function verifyUser(req: NextRequest): Promise<string> {
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace("Bearer ", "").trim();
  if (!token) throw new Error("No autorizado");
  const decoded = await adminAuth.verifyIdToken(token);
  return decoded.uid;
}

function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === "localhost" ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h.endsWith(".local") ||
    h.endsWith(".internal")
  ) {
    return true;
  }
  // Block private IPv4 ranges
  if (/^127\./.test(h)) return true;
  if (/^10\./.test(h)) return true;
  if (/^192\.168\./.test(h)) return true;
  if (/^169\.254\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
  return false;
}

function extractReadableTextFromHtml(html: string): string {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch = html.match(
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i
  );

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(p|div|li|tr|h1|h2|h3|h4|h5|h6|section|article|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();

  const headerParts = [
    titleMatch?.[1]?.trim() ? `TÍTULO DEL SITIO: ${titleMatch[1].trim()}` : "",
    descMatch?.[1]?.trim() ? `DESCRIPCIÓN: ${descMatch[1].trim()}` : "",
  ].filter(Boolean);

  return [...headerParts, cleaned].join("\n\n").slice(0, 35000);
}

const SYSTEM_INSTRUCTION = `Eres un agente especialista en estructuración de catálogos comerciales (productos, servicios, planes y promociones) para negocios en Latinoamérica.

Tu tarea es analizar el contenido entregado (texto, imagen, PDF o contenido de una página web) y extraer TODOS los productos, servicios, planes o promociones reales que encuentres.

REGLAS ESTRICTAS:
1. Devuelve ÚNICAMENTE un objeto JSON válido con la estructura:
{
  "items": [
    {
      "name": "Nombre claro y conciso del producto, servicio o plan",
      "description": "Descripción breve, atractiva y directa (1 a 2 frases, máximo 220 caracteres). Si no viene descripción, redacta una natural basada en el nombre y contexto.",
      "type": "producto" | "servicio" | "promocion",
      "category": "Categoría lógica (ej: Planes, Servicios, Hamburguesas, Bebidas, Promociones, etc.)",
      "price": "Precio formateado tal como aparece o en formato limpio (ej: $12.990, $49 USD/mes) o cadena vacía '' si no hay precio",
      "offerPrice": "Precio de oferta si existe, o cadena vacía ''"
    }
  ]
}
2. Clasifica correctamente "type":
   - "servicio" para servicios profesionales, suscripciones, planes SaaS, asesorías, instalaciones, módulos.
   - "producto" para artículos físicos, platos, bebidas, indumentaria, etc.
   - "promocion" para combos, 2x1, descuentos por tiempo limitado, packs promocionales.
3. No inventes productos ni precios que no aparezcan en el contenido.
4. No incluyas elementos de navegación del sitio (como "Inicio", "Contacto", "Política de Privacidad", "Iniciar Sesión").
5. Máximo 80 ítems por extracción. Redacta en español natural y claro.`;

function normalizeItems(raw: any): ParsedCatalogItem[] {
  const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
  return arr
    .filter((item: any) => item && typeof item.name === "string" && item.name.trim().length > 0)
    .slice(0, 80)
    .map((item: any) => {
      const rawType = String(item.type || "producto").toLowerCase().trim();
      const type: "producto" | "servicio" | "promocion" =
        rawType === "servicio" || rawType === "promocion" ? rawType : "producto";
      return {
        name: String(item.name).trim(),
        description:
          String(item.description || "").trim() ||
          `${String(item.name).trim()} disponible en nuestro catálogo.`,
        type,
        category:
          String(item.category || "").trim() ||
          (type === "promocion" ? "Promociones" : "General"),
        price: String(item.price || "").trim(),
        offerPrice: String(item.offerPrice || "").trim(),
      };
    });
}

function parseJsonResponse(text: string): ParsedCatalogItem[] {
  const cleaned = text.replace(/```json\s*|```/gi, "").trim();
  const parsed = JSON.parse(cleaned);
  return normalizeItems(parsed);
}

async function analyzeInlineFileWithGemini(
  base64: string,
  mimeType: string,
  businessName: string
): Promise<ParsedCatalogItem[]> {
  const models = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-3.7-flash"];
  let lastError: any = null;

  const prompt = `Analiza este archivo (${mimeType}) del negocio "${businessName || "el negocio"}" y extrae todos los productos, servicios, planes o promociones con su descripción, categoría y precio si aparecen. Devuelve solo el JSON estructurado.`;

  for (const modelName of models) {
    try {
      const model = getFreeModel(modelName, SYSTEM_INSTRUCTION);
      const result = await model.generateContent({
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inlineData: {
                  data: base64,
                  mimeType,
                },
              },
            ],
          },
        ],
        generationConfig: { responseMimeType: "application/json" },
      });
      const text = result.response.text();
      if (text) return parseJsonResponse(text);
    } catch (err: any) {
      lastError = err;
      if (isBillingDepletedError(err)) {
        void notifyAdminBillingAlert({
          taskKey: "catalogo-bulk-parse",
          modelName,
          errorMessage: String(err?.message || err),
        });
        const safeErr: any = new Error(PUBLIC_AI_SERVICE_ERROR_MESSAGE);
        safeErr.status = 503;
        throw safeErr;
      }
    }
  }

  throw lastError || new Error("No se pudo procesar el archivo.");
}

export async function POST(req: NextRequest) {
  try {
    await verifyUser(req);
    const contentType = req.headers.get("content-type") || "";

    // 1. Multipart upload: Foto o PDF
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      const businessName = String(formData.get("businessName") || "");

      if (!file) {
        return NextResponse.json({ error: "Debes subir un archivo (imagen o PDF)." }, { status: 400 });
      }

      const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "application/pdf",
      ];
      if (!allowedTypes.includes(file.type)) {
        return NextResponse.json(
          { error: "Formato no soportado. Usa JPG, PNG, WebP o PDF." },
          { status: 400 }
        );
      }

      if (file.size > 12 * 1024 * 1024) {
        return NextResponse.json(
          { error: "El archivo supera el límite de 12 MB." },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const base64 = buffer.toString("base64");
      const items = await analyzeInlineFileWithGemini(base64, file.type, businessName);

      return NextResponse.json({ items });
    }

    // 2. JSON body: Texto pegado o URL
    const body = await req.json();
    const { mode, text, url, businessName } = body as {
      mode?: "text" | "url";
      text?: string;
      url?: string;
      businessName?: string;
    };

    if (mode === "text") {
      if (!text || text.trim().length < 5) {
        return NextResponse.json(
          { error: "Pega al menos una lista corta de productos o servicios." },
          { status: 400 }
        );
      }

      const prompt = `Negocio: "${businessName || "Mi negocio"}".\n\nAnaliza el siguiente texto y extrae todos los productos, servicios, planes o promociones en JSON:\n\n${text.slice(0, 30000)}`;
      const raw = await generateFreeText(
        prompt,
        SYSTEM_INSTRUCTION,
        true,
        undefined,
        "catalogo-bulk-parse"
      );
      const items = parseJsonResponse(raw);
      return NextResponse.json({ items });
    }

    if (mode === "url") {
      if (!url || !url.trim()) {
        return NextResponse.json({ error: "Ingresa una URL válida." }, { status: 400 });
      }

      let parsedUrl: URL;
      try {
        const normalized = /^https?:\/\//i.test(url.trim())
          ? url.trim()
          : `https://${url.trim()}`;
        parsedUrl = new URL(normalized);
      } catch {
        return NextResponse.json({ error: "La URL ingresada no es válida." }, { status: 400 });
      }

      if (!["http:", "https:"].includes(parsedUrl.protocol) || isBlockedHost(parsedUrl.hostname)) {
        return NextResponse.json(
          { error: "Esta URL no está permitida por seguridad." },
          { status: 400 }
        );
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      let html = "";
      try {
        const res = await fetch(parsedUrl.toString(), {
          signal: controller.signal,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (compatible; TenvikaCatalogBot/1.0; +https://tenvika.cl)",
            Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
          },
        });
        if (!res.ok) {
          return NextResponse.json(
            { error: `No se pudo leer la página (código ${res.status}). Verifica que sea pública.` },
            { status: 400 }
          );
        }
        html = await res.text();
      } catch (fetchErr: any) {
        return NextResponse.json(
          {
            error:
              fetchErr?.name === "AbortError"
                ? "La página tardó demasiado en responder."
                : "No se pudo conectar con la URL indicada. Verifica que sea pública y esté activa.",
          },
          { status: 400 }
        );
      } finally {
        clearTimeout(timeout);
      }

      const readableText = extractReadableTextFromHtml(html);
      if (readableText.length < 40) {
        return NextResponse.json(
          {
            error:
              "La página no devolvió suficiente texto visible (puede requerir inicio de sesión o cargar solo con JavaScript). Prueba copiar y pegar el texto en la pestaña de Texto.",
          },
          { status: 400 }
        );
      }

      const prompt = `Negocio: "${businessName || parsedUrl.hostname}".\nURL analizada: ${parsedUrl.toString()}\n\nExtrae todos los productos, servicios, planes o promociones que ofrece este sitio web:\n\n${readableText}`;
      const raw = await generateFreeText(
        prompt,
        SYSTEM_INSTRUCTION,
        true,
        undefined,
        "catalogo-bulk-parse"
      );
      const items = parseJsonResponse(raw);
      return NextResponse.json({ items, sourceUrl: parsedUrl.toString() });
    }

    return NextResponse.json({ error: "Modo de importación no válido." }, { status: 400 });
  } catch (err: any) {
    console.error("[CATALOGO BULK-PARSE]", err);
    const status = err?.status || (err?.message === "No autorizado" ? 401 : 500);
    return NextResponse.json(
      { error: err?.message || "Error procesando la importación." },
      { status }
    );
  }
}
