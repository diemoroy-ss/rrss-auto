import { StateGraph, START, END, Annotation } from "@langchain/langgraph";
import { generateFreeText } from "./gemini-free";
import { FLOW_COMMANDS } from "./flow-command-translator";

// 1. Definición del Estado del Grafo para Estrategia
export const StrategyAnnotation = Annotation.Root({
  businessType: Annotation<string>({ reducer: (a, b) => b ?? a, default: () => "General" }),
  goal: Annotation<string>({ reducer: (a, b) => b ?? a, default: () => "Ventas" }),
  expectations: Annotation<string>({ reducer: (a, b) => b ?? a, default: () => "" }),
  promotions: Annotation<string>({ reducer: (a, b) => b ?? a, default: () => "" }),
  businessData: Annotation<any>({ reducer: (a, b) => b ?? a, default: () => ({}) }),
  connectedPlatforms: Annotation<string[]>({ reducer: (a, b) => b ?? a, default: () => ["Instagram", "Facebook"] }),
  history: Annotation<string>({ reducer: (a, b) => b ?? a, default: () => "Sin historial." }),
  nicheContext: Annotation<string>({ reducer: (a, b) => b ?? a, default: () => "" }),
  promptStyles: Annotation<any[]>({ reducer: (a, b) => b ?? a, default: () => [] }),
  catalogItems: Annotation<any[]>({ reducer: (a, b) => b ?? a, default: () => [] }),
  catalogUsage: Annotation<string>({ reducer: (a, b) => b ?? a, default: () => "mixed" }),
  postsPerWeek: Annotation<number>({ reducer: (a, b) => b ?? a, default: () => 5 }),
  planId: Annotation<string>({ reducer: (a, b) => b ?? a, default: () => "pro" }),
  maxVideos: Annotation<number>({ reducer: (a, b) => b ?? a, default: () => 2 }),
  remainingPosts: Annotation<number>({ reducer: (a, b) => b ?? a, default: () => 5 }),
  remainingVideos: Annotation<number>({ reducer: (a, b) => b ?? a, default: () => 2 }),
  remainingImages: Annotation<number>({ reducer: (a, b) => b ?? a, default: () => 8 }),
  isCommercialPoster: Annotation<boolean>({ reducer: (a, b) => b ?? a, default: () => false }),
  selectedFormats: Annotation<string[]>({ reducer: (a, b) => b ?? a, default: () => ['Post Fijo', 'Carrusel', 'Historia', 'Reel'] }),
  feedAudit: Annotation<any>({ reducer: (a, b) => b ?? a, default: () => null }),
  busyVideoSlotsContext: Annotation<string>({ reducer: (a, b) => b ?? a, default: () => "" }),
  analysis: Annotation<string>({ reducer: (a, b) => b ?? a, default: () => "" }),
  rawStrategy: Annotation<string>({ reducer: (a, b) => b ?? a, default: () => "" }),
  strategy: Annotation<any[]>({ reducer: (a, b) => b ?? a, default: () => [] }),
  revisionCount: Annotation<number>({ reducer: (a, b) => b ?? a, default: () => 0 }),
  feedback: Annotation<string>({ reducer: (a, b) => b ?? a, default: () => "" }),
  approved: Annotation<boolean>({ reducer: (a, b) => b ?? a, default: () => false }),
});

export type StrategyState = typeof StrategyAnnotation.State;

// 2. Nodo 1: Análisis Estratégico
async function analysisNode(state: StrategyState): Promise<Partial<StrategyState>> {
  console.log(`[LangGraph Strategy] analysisNode - Analizando para: ${state.businessType} (Plan: ${state.planId})`);
  
  const feedAuditResearchContext = state.feedAudit ? `
AUDITORÍA PREVIA DEL FEED DE INSTAGRAM (REALIZADA POR NUESTROS AGENTES):
- Score Actual del Feed: ${state.feedAudit.overallScore || 68}/100
- Diagnóstico Estético: "${state.feedAudit.brandAestheticSummary || 'Sin resumen'}"
- FUGAS DE CONVERSIÓN DETECTADAS (OBLIGATORIO RESOLVERLAS EN LA ESTRATEGIA):
${(state.feedAudit.detectedFlaws || []).map((f: string) => `  * ${f}`).join('\n')}
- FORTALEZAS VISUALES A POTENCIAR:
${(state.feedAudit.detectedStrengths || []).map((s: string) => `  * ${s}`).join('\n')}
- PILARES RECOMENDADOS:
${(state.feedAudit.suggestedPillars || []).join(', ')}
` : "";

  const prompt = `Eres un Director de Estrategia Digital Senior. 
Tu tarea es analizar los siguientes datos de un cliente y proponer los pilares de contenido para una estrategia de 7 a 14 días.

DATOS DEL CLIENTE:
- Rubro: ${state.businessType}
- Objetivo Principal: ${state.goal}
- Expectativas Especiales: ${state.expectations}
${(state.businessData?.businessDescription || state.businessData?.description) ? `- Descripción del Negocio: "${state.businessData.businessDescription || state.businessData.description}"\n` : ""}${state.promotions ? `- Promociones y Ofertas Clave del Local: "${state.promotions}"\n` : ""}- Redes Disponibles: ${state.connectedPlatforms.join(", ")}
${feedAuditResearchContext}

PROPORCIONA:
1. Análisis del público objetivo.
2. 3 Pilares de contenido (ej: Educativo, Venta/Promociones, Entretenimiento)${state.feedAudit ? " alineados con los pilares recomendados en la auditoría del feed" : ""}.
3. Tono de comunicación recomendado.
4. Frecuencia de publicación sugerida.

Sé profesional, estratégico y MUY CONCISO (máximo 150 palabras en total). NUNCA menciones que eres una IA o Inteligencia Artificial. Refiérete a ti mismo como parte de "nuestros agentes especializados".`;

  const analysis = await generateFreeText(prompt);
  return { analysis };
}

// 3. Nodo 2: Generación de Plan de Contenidos
async function planningNode(state: StrategyState): Promise<Partial<StrategyState>> {
  console.log(`[LangGraph Strategy] planningNode - Generando plan táctico para plan ${state.planId} (máx videos: ${state.maxVideos})...`);

  // BH Skills rules adaptation
  const mixDeContenido = "40% Educativo / 30% Entretenimiento o Conexión / 20% Autoridad (Detrás de cámaras) / 10% Venta Directa";
  const rules = `
REGLAS Y MENTALIDAD DE BH-SKILLS PARA CRECIMIENTO ORGÁNICO:
1. Mix de Contenido Obligatorio: ${mixDeContenido}.
2. Los temas deben ser ESPECÍFICOS, no genéricos. Resuelve dolores reales.
3. El Hook debe ser un "Scroll-Stopper" (ej. "El error que comete el 90% al hacer X").
4. Cero frases de IA ("en el vertiginoso mundo", "descubre", "sumérgete").
5. Los CTA (Call to Action) deben ser únicos y claros (ej. "Escríbenos al WhatsApp", "Visita el enlace en bio").
6. IMPORTANTE: NUNCA menciones que eres una IA o Inteligencia Artificial. Refiérete a ti mismo y a tus acciones como "nuestros agentes" o "nuestro equipo de agentes especializados". Tampoco hables de "lo que se puede hacer con IA".
7. REGLA OBLIGATORIA DE CONTACTO: Siempre incluye de forma clara los datos de contacto de la empresa en el cierre o CTA del post (WhatsApp, Sitio Web, Correo o Ubicación).`;

  const allowedFormatsList =
    Array.isArray(state.selectedFormats) && state.selectedFormats.length > 0
      ? state.selectedFormats
      : ['Post Fijo', 'Carrusel', 'Historia', 'Reel'];
  const allowedStaticFormats = allowedFormatsList.filter((f) => f !== 'Reel');
  const allowedStaticText = allowedStaticFormats.length > 0 ? allowedStaticFormats.join(', ') : 'Post Fijo';

  let quotaConstraintRule = "";
  if (state.maxVideos <= 0 || state.remainingVideos <= 0) {
    quotaConstraintRule = `
REGLAS OBLIGATORIAS DE CUOTAS Y FORMATO (PLAN ${state.planId.toUpperCase()}):
1. Publicaciones: EXACTAMENTE ${state.postsPerWeek} publicaciones (saldo disponible del cliente: ${state.remainingPosts} posts este mes).
2. RESTRICCIÓN ESTRICTA DE FORMATO - CERO VIDEOS:
   - El cliente tiene 0 videos disponibles o desactivó Reels para esta estrategia.
   - ESTÁ TERMINANTEMENTE PROHIBIDO generar publicaciones en formato 'Reel' o 'Video'.
   - El 100% de las publicaciones DEBEN usar EXCLUSIVAMENTE estos formatos elegidos por el cliente: ${allowedStaticText}.
3. VARIEDAD OBLIGATORIA DE FORMATOS SEGÚN REDES CONECTADAS (${state.connectedPlatforms.join(", ")}):
   - Alterna de forma equilibrada entre los formatos seleccionados (${allowedStaticText}) sin repetir un solo formato en toda la estrategia (evita 'Historia' si el post es solo para LinkedIn).
4. Cuota de Imágenes Fotográficas:
   - Saldo disponible este mes: ${state.remainingImages} imágenes.
   ${state.remainingImages < state.postsPerWeek ? `- ATENCIÓN A CUOTA DE IMÁGENES: El cliente tiene cuota ajustada de imágenes (${state.remainingImages} restantes). Si hay productos del catálogo con fotos reales registradas ([TIENE FOTO REAL DEL NEGOCIO]), dales MÁXIMA PRIORIDAD para optimizar el consumo de cuota de generación fotográfica.` : "- Diseña imágenes y carruseles atractivos alineados al rubro y a los estilos visuales seleccionados."}`;
  } else {
    quotaConstraintRule = `
REGLAS OBLIGATORIAS DE CUOTAS Y FORMATO (PLAN ${state.planId.toUpperCase()}):
1. Publicaciones: EXACTAMENTE ${state.postsPerWeek} publicaciones (saldo disponible del cliente: ${state.remainingPosts} posts este mes).
2. Asignación y límite de Videos / Reels:
   - Formatos seleccionados por el cliente: ${allowedFormatsList.join(", ")}. USA EXCLUSIVAMENTE ESTOS FORMATOS.
   - Saldo de videos disponibles este mes: ${state.remainingVideos} video(s).
   - Se permite un MÁXIMO de ${state.maxVideos} publicación(es) en formato 'Reel' o 'Video'.
   - Las restantes (${Math.max(0, state.postsPerWeek - state.maxVideos)}) publicaciones DEBEN usar: ${allowedStaticText}.
3. VARIEDAD OBLIGATORIA DE FORMATOS SEGÚN REDES CONECTADAS (${state.connectedPlatforms.join(", ")}):
   - Alterna de forma equilibrada entre los formatos seleccionados (${allowedFormatsList.join(", ")}).
   - Si incluye Instagram o Facebook: combina los formatos elegidos de forma variada.
   - Si incluye TikTok: prioriza 'Reel' (si está seleccionado) y 'Carrusel'.
   - Si incluye LinkedIn: prioriza 'Post Fijo' y 'Carrusel' de autoridad (evita 'Historia' para LinkedIn).
4. Cuota de Imágenes Fotográficas:
   - Saldo disponible este mes: ${state.remainingImages} imágenes.
   ${state.remainingImages < state.postsPerWeek ? `- ATENCIÓN A CUOTA DE IMÁGENES: El cliente tiene cuota ajustada de imágenes (${state.remainingImages} restantes). Si hay productos del catálogo con fotos reales registradas ([TIENE FOTO REAL DEL NEGOCIO]), dales MÁXIMA PRIORIDAD para optimizar el consumo de cuota de generación fotográfica.` : "- Diseña imágenes y carruseles atractivos alineados al rubro y a los estilos visuales seleccionados."}`;
  }

  const stylesContext = state.promptStyles && state.promptStyles.length > 0
    ? `\nESTILOS VISUALES DE PROMPTS SELECCIONADOS PARA BASAR LAS IMÁGENES:
${state.promptStyles.map((s: any) => `- ID: "${s.id}" | Título: "${s.title}" | Categoría: "${s.category}" | Estilo: "${s.description}" | Preview: "${s.previewUrl || ''}"`).join('\n')}

INSTRUCCIÓN OBLIGATORIA DE ESTILOS VISUALES:
Distribuye y asigna inteligentemente entre los posts de la estrategia aquellos estilos visuales que mejor encajen con la idea de cada post.
Por cada post, incluye:
- "visualStyle": "Título del estilo asignado de la lista",
- "promptTemplateId": "ID exacto del estilo asignado",
- "previewUrl": "URL de la imagen de previsualización del estilo asignado",
- "imageDirection": "Instrucción visual clara de cómo adaptar este estilo a este post específico"\n\n`
    : "";

  let catalogInstruction = "";
  if (state.catalogItems && state.catalogItems.length > 0 && state.catalogUsage !== "none") {
    const itemsFormatted = state.catalogItems.map((item: any, idx: number) => {
      const hasPic = Boolean(item.imageUrl && typeof item.imageUrl === "string" && item.imageUrl.startsWith("http"));
      const picStatus = hasPic 
        ? `[TIENE FOTO REAL DEL NEGOCIO: "${item.imageUrl}"]` 
        : `[SIN FOTO: NUESTROS AGENTES GENERARÁN LA FOTOGRAFÍA COMERCIAL DESDE CERO CON EL ESTILO VISUAL]`;
      const priceInfo = item.offerPrice 
        ? `Precio Normal: "${item.price || 'No especificado'}" | ¡PRECIO OFERTA / PROMOCIÓN ACTIVA!: "${item.offerPrice}"`
        : `Precio: "${item.price || 'No especificado'}"`;
      return `- Ítem #${idx + 1}: ID: "${item.id || ''}" | Nombre: "${item.name}" | Tipo: ${item.type || 'producto'} | ${priceInfo} | Descripción: "${item.description || 'Sin descripción'}" | Estado Fotográfico: ${picStatus}`;
    }).join("\n");

    catalogInstruction = `
CATÁLOGO DE PRODUCTOS Y SERVICIOS DEL CLIENTE:
${itemsFormatted}

INSTRUCCIÓN OBLIGATORIA DE INTEGRACIÓN DE CATÁLOGO (${state.catalogUsage === "all" ? "100% CATÁLOGO OBLIGATORIO" : "INTEGRACIÓN MIXTA PRIORITARIA"}):
${state.catalogUsage === "all" 
  ? "1. TODAS las publicaciones deben estar basadas obligatoriamente en uno de los productos o servicios del catálogo." 
  : "1. Prioriza asignar productos o servicios del catálogo a las publicaciones comerciales, de venta y promociones. Si un ítem tiene PRECIO OFERTA o PROMOCIÓN ACTIVA, destácalo como oferta estelar."}
2. Cuando asignes un producto a un post:
   - "productId": ID exacto del ítem del catálogo.
   - "productName": Nombre exacto del producto o servicio.
   - "productDescription": Descripción breve del producto o servicio.
   - "productPrice": Precio normal del producto (ej: "$12.990") o null.
   - "productOfferPrice": Precio oferta o promoción si aplica (ej: "$10.000") o null. Si tiene oferta, úsala en el gancho y copy.
   - Si el producto [TIENE FOTO REAL DEL NEGOCIO]:
     * "baseImageUrl": URL de la foto real del producto.
     * "hasProductImage": true.
     * En "imageDirection", instruye a nuestros agentes cómo aplicar el estilo visual ("visualStyle") integrando la foto real del producto como protagonista y destacando la oferta o precio.
   - Si el producto está [SIN FOTO]:
     * "baseImageUrl": null.
     * "hasProductImage": false.
     * En "imageDirection", instruye a nuestros agentes para generar desde cero una fotografía comercial de alta gama ("food porn" o producto premium) para el producto, destacando sus características, la oferta y aplicando con fidelidad el estilo visual seleccionado ("visualStyle").\n\n`;
  }

  const contactLines: string[] = [];
  if (state.businessData?.businessName) contactLines.push(`- Nombre Empresa / Marca: ${state.businessData.businessName}`);
  if (state.businessData?.businessDescription || state.businessData?.description) contactLines.push(`- Descripción del Negocio: ${state.businessData.businessDescription || state.businessData.description}`);
  if (state.businessData?.whatsapp || state.businessData?.phone) contactLines.push(`- WhatsApp / Teléfono de Contacto: ${state.businessData.whatsapp || state.businessData.phone}`);
  if (state.businessData?.website) contactLines.push(`- Sitio Web: ${state.businessData.website}`);
  if (state.businessData?.email) contactLines.push(`- Correo Electrónico: ${state.businessData.email}`);
  if (state.businessData?.address) contactLines.push(`- Dirección / Ubicación: ${state.businessData.address}`);

  const contactContext = contactLines.length > 0
    ? `\nDATOS DE CONTACTO OFICIALES DE LA EMPRESA (OBLIGATORIO: Integra estos canales en el contenido o CTA de los posts):\n${contactLines.join('\n')}\n\n`
    : "";

  const commercialPosterRule = state.isCommercialPoster
    ? `
REGLA ESTRICTA DE IMÁGENES TIPO CARTEL COMERCIAL ACTIVADA:
1. Esta estrategia fue configurada para usar IMÁGENES TIPO CARTEL COMERCIAL.
2. Cada publicación de imagen ('Post Fijo', 'Carrusel' o 'Historia') DEBE concebirse como un anuncio publicitario directo de alta conversión:
   - Destaca el producto o servicio asignado con tipografía publicitaria atractiva y jerarquía clara.
   - Incluye el PRECIO u OFERTA claramente visible en la propuesta del diseño.
   - Integra un titular comercial o badge persuasivo (ej. "¡NUEVO!", "RESULTADO", "PROMO DE LA SEMANA", "OFERTA ESPECIAL").
   - Llamado a la acción (CTA) directo para incentivar la compra inmediata o reserva.
   - JERARQUÍA ESPACIAL OBLIGATORIA (DOS NIVELES): En el diseño, la comida o producto héroe debe ubicarse de manera limpia y apetitosa en el tercio o mitad INFERIOR (55%-60%). Los textos, titulares, badges y precios DEBEN ubicarse estrictamente en la parte SUPERIOR (espacio negativo/copyspace). NUNCA colocar tipografía ni botones encima de la comida o producto para no taparlo.
3. En cada objeto de publicación del JSON, incluye obligatoriamente:
   "isCommercialPoster": true
4. En "imageDirection", instruye explícitamente a nuestros agentes para componer un Cartel Publicitario Comercial de dos niveles: plato/producto limpio en la mitad inferior y tipografía/precio en la cabecera superior sin tapar la comida.\n\n`
    : "";

  const videoTemplatesContext = state.maxVideos > 0 ? `
PLANTILLAS Y COMANDOS DE VIDEO OFICIALES PROPUESTOS (${FLOW_COMMANDS.length} PLANTILLAS DISPONIBLES):
${FLOW_COMMANDS.map((c, i) => `${i + 1}. Comando: "${c.command}" | Nombre: "${c.name}" | Categoría: "${c.category}" | Enfoque: "${c.description}" | Movimiento: "${c.cameraMovement}"`).join("\n")}

REGLA ESTRICTA DE VIDEOS POR PLANTILLAS (PLAN CON VIDEOS):
1. NO SE HARÁN VIDEOS QUE NO SEAN LOS PROPUESTOS: Todo post con formato 'Reel' o 'Video' DEBE elegir OBLIGATORIAMENTE una de las 20 plantillas/comandos de video de la lista oficial de arriba. Está terminantemente prohibido inventar o sugerir estilos de video fuera de estas plantillas.
2. Cada post que tenga formato 'Reel' o 'Video' debe incluir obligatoriamente los siguientes campos:
   - "videoCommand": El comando exacto de la plantilla seleccionada (ej: "${FLOW_COMMANDS[0].command}", "${FLOW_COMMANDS[2].command}", etc.)
   - "videoTemplateName": El nombre oficial de la plantilla seleccionada (ej: "${FLOW_COMMANDS[0].name}")
   - "videoCategory": Categoría oficial de la plantilla ("E-Commerce & Productos", "Servicios & Marcas", "Lanzamientos & Revelación", o "Creativos & Tendencias")
   - "videoMotionStyle": El movimiento de cámara exacto de la plantilla seleccionada
   - "videoPrompt": Prompt cinematográfico en inglés derivado de la plantilla, adaptado al producto o rubro, especificando duración máxima de 10 segundos ("Maximum duration: 10 seconds --ar 9:16")
   - "videoDuration": 10 (Duración máxima estricta de 10 segundos)
   - "needsBaseImageFirst": true si el producto NO tiene foto real registrada (o hasProductImage es false). Recuerda: si el usuario no tiene imágenes de producto subidas, primero se debe generar la imagen comercial con nuestros agentes y luego el video a partir de ella. Si tiene foto real subida, false.
3. Si la publicación NO es 'Reel' ni 'Video', estos campos de video deben ser null.
4. REGLA OBLIGATORIA DE DISTRIBUCIÓN HORARIA DE VIDEOS (PRIMER FILTRO ANTI-COLISIÓN):
   - Se pueden publicar Reels en las mejores horas del día, pero NUNCA acumules más de 7 videos en un mismo minuto exacto.
   - Si planificas varios Reels, distribúyelos en días distintos cuando sea posible y varía los minutos dentro de las horas pico (ej. "10:02", "12:04", "19:03", "20:06") para evitar saturar el mismo minuto.
${state.busyVideoSlotsContext ? `${state.busyVideoSlotsContext}\n` : ""}\n` : "";

  const feedAuditPlanningContext = state.feedAudit ? `
DIAGNÓSTICO DEL FEED ACTUAL DE INSTAGRAM (AUDITADO POR NUESTROS AGENTES):
- Score Actual del Feed: ${state.feedAudit.overallScore || 68}/100
- Diagnóstico Estético: "${state.feedAudit.brandAestheticSummary || 'Sin resumen'}"
- FUGAS DE CONVERSIÓN A RESOLVER EN ESTA ESTRATEGIA (OBLIGATORIO):
${(state.feedAudit.detectedFlaws || []).map((f: string) => `  * ${f}`).join('\n')}
- FORTALEZAS VISUALES A POTENCIAR:
${(state.feedAudit.detectedStrengths || []).map((s: string) => `  * ${s}`).join('\n')}
- PILARES RECOMENDADOS:
${(state.feedAudit.suggestedPillars || []).join(', ')}

INSTRUCCIÓN TÁCTICA DEL AGENTE ESTRATEGA:
Cada publicación debe ser un antídoto contra las fugas de conversión detectadas en la auditoría. Si se detectó falta de precios, llamadas a la acción débiles o bajo apetito visual, los copys, formatos y directivas de arte deben compensarlo agresivamente con ganchos claros, precios visibles y diseño persuasivo.
\n` : "";

  const prompt = `Eres un Social Media Planner experto, entrenado con los mejores frameworks de crecimiento (BH Skills). 
Basándote en el siguiente análisis, genera un plan táctico de publicaciones.

ANÁLISIS ESTRATÉGICO:
${state.analysis}

${feedAuditPlanningContext}${contactContext}${catalogInstruction}${commercialPosterRule}${videoTemplatesContext}${state.promotions ? `PROMOCIONES Y OFERTAS CLAVE DEL NEGOCIO (Incluye estas promociones, precios o combos reales en los ganchos y copys comerciales):\n"${state.promotions}"\n\n` : ""}${state.nicheContext ? `CONTEXTO DEL RADAR DE NICHO (Últimos 30 días):\n${state.nicheContext}\n\n` : ""}${stylesContext}

HISTORIAL DE POSTS Y RENDIMIENTO (Analiza esto para replicar qué formatos/ideas tuvieron más likes/alcance, y descarta lo que no sirvió):
${state.history}

${state.feedback ? `\n¡ATENCIÓN! El Agente Revisor rechazó tu última estrategia por el siguiente motivo:\n"${state.feedback}"\nCORRIGE Y MEJORA ESTA VERSIÓN PARA QUE SEA APROBADA.\n` : ""}

${rules}
${quotaConstraintRule}

REGLAS DE NEGOCIO:
- Si la plataforma incluye 'TikTok' y el plan lo permite, el formato puede ser 'Reel' o 'Video'. Si el plan tiene 0 videos, enfócate en otras plataformas o formatos de foto/carrusel.
- Formatos permitidos: ${state.maxVideos > 0 ? "Reel, Carrusel, Historia, Post Fijo" : "Carrusel, Historia, Post Fijo"}.

DEBES GENERAR UNA ESTRUCTURA DE JSON válida que contenga un arreglo 'strategy' con exactamente este formato por cada publicación:
{
  "weekNumber": 1, 
  "dayOffset": 0, // 0 = hoy, 1 = mañana... hasta 6
  "suggestedTime": "HH:MM",
  "format": "Formato exacto (${state.maxVideos > 0 ? 'Reel, Carrusel, Post Fijo o Historia' : 'Post Fijo, Carrusel o Historia'})",
  "hook": "Gancho corto y potente",
  "content": "Resumen del contenido a grabar/diseñar",
  "cta": "Llamado a la acción (incluyendo canal de contacto)",
  "productId": "ID del producto o servicio asignado si aplica (o null)",
  "productName": "Nombre exacto del producto o servicio si aplica (o null)",
  "productDescription": "Descripción breve del producto o servicio (o null)",
  "productPrice": "Precio normal si aplica (ej: '$12.990') o null",
  "productOfferPrice": "Precio oferta o promoción si aplica (ej: '$10.000') o null",
  "baseImageUrl": "URL de la foto si el producto tiene foto real, o null si no tiene",
  "hasProductImage": true o false,
  "isCommercialPoster": ${state.isCommercialPoster ? "true" : "false"},
  "visualStyle": "Nombre del estilo visual de imagen asignado (o null)",
  "promptTemplateId": "ID del estilo visual de imagen asignado (o null)",
  "previewUrl": "URL de preview del estilo visual (o null)",
  "imageDirection": "Instrucción de imagen aplicando el estilo y destacando el producto",
  "videoCommand": "Comando de video oficial de las 20 plantillas si es Reel (ej: '${FLOW_COMMANDS[0].command}') o null",
  "videoTemplateName": "Nombre oficial de la plantilla de video si es Reel (ej: '${FLOW_COMMANDS[0].name}') o null",
  "videoCategory": "Categoría de la plantilla de video si es Reel o null",
  "videoMotionStyle": "Movimiento de cámara si es Reel o null",
  "videoPrompt": "Prompt cinematográfico en inglés para el video (max 10s --ar 9:16) si es Reel o null",
  "videoDuration": 10,
  "needsBaseImageFirst": true o false si es Reel (true si no tiene foto real previa, false si tiene)
}

GENERA EXACTAMENTE ${state.postsPerWeek} PUBLICACIONES DISTRIBUIDAS EN LOS PRÓXIMOS DÍAS.
IMPORTANTE: Sé breve y directo en cada campo (máximo 1 frase corta por idea/hook/content), ya que el copy completo y la imagen o video final se generarán al momento de publicar.
DEVUELVE ÚNICAMENTE EL JSON SIN MARKDOWN.`;

  const rawStrategy = await generateFreeText(prompt);
  return { rawStrategy };
}

// 4. Nodo 3: Refinamiento y Validación en JavaScript puro (<2ms, sin llamada LLM extra)
async function validationNode(state: StrategyState): Promise<Partial<StrategyState>> {
  console.log(`[LangGraph Strategy] validationNode - Parseando y validando JSON en código...`);

  let strategy: any[] = [];
  try {
      const cleaned = (state.rawStrategy || '').replace(/```json/gi, '').replace(/```/g, '').trim();
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      const jsonSlice = firstBrace !== -1 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;
      const obj = JSON.parse(jsonSlice);
      strategy = Array.isArray(obj?.strategy) ? obj.strategy : (Array.isArray(obj) ? obj : []);
  } catch (e) {
      console.error("[LangGraph Strategy] Error parsing rawStrategy JSON:", e);
      strategy = [];
  }

  // Garantizar flag isCommercialPoster si fue solicitado
  if (state.isCommercialPoster) {
    strategy = strategy.map(item => ({
      ...item,
      isCommercialPoster: true
    }));
  }

  // Post-procesamiento estricto de seguridad de límites de video y plantillas oficiales
  if (state.maxVideos <= 0) {
    strategy = strategy.map(item => {
      if (item.format === 'Reel' || item.format === 'Video') {
        return { 
          ...item, 
          format: 'Post Fijo',
          videoCommand: null,
          videoTemplateName: null,
          videoCategory: null,
          videoMotionStyle: null,
          videoPrompt: null,
          videoDuration: null,
          needsBaseImageFirst: false
        };
      }
      return item;
    });
  } else {
    let videoCount = 0;
    strategy = strategy.map(item => {
      const isReel = item.format === 'Reel' || item.format === 'Video';
      if (isReel) {
        videoCount++;
        if (videoCount > state.maxVideos) {
          return { 
            ...item, 
            format: 'Post Fijo',
            videoCommand: null,
            videoTemplateName: null,
            videoCategory: null,
            videoMotionStyle: null,
            videoPrompt: null,
            videoDuration: null,
            needsBaseImageFirst: false
          };
        }

        // Validar que el Reel tenga un comando propuesto de las 20 plantillas oficiales
        const matchedCmd = FLOW_COMMANDS.find(c => 
          c.command.toLowerCase() === (item.videoCommand || '').toLowerCase() ||
          c.name.toLowerCase() === (item.videoTemplateName || '').toLowerCase()
        );

        // Si no vino comando o no es uno de los propuestos, asignar uno adecuado según rubro
        const isFood = /comida|gastronom|restauran|cafe|hamburgue|pizz/i.test(state.businessType);
        const isService = /servicio|abogad|clinic|consult|inmobil/i.test(state.businessType);
        const defaultCmd = isFood
          ? (FLOW_COMMANDS.find(c => c.command === '/fresh food reveal') || FLOW_COMMANDS[0])
          : isService
          ? (FLOW_COMMANDS.find(c => c.command === '/office tour glide') || FLOW_COMMANDS.find(c => c.command === '/client testimonial hero') || FLOW_COMMANDS[0])
          : FLOW_COMMANDS[0]; // /360 product orbit

        const finalCmd = matchedCmd || defaultCmd;

        return {
          ...item,
          format: 'Reel',
          videoCommand: finalCmd.command,
          videoTemplateName: finalCmd.name,
          videoCategory: finalCmd.category,
          videoMotionStyle: item.videoMotionStyle || finalCmd.cameraMovement,
          videoPrompt: item.videoPrompt || `${finalCmd.defaultEnglishPrompt} Maximum duration: 10 seconds --ar 9:16`,
          videoDuration: 10,
          needsBaseImageFirst: !item.baseImageUrl
        };
      }
      return item;
    });
  }

  // Asegurar que la cantidad de publicaciones no exceda postsPerWeek
  if (strategy.length > state.postsPerWeek) {
    strategy = strategy.slice(0, state.postsPerWeek);
  }

  // Primer filtro intra-estrategia: evitar que dos Reels del mismo cliente caigan en el mismo día+minuto exacto (mueve solo +1 min)
  const usedReelDayTimeKeys = new Set<string>();
  strategy = strategy.map((item) => {
    const isReel = item.format === 'Reel' || item.format === 'Video';
    if (!isReel) return item;

    const dayOff = typeof item.dayOffset === 'number' && Number.isFinite(item.dayOffset) ? Math.max(0, Math.floor(item.dayOffset)) : 0;
    const rawTime = typeof item.suggestedTime === 'string' && /^\d{1,2}:\d{2}/.test(item.suggestedTime.trim())
      ? item.suggestedTime.trim()
      : '11:00';
    const [hRaw, mRaw] = rawTime.split(':').map(Number);
    let h = Math.max(8, Math.min(21, Number.isFinite(hRaw) ? hRaw : 11));
    let m = Number.isFinite(mRaw) ? Math.max(0, Math.min(59, mRaw)) : 0;

    let candidate = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    let key = `${dayOff}|${candidate}`;
    let guard = 0;
    while (usedReelDayTimeKeys.has(key) && guard < 30) {
      guard++;
      const totalMin = Math.min(21 * 60 + 45, Math.max(8 * 60 + 30, h * 60 + m + 1));
      h = Math.floor(totalMin / 60);
      m = totalMin % 60;
      candidate = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      key = `${dayOff}|${candidate}`;
    }
    usedReelDayTimeKeys.add(key);

    return {
      ...item,
      dayOffset: dayOff,
      suggestedTime: candidate,
    };
  });

  return { strategy };
}

// 4.5. Nodo 4: QA Revisor (Nuevo)
async function evaluationNode(state: StrategyState): Promise<Partial<StrategyState>> {
  console.log(`[LangGraph Strategy] evaluationNode - Revisión número ${state.revisionCount + 1}`);

  const prompt = `Eres un Revisor de Estrategia de Contenidos QA Senior.
Tu trabajo es revisar la estrategia de posts propuesta y verificar si cumple con las expectativas del cliente y si tiene sentido con el rendimiento histórico.

EXPECTATIVAS DEL CLIENTE:
${state.expectations || "No hay expectativas específicas. (Se espera alta calidad)."}

RENDIMIENTO HISTÓRICO:
${state.history}

ESTRATEGIA PROPUESTA:
${JSON.stringify(state.strategy, null, 2)}

INSTRUCCIONES:
1. Evalúa críticamente si la estrategia es coherente, si respeta lo que pidió el cliente, y si innova en base al historial (replicando lo que tuvo métricas altas y evitando lo que tuvo bajas).
2. Si la estrategia es muy buena, apruébala.
3. Si le falta precisión, no cumple la expectativa o repite mucho el historial, recházala y da retroalimentación detallada para que el Planner la mejore.

DEVUELVE ÚNICAMENTE UN JSON válido con este formato:
{
  "approved": boolean,
  "feedback": "razón de rechazo o de aprobación"
}
SIN MARKDOWN.`;

  const reviewText = await generateFreeText(prompt);
  let approved = false;
  let feedback = "No se pudo validar la estrategia.";
  try {
      const clean = reviewText.replace(/```json/g, '').replace(/```/g, '').trim();
      const obj = JSON.parse(clean);
      approved = !!obj.approved;
      feedback = obj.feedback || "";
  } catch (e) {
      console.error("[LangGraph Strategy] Error parsing review JSON:", e);
      approved = true; // Fallback to true if AI hallucinates
  }

  return { approved, feedback, revisionCount: state.revisionCount + 1 };
}

// 5. Construcción del Grafo (Optimizado a 1 sola llamada LLM: plan -> validate, evitando 504 Gateway Time-out)
export function createStrategyWorkflow() {
  return new StateGraph(StrategyAnnotation)
    .addNode("plan", planningNode)
    .addNode("validate", validationNode)
    .addEdge(START, "plan")
    .addEdge("plan", "validate")
    .addEdge("validate", END)
    .compile();
}

/**
 * Ejecuta el flujo completo de estrategia profesional
 */
export async function runProfessionalStrategyWorkflow(
    businessType: string, 
    goal: string, 
    expectations: string, 
    connectedPlatforms: string[],
    history: string,
    nicheContext: string = "",
    postsPerWeek: number = 5,
    promotions: string = "",
    promptStyles: any[] = [],
    businessData: any = {},
    planId: string = "pro",
    maxVideos: number = 2,
    catalogItems: any[] = [],
    catalogUsage: string = "mixed",
    remainingPosts: number = 5,
    remainingVideos: number = 2,
    remainingImages: number = 8,
    isCommercialPoster: boolean = false,
    feedAudit: any = null,
    selectedFormats: string[] = ['Post Fijo', 'Carrusel', 'Historia', 'Reel'],
    busyVideoSlotsContext: string = ""
) {
  const app = createStrategyWorkflow();
  const initialState = {
    businessType,
    goal,
    expectations,
    promotions,
    businessData,
    connectedPlatforms,
    history,
    nicheContext,
    promptStyles,
    catalogItems,
    catalogUsage,
    postsPerWeek,
    planId,
    maxVideos,
    remainingPosts,
    remainingVideos,
    remainingImages,
    isCommercialPoster: Boolean(isCommercialPoster),
    selectedFormats,
    feedAudit,
    busyVideoSlotsContext,
    analysis: "",
    rawStrategy: "",
    strategy: [],
    revisionCount: 0,
    feedback: "",
    approved: false
  };

  try {
    const finalState = await app.invoke(initialState);
    return {
      analysis: finalState.analysis,
      strategy: finalState.strategy
    };
  } catch (error) {
    console.error("[LangGraph Strategy] Error en el flujo:", error);
    throw error;
  }
}
