import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "../../../../lib/firebase-admin";

async function getUid(req: NextRequest): Promise<string> {
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace("Bearer ", "").trim();
  if (!token) throw new Error("No autorizado");
  const decoded = await adminAuth.verifyIdToken(token);
  return decoded.uid;
}

export async function POST(req: NextRequest) {
  try {
    const uid = await getUid(req);
    const body = await req.json();
    const { profileId, items } = body as {
      profileId?: string;
      items?: Array<{
        name: string;
        description: string;
        type?: "producto" | "servicio" | "promocion";
        category?: string;
        subcategory?: string;
        price?: string;
        offerPrice?: string;
      }>;
    };

    if (!profileId || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "profileId y al menos un ítem son requeridos." },
        { status: 400 }
      );
    }

    const validItems = items
      .filter((i) => i && typeof i.name === "string" && i.name.trim().length > 0)
      .slice(0, 200);

    if (validItems.length === 0) {
      return NextResponse.json(
        { error: "No hay ítems válidos para importar." },
        { status: 400 }
      );
    }

    const colRef = adminDb.collection("users").doc(uid).collection("catalogo");
    const now = new Date();
    const CHUNK_SIZE = 400;

    for (let i = 0; i < validItems.length; i += CHUNK_SIZE) {
      const chunk = validItems.slice(i, i + CHUNK_SIZE);
      const batch = adminDb.batch();

      chunk.forEach((item, idx) => {
        const rawType = String(item.type || "producto").toLowerCase().trim();
        const type: "producto" | "servicio" | "promocion" =
          rawType === "servicio" || rawType === "promocion" ? rawType : "producto";

        const docRef = colRef.doc();
        batch.set(docRef, {
          name: item.name.trim(),
          description:
            (item.description || "").trim() ||
            `${item.name.trim()} disponible en nuestro catálogo.`,
          type,
          category:
            item.category?.trim() || (type === "promocion" ? "Promociones" : null),
          subcategory: item.subcategory?.trim() || null,
          price: item.price?.trim() || null,
          offerPrice: item.offerPrice?.trim() || null,
          includePriceInCopy: true,
          imageUrl: null,
          tags: [],
          profileId,
          keepOriginalPhoto: true,
          fontStyle: type === "promocion" ? "bold_modern" : "script_handwritten",
          linkedProductIds: [],
          promoImageMode: "both",
          available: true,
          gastroAttributes: [],
          active: true,
          createdAt: new Date(now.getTime() - idx * 10),
        });
      });

      await batch.commit();
    }

    return NextResponse.json({
      success: true,
      importedCount: validItems.length,
    });
  } catch (err: any) {
    console.error("[CATALOGO BULK-IMPORT]", err);
    const status = err?.message === "No autorizado" ? 401 : 500;
    return NextResponse.json(
      { error: err?.message || "Error guardando los ítems." },
      { status }
    );
  }
}
