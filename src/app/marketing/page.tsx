"use client";

import { useState } from "react";
import Link from "next/link";
import ProductEcosystemBar from "../../components/landings/ProductEcosystemBar";
import ProductEcosystemFooter from "../../components/landings/ProductEcosystemFooter";

type BusinessPresetKey = "gastronomia" | "comercio" | "servicios";
type FormatPresetKey = "post" | "story" | "reel";
type DayKey = "Lun" | "Mar" | "Mié" | "Jue" | "Vie" | "Sáb" | "Dom";

interface DayPost {
  day: DayKey;
  format: FormatPresetKey;
  shortFormatLabel: "Post" | "Story" | "Reel";
  headline: string;
  badge: string;
  caption: string;
  scheduleSlot: string;
  channels: string[];
  ctaPreview: string;
  imageSrc?: string;
  itemTitle: string;
  itemPrice: string;
  itemPromo: string;
}

interface BusinessPreset {
  label: string;
  shortLabel: string;
  businessName: string;
  category: string;
  proofBg: string;
  proofAccent: string;
  catalogTag: string;
  weekPosts: Record<DayKey, DayPost>;
}

const WEEK_DAYS: DayKey[] = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const STUDIO_PRESETS: Record<BusinessPresetKey, BusinessPreset> = {
  gastronomia: {
    label: "Gastronomía · Manía Restobar",
    shortLabel: "Gastronomía",
    businessName: "Manía Restobar",
    category: "Gastronomía",
    proofBg: "#1E1714",
    proofAccent: "#D64520",
    catalogTag: "Desde Carta QR",
    weekPosts: {
      Lun: {
        day: "Lun",
        format: "post",
        shortFormatLabel: "Post",
        itemTitle: "4 Hand Rolls Panko (Pollo, Queso y Palta)",
        itemPrice: "$10.000",
        itemPromo: "Lunes de promo: 4 Hand Rolls por $10.000",
        headline: "Lunes sin cocinar: 4 Hand Rolls crujientes recién apanados",
        badge: "LUNES DE PROMO",
        caption:
          "Pollo teriyaki, queso crema y palta fresca envueltos en arroz crocante en panko. Hoy lunes te llevas 4 Hand Rolls completos por $10.000 pidiendo directo por WhatsApp o en nuestra Carta QR. ¿Con quién compartes esta promo?",
        scheduleSlot: "Lunes, 18:30 hrs",
        channels: ["Instagram Feed", "Facebook"],
        ctaPreview: "Pedir por WhatsApp",
        imageSrc: "/demo-mania/d01.png",
      },
      Mar: {
        day: "Mar",
        format: "reel",
        shortFormatLabel: "Reel",
        itemTitle: "Tabla Mar y Tierra (Comen 3)",
        itemPrice: "$15.990",
        itemPromo: "Martes para compartir: camarones al ajillo y mechada",
        headline: "Guion 25s: Tabla Mar y Tierra saliendo de cocina",
        badge: "GUION REEL 9:16",
        caption:
          "[0-3s Gancho]: Plano cercano vertiendo camarones salteados al ajillo sobre carne mechada deshilachada y papas rústicas. [4-18s]: Mostramos las 3 salsas de la casa y lo que rinde para 3 personas. [19-25s Cierre]: 'Hoy martes a $15.990 en Manía Restobar'.",
        scheduleSlot: "Martes, 19:00 hrs",
        channels: ["Instagram Reels", "TikTok"],
        ctaPreview: "Guardar guion",
        imageSrc: "/demo-mania/d02.png",
      },
      Mié: {
        day: "Mié",
        format: "story",
        shortFormatLabel: "Story",
        itemTitle: "Miércoles 2x1 en Mojitos (Sabores de la Casa)",
        itemPrice: "2x1",
        itemPromo: "Maracuyá, frambuesa o clásico hasta las 22:00 hrs",
        headline: "Corte de semana con 2x1 en Mojitos hasta las 22:00",
        badge: "STORY 2x1",
        caption:
          "Historia interactiva con sticker de votación: '¿Clásico, Maracuyá o Frambuesa hoy a las 19:30?'. Incluye recordatorio de 2x1 hasta las 22:00 hrs y link directo a la carta de coctelería.",
        scheduleSlot: "Miércoles, 18:00 hrs",
        channels: ["Instagram Stories"],
        ctaPreview: "Ver carta de bar",
        imageSrc: "/demo-mania/d03.png",
      },
      Jue: {
        day: "Jue",
        format: "post",
        shortFormatLabel: "Post",
        itemTitle: "Pack Jueves: 3 Churrascos (Italiano, Luco, Chacarero)",
        itemPrice: "$10.000",
        itemPromo: "Válido jueves todo el día en salón o retiro",
        headline: "Jueves de trío clásico: 3 Churrascos recién armados a $10.000",
        badge: "JUEVES CHURRASCOS",
        caption:
          "¿Team Italiano, Barros Luco o Chacarero? Este jueves no tienes que elegir uno: llévate los tres por $10.000 en pan amasado tibio para compartir en salón o retirar camino a casa.",
        scheduleSlot: "Jueves, 19:30 hrs",
        channels: ["Instagram Feed", "Facebook"],
        ctaPreview: "Pedir retiro",
        imageSrc: "/demo-mania/d04.png",
      },
      Vie: {
        day: "Vie",
        format: "story",
        shortFormatLabel: "Story",
        itemTitle: "Chorrillana XXL para Compartir",
        itemPrice: "$16.990",
        itemPromo: "Viernes en mesa: pican 4 personas + 2 huevos fritos",
        headline: "Viernes de Chorrillana XXL humeante directo a tu mesa",
        badge: "STORY VIERNES",
        caption:
          "Secuencia lista de viernes tarde: foto directa de la paila recién salida con carne picada, papas rústicas y 2 huevos fritos, encuesta rápida para juntar al grupo y botón de reserva al DM.",
        scheduleSlot: "Viernes, 19:15 hrs",
        channels: ["Instagram Stories"],
        ctaPreview: "Reservar al DM",
        imageSrc: "/demo-mania/d05.png",
      },
      Sáb: {
        day: "Sáb",
        format: "reel",
        shortFormatLabel: "Reel",
        itemTitle: "Noche de Coctelería: 2 Cócteles de Autor",
        itemPrice: "$9.990",
        itemPromo: "Sábado música en terraza con reserva",
        headline: "Guion 20s: Barra encendida y 2 cócteles a $9.990",
        badge: "REEL BARRA",
        caption:
          "[0-3s Gancho]: Hielo cristalino cayendo en copa con humo frío y frutos rojos. [4-14s]: Planos rápidos de barra y terraza llena el sábado pasado. [15-20s Cierre]: '2 cócteles por $9.990 reservando tu mesa al DM'.",
        scheduleSlot: "Sábado, 20:30 hrs",
        channels: ["Instagram Reels", "TikTok"],
        ctaPreview: "Reservar mesa",
        imageSrc: "/demo-mania/d06.png",
      },
      Dom: {
        day: "Dom",
        format: "post",
        shortFormatLabel: "Post",
        itemTitle: "Burger Doble + Papas Rústicas",
        itemPrice: "$6.990",
        itemPromo: "Promo domingo con delivery directo por WhatsApp",
        headline: "Domingo sin moverte del sillón: Doble Cheddar y Papas a $6.990",
        badge: "DOMINGO",
        caption:
          "Doble medallón a la plancha, cheddar fundido, cebolla crispy y papas rústicas crujientes por $6.990. Pide directo por nuestro WhatsApp y ahorra las comisiones de aplicaciones.",
        scheduleSlot: "Domingo, 19:00 hrs",
        channels: ["Instagram Feed", "WhatsApp"],
        ctaPreview: "Pedir por WhatsApp",
        imageSrc: "/demo-mania/d07.png",
      },
    },
  },
  comercio: {
    label: "Tienda y Calzado",
    shortLabel: "Comercio",
    businessName: "Atelier Sur Calzado",
    category: "Comercio y Retail",
    proofBg: "#1F242D",
    proofAccent: "#D64520",
    catalogTag: "Catálogo Central",
    weekPosts: {
      Lun: {
        day: "Lun",
        format: "post",
        shortFormatLabel: "Post",
        itemTitle: "Botín Chelsea Cuero Nobuck Impermeable",
        itemPrice: "$54.990",
        itemPromo: "Envío gratis a todo Chile + 3 cuotas sin interés",
        headline: "Cuero chileno impermeable para caminar todo el invierno",
        badge: "ENVÍO GRATIS",
        caption:
          "No necesitas cambiar de botines cada temporada. Nuestro modelo Chelsea en cuero nobuck tiene suela cosida antideslizante y forro térmico suave. Pídelo hoy a $54.990 con envío sin costo a todo Chile.",
        scheduleSlot: "Lunes, 20:00 hrs",
        channels: ["Instagram Feed", "Facebook"],
        ctaPreview: "Reservar mi talla",
      },
      Mar: {
        day: "Mar",
        format: "story",
        shortFormatLabel: "Story",
        itemTitle: "Reposición Tallas 36 a 44 en Cuero Nobuck",
        itemPrice: "$54.990",
        itemPromo: "Stock recién llegado a tienda con retiro en 2 horas",
        headline: "Llegaron tallas nuevas: revisa si está la tuya hoy",
        badge: "STOCK REPUESTO",
        caption:
          "Secuencia corta mostrando las cajas recién abiertas del taller, tabla simple de medidas del pie y cajita de pregunta directa para confirmar stock por número.",
        scheduleSlot: "Martes, 12:30 hrs",
        channels: ["Instagram Stories"],
        ctaPreview: "Consultar número",
      },
      Mié: {
        day: "Mié",
        format: "reel",
        shortFormatLabel: "Reel",
        itemTitle: "Prueba de Impermeabilidad en Vivo",
        itemPrice: "$54.990",
        itemPromo: "Tratamiento hidrófugo garantizado en cuero nacional",
        headline: "Guion 30s: Prueba de agua en vivo directo sobre cuero nobuck",
        badge: "GUION DEMO",
        caption:
          "[0-3s Gancho]: Vaso de agua cayendo sobre el botín y escurriendo sin dejar mancha. [4-20s]: Explicamos el tratamiento hidrófugo y la costura de planta. [21-30s Cierre]: 'Despacho en 24h y primer cambio de talla gratis'.",
        scheduleSlot: "Miércoles, 20:30 hrs",
        channels: ["Instagram Reels", "TikTok"],
        ctaPreview: "Ver modelo",
      },
      Jue: {
        day: "Jue",
        format: "post",
        shortFormatLabel: "Post",
        itemTitle: "Kit Cuidado y Limpieza de Cuero + Impermeabilizante",
        itemPrice: "$14.990",
        itemPromo: "Llévalo a $9.990 junto a tus botines de temporada",
        headline: "Haz que tu calzado dure cinco inviernos con 3 minutos al mes",
        badge: "CUIDADO CUERO",
        caption:
          "Cepillo de cerda suave, bálsamo hidratante natural y spray protector sin siliconas. Cuida tus zapatos desde el primer día y mantenlos firmes frente a la lluvia.",
        scheduleSlot: "Jueves, 19:00 hrs",
        channels: ["Instagram Feed", "Facebook"],
        ctaPreview: "Sumar a mi compra",
      },
      Vie: {
        day: "Vie",
        format: "story",
        shortFormatLabel: "Story",
        itemTitle: "Últimos 4 pares Color Tabaco",
        itemPrice: "$54.990",
        itemPromo: "Despacho viernes tarde antes de las 17:00 hrs",
        headline: "Últimos 4 pares tono Tabaco para entrega mañana",
        badge: "ÚLTIMOS PARES",
        caption:
          "Historia enfocada en disponibilidad real de tienda: foto con luz natural en vitrina, tallas restantes marcadas y botón directo a WhatsApp para cerrar venta antes del cierre de envíos.",
        scheduleSlot: "Viernes, 13:00 hrs",
        channels: ["Instagram Stories"],
        ctaPreview: "Apartar par",
      },
      Sáb: {
        day: "Sáb",
        format: "reel",
        shortFormatLabel: "Reel",
        itemTitle: "3 Tenidas de Fin de Semana con Botín Chelsea",
        itemPrice: "$54.990",
        itemPromo: "De la oficina a una salida de noche",
        headline: "Guion 25s: Un mismo botín para tres panoramas distintos",
        badge: "ESTILO",
        caption:
          "[0-4s]: Transición rápida con el botín puesto. [5-18s]: Jeans rectos, pantalón de gabardina y abrigo largo. [19-25s Cierre]: 'Abierto hoy sábado hasta las 19:00 hrs en Barrio Italia'.",
        scheduleSlot: "Sábado, 11:30 hrs",
        channels: ["Instagram Reels", "TikTok"],
        ctaPreview: "Visitar tienda",
      },
      Dom: {
        day: "Dom",
        format: "post",
        shortFormatLabel: "Post",
        itemTitle: "Despacho Sin Costo Comprando Hoy Domingo",
        itemPrice: "$54.990",
        itemPromo: "Preparamos tu paquete primera hora del lunes",
        headline: "Compra tranquilo hoy domingo con envío gratis a todo Chile",
        badge: "DESPACHO LUNES",
        caption:
          "Si haces tu pedido antes de las 22:00 de hoy, tu paquete sale a primera hora del lunes con número de seguimiento directo a tu WhatsApp y cambio de talla sin costo.",
        scheduleSlot: "Domingo, 19:30 hrs",
        channels: ["Instagram Feed", "Facebook"],
        ctaPreview: "Comprar online",
      },
    },
  },
  servicios: {
    label: "Clínica y Servicios",
    shortLabel: "Servicios",
    businessName: "Clínica Dental Aurora",
    category: "Salud y Servicios",
    proofBg: "#172A28",
    proofAccent: "#D64520",
    catalogTag: "Catálogo Central",
    weekPosts: {
      Lun: {
        day: "Lun",
        format: "post",
        shortFormatLabel: "Post",
        itemTitle: "Limpieza Ultrasónica + Evaluación y Radiografía",
        itemPrice: "$29.990",
        itemPromo: "Pack preventivo con cupos esta semana",
        headline: "Tu limpieza dental completa en 40 minutos y sin molestias",
        badge: "PACK PREVENTIVO",
        caption:
          "Postergar el control preventivo siempre sale más caro después. Esta semana incluimos evaluación clínica, radiografía bitewing y limpieza ultrasónica por $29.990. Agenda tu hora directo por WhatsApp.",
        scheduleSlot: "Lunes, 19:00 hrs",
        channels: ["Instagram Feed", "LinkedIn"],
        ctaPreview: "Agendar hora",
      },
      Mar: {
        day: "Mar",
        format: "reel",
        shortFormatLabel: "Reel",
        itemTitle: "3 Señales de Alerta en Encías",
        itemPrice: "$29.990",
        itemPromo: "Control preventivo sin dolor en Providencia",
        headline: "Guion 25s: 3 señales de que necesitas limpieza preventiva",
        badge: "GUION EDUCATIVO",
        caption:
          "[0-3s Gancho]: 'Si al cepillarte ves un poco de sangrado, no lo dejes pasar'. [4-18s]: Explicamos cómo el ultrasonido retira el sarro sin dañar el esmalte. [19-25s Cierre]: 'Pack preventivo a $29.990 esta semana'.",
        scheduleSlot: "Martes, 20:00 hrs",
        channels: ["Instagram Reels", "TikTok"],
        ctaPreview: "Guardar consejo",
      },
      Mié: {
        day: "Mié",
        format: "story",
        shortFormatLabel: "Story",
        itemTitle: "3 Cupos Liberados para Mañana Jueves",
        itemPrice: "$29.990",
        itemPromo: "Horarios 16:00, 17:00 y 18:30 hrs disponibles",
        headline: "3 horas disponibles mañana en horario vespertino",
        badge: "AGENDA ABIERTA",
        caption:
          "Historia orientada a completar la agenda de la semana: presenta al especialista a cargo, detalla qué incluye el pack de $29.990 y abre chat directo por WhatsApp para tomar el cupo.",
        scheduleSlot: "Miércoles, 10:30 hrs",
        channels: ["Instagram Stories"],
        ctaPreview: "Tomar cupo",
      },
      Jue: {
        day: "Jue",
        format: "post",
        shortFormatLabel: "Post",
        itemTitle: "Blanqueamiento Clínico LED + Destartraje",
        itemPrice: "$89.990",
        itemPromo: "Evaluación previa sin costo en el mismo box",
        headline: "Aclara tu sonrisa de forma segura y supervisada en una sesión",
        badge: "ESTÉTICA DENTAL",
        caption:
          "Evita pastas abrasivas sin control médico. Trabajamos con gel desensibilizante antes y después de cada sesión para cuidar tu esmalte desde el minuto uno.",
        scheduleSlot: "Jueves, 19:00 hrs",
        channels: ["Instagram Feed", "Facebook"],
        ctaPreview: "Pedir evaluación",
      },
      Vie: {
        day: "Vie",
        format: "story",
        shortFormatLabel: "Story",
        itemTitle: "¿Miedo al dentista? Atención sin apuro",
        itemPrice: "Sábados abiertos",
        itemPromo: "Atención tranquila + anestesia tópica previa",
        headline: "Si evitas el dentista por nervios, mira cómo trabajamos aquí",
        badge: "ATENCIÓN CERCANA",
        caption:
          "Secuencia cercana mostrando la recepción tranquila, música ambiente y explicación paso a paso antes de tocar un diente. Encuesta rápida para agendar el sábado.",
        scheduleSlot: "Viernes, 13:30 hrs",
        channels: ["Instagram Stories"],
        ctaPreview: "Escribir al equipo",
      },
      Sáb: {
        day: "Sáb",
        format: "reel",
        shortFormatLabel: "Reel",
        itemTitle: "Mito vs Realidad sobre el Hilo Dental",
        itemPrice: "Consejo semanal",
        itemPromo: "Prevención práctica en 20 segundos",
        headline: "Guion 20s: Por qué el cepillo solo llega al 60% del diente",
        badge: "REEL PREVENTIVO",
        caption:
          "[0-3s]: Demostración visual con maqueta limpia. [4-15s]: Cómo pasar el hilo sin lastimar la encía en 30 segundos diarios. [16-20s]: 'Guárdalo para tu rutina de noche'.",
        scheduleSlot: "Sábado, 11:30 hrs",
        channels: ["Instagram Reels", "TikTok"],
        ctaPreview: "Compartir",
      },
      Dom: {
        day: "Dom",
        format: "post",
        shortFormatLabel: "Post",
        itemTitle: "Reserva en Línea Lunes a Sábado",
        itemPrice: "$29.990",
        itemPromo: "A 2 cuadras del Metro Pedro de Valdivia",
        headline: "Deja tu control anual agendado en 1 minuto para esta semana",
        badge: "AGENDA SEMANA",
        caption:
          "Atendemos desde las 08:30 hasta las 20:00 hrs para que no tengas que pedir permiso en el trabajo. Escríbenos directo y elige el horario que más te acomode.",
        scheduleSlot: "Domingo, 20:00 hrs",
        channels: ["Instagram Feed", "LinkedIn"],
        ctaPreview: "Elegir horario",
      },
    },
  },
};

const FAQS = [
  {
    q: "¿Necesito contratar Carta QR o Fideliza para usar SocialPilot Marketing?",
    a: "No. Puedes contratar solo Marketing, cargar tus productos y publicar en tus redes con total independencia. Si después decides activar Carta QR o Fideliza, comparten el mismo catálogo sin volver a subir nada.",
  },
  {
    q: "¿Las publicaciones se ven como plantillas repetidas?",
    a: "No. Al partir defines tu logo, colores, estilo visual y el tono con el que le hablas a tus clientes. Nuestros agentes arman cada gráfica y cada texto respetando esa identidad, en español directo y sin frases acartonadas.",
  },
  {
    q: "¿Cuánto tiempo toma dejar la semana lista?",
    a: "Unos 15 minutos los lunes. Eliges qué productos o promos quieres empujar, revisas las piezas preparadas por nuestros agentes, ajustas cualquier detalle si hace falta y dejas todo programado.",
  },
  {
    q: "¿Puedo publicar rápido desde el celular si saco una foto en el local?",
    a: "Sí. Manda la foto al bot de WhatsApp de tu cuenta con la promo que tienes en mente. Nuestros agentes adaptan la gráfica a tu marca y te devuelven el texto listo para aprobar desde el mismo teléfono.",
  },
  {
    q: "¿Hay contratos de permanencia o cobros sorpresa?",
    a: "Ninguno. Partes con 7 días gratis y 5 publicaciones de prueba sin ingresar tarjeta. Luego eliges el plan mensual que calza con tu ritmo y puedes cambiar o cancelar cuando quieras.",
  },
];

export default function MarketingProductLandingPage() {
  const [selectedBiz, setSelectedBiz] = useState<BusinessPresetKey>("gastronomia");
  const [selectedDay, setSelectedDay] = useState<DayKey>("Lun");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const activePreset = STUDIO_PRESETS[selectedBiz];
  const activePost = activePreset.weekPosts[selectedDay];
  const selectedFormat = activePost.format;

  const handleSelectFormatTab = (format: FormatPresetKey) => {
    if (activePost.format === format) return;
    const matchingDay = WEEK_DAYS.find((d) => activePreset.weekPosts[d].format === format);
    if (matchingDay) {
      setSelectedDay(matchingDay);
    }
  };

  return (
    <div
      className="theme-bloom min-h-screen bg-[var(--paper)] text-[var(--ink)] selection:bg-[#D64520]/15 selection:text-[var(--accent)] overflow-x-clip"
      style={{ fontFamily: "var(--font-instrument-sans), sans-serif" }}
    >
      {/* 1. Barra del ecosistema */}
      <ProductEcosystemBar
        vertical="marketing"
        productBadge="Marketing"
        surface="light"
        accentColorClass="text-[#D64520]"
        accentBgClass="bg-[#D64520]/10"
        accentBorderClass="border-[#D64520]/30"
        ctaLabel="Probar 7 días gratis"
        ctaHref="/registro?module=marketing&plan=free"
        secondaryAction={{
          label: "Ver demo en vivo",
          href: "/demo-plan-mania",
        }}
        navItems={[
          { label: "Estudio", href: "#estudio" },
          { label: "Comparativa", href: "#problema" },
          { label: "Proceso", href: "#como-funciona" },
          { label: "Planes", href: "#planes" },
          { label: "Preguntas", href: "#faq" },
        ]}
      />

      <main>
        {/* 2. HERO: Papel limpio sin grilla decorativa + Mesa de estudio en 1 sola superficie */}
        <section id="estudio" className="border-b border-[var(--border)] pt-12 pb-20 lg:pt-16 lg:pb-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
              {/* Columna izquierda (5 cols) */}
              <div className="lg:col-span-5 space-y-6 lg:pt-2">
                <h1
                  className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[var(--ink)] leading-[1.04]"
                  style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                >
                  Publica tus productos toda la semana{" "}
                  <span className="underline decoration-[var(--accent)] decoration-4 underline-offset-4">
                    sin perder las tardes diseñando.
                  </span>
                </h1>

                <p className="text-base leading-relaxed text-[var(--muted)]">
                  Conecta tu catálogo a nuestro equipo de agentes especializados. Preparan tus afiches comerciales, redactan textos directos para vender y dejan tu mes programado en minutos.
                </p>

                <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center lg:items-stretch xl:items-center gap-3 pt-1">
                  <Link
                    href="/registro?module=marketing&plan=esencial"
                    className="inline-flex items-center justify-center rounded-xl bg-[var(--accent)] hover:bg-[#B83616] px-6 py-3.5 text-sm font-semibold text-white transition-colors"
                  >
                    Crear 5 publicaciones gratis
                  </Link>
                  <Link
                    href="/demo-plan-mania"
                    className="inline-flex items-center justify-center rounded-xl border border-[var(--border)] bg-white hover:bg-[var(--well)] px-5 py-3.5 text-sm font-semibold text-[var(--ink)] transition-colors"
                  >
                    Ver demo en vivo
                  </Link>
                </div>

                <p className="text-xs font-medium text-[var(--muted)]">
                  Sin tarjeta de crédito. Pruebas con tus propios productos en 5 minutos.
                </p>

                <div className="border-t border-[var(--border)] pt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--muted)]">
                  <span>
                    <strong className="text-[var(--ink)]">15 min</strong> cada lunes
                  </span>
                  <span>
                    Hasta <strong className="text-[var(--ink)]">7 redes</strong>
                  </span>
                  <span>
                    Desde <strong className="text-[var(--accent)]">$49.990/mes</strong>
                  </span>
                </div>
              </div>

              {/* Columna derecha (7 cols): Una sola hoja de pruebas (cero cajas anidadas) */}
              <div className="lg:col-span-7">
                <div className="rounded-2xl bg-white border border-[var(--border)] p-5 sm:p-6">
                  {/* Cabecera + selector de rubro */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                    <div>
                      <div className="text-sm font-bold text-[var(--ink)]">
                        {activePreset.businessName}
                      </div>
                      <div className="text-xs text-[var(--muted)]">
                        {activePreset.catalogTag} · Haz clic en un día o cambia de rubro
                      </div>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-[var(--paper)] border border-[var(--border)] p-1">
                      {(Object.keys(STUDIO_PRESETS) as BusinessPresetKey[]).map((key) => {
                        const item = STUDIO_PRESETS[key];
                        const active = selectedBiz === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setSelectedBiz(key)}
                            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? "bg-[var(--ink)] text-white"
                                : "text-[var(--muted)] hover:text-[var(--ink)]"
                            }`}
                          >
                            {item.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Línea de producto fuente + selector de formato (plano, separado por 1px) */}
                  <div className="py-3.5 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2.5">
                        <span className="text-sm font-bold text-[var(--ink)] truncate">
                          {activePost.itemTitle}
                        </span>
                        <span className="font-mono text-xs font-bold text-[var(--accent)] shrink-0">
                          {activePost.itemPrice}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--muted)] truncate mt-0.5">
                        {activePost.itemPromo}
                      </p>
                    </div>

                    <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--paper)] p-0.5 shrink-0">
                      {(
                        [
                          { id: "post", label: "Post" },
                          { id: "story", label: "Story 9:16" },
                          { id: "reel", label: "Guion Reel" },
                        ] as Array<{ id: FormatPresetKey; label: string }>
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => handleSelectFormatTab(tab.id)}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                            selectedFormat === tab.id
                              ? "bg-[var(--accent)] text-white"
                              : "text-[var(--muted)] hover:text-[var(--ink)]"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Salida: Creativo + Copy editorial en columnas limpias */}
                  <div className="py-5 grid grid-cols-1 gap-5 sm:grid-cols-12 items-stretch">
                    {/* Pieza visual */}
                    <div className="sm:col-span-5">
                      {activePost.imageSrc ? (
                        <div className="relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--ink)] aspect-square">
                          <img
                            src={activePost.imageSrc}
                            alt={activePost.itemTitle}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between rounded-lg bg-[#1E1714]/88 px-2.5 py-1 text-[10px] font-mono text-white">
                            <span className="truncate">{activePreset.businessName}</span>
                            <span className="text-[#E59866] font-bold shrink-0">{activePost.badge}</span>
                          </div>
                        </div>
                      ) : (
                        <div
                          className="rounded-xl p-5 text-white flex flex-col justify-between aspect-square border border-[#1E1714]/15"
                          style={{ backgroundColor: activePreset.proofBg }}
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2.5">
                            <span className="text-[11px] font-semibold text-white/80 truncate">
                              {activePreset.businessName}
                            </span>
                            <span className="font-mono text-[10px] font-bold text-[#E59866] shrink-0">
                              {activePost.badge}
                            </span>
                          </div>

                          <div className="my-2 space-y-3">
                            <p
                              className="text-base font-bold leading-snug text-white"
                              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                            >
                              {activePost.headline}
                            </p>
                            <div className="inline-block rounded bg-white px-2.5 py-1 font-mono text-xs font-bold text-[#1E1714]">
                              {activePost.itemPrice}
                            </div>
                          </div>

                          <div className="flex items-center justify-between border-t border-white/15 pt-2.5 text-[11px] text-white/75">
                            <span>{activePreset.category}</span>
                            <span className="font-semibold text-white">{activePost.ctaPreview}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Copy comercial (sin tarjeta anidada extra, separado en desktop por borde lateral) */}
                    <div className="sm:col-span-7 sm:border-l sm:border-[var(--border)] sm:pl-5 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <span className="text-xs font-bold text-[var(--accent)]">
                            Copy listo para publicar
                          </span>
                          <span className="font-mono text-[11px] text-[var(--muted)]">
                            {activePost.scheduleSlot}
                          </span>
                        </div>
                        <p className="text-sm leading-relaxed text-[var(--ink)]">
                          “{activePost.caption}”
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-[var(--muted)]">Canales programados</span>
                        <div className="flex flex-wrap gap-1.5">
                          {activePost.channels.map((ch) => (
                            <span
                              key={ch}
                              className="rounded-md bg-[var(--paper)] border border-[var(--border)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--ink)]"
                            >
                              {ch}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Tira interactiva semanal (Lun - Dom) en tinta + terracota */}
                  <div className="border-t border-[var(--border)] pt-4">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-semibold text-[var(--ink)]">
                        Parrilla semanal
                      </span>
                      <span className="font-mono text-[11px] text-[var(--muted)]">
                        7 piezas listas
                      </span>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {WEEK_DAYS.map((day) => {
                        const dayPost = activePreset.weekPosts[day];
                        const isActiveSlot = selectedDay === day;
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => setSelectedDay(day)}
                            aria-pressed={isActiveSlot}
                            className={`rounded-lg py-2 px-1 text-center border transition-colors cursor-pointer ${
                              isActiveSlot
                                ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                                : "border-[var(--border)] bg-[var(--paper)] text-[var(--muted)] hover:border-[var(--ink)]/40 hover:text-[var(--ink)]"
                            }`}
                          >
                            <div className="font-mono text-[11px] font-bold">{day}</div>
                            <div
                              className={`mt-0.5 text-[10px] truncate ${
                                isActiveSlot ? "text-[#E59866]" : "opacity-80"
                              }`}
                            >
                              {dayPost.shortFormatLabel}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. COMPARATIVA EDITORIAL LIMPIA */}
        <section id="problema" className="border-b border-[var(--border)] bg-[var(--well)] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2
                className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                Hacerlo a mano te roba las tardes. Contratar agencia te cuesta cinco veces más.
              </h2>
              <p className="mt-3 text-base text-[var(--muted)] leading-relaxed">
                Sentarte a las 9 de la noche a pensar qué subir después de cerrar caja agota. Y pagar $450.000 al mes para que una agencia te siga pidiendo las fotos y los precios tampoco resuelve el ritmo diario.
              </p>
            </div>

            <div className="mt-10 rounded-2xl border border-[var(--border)] bg-white overflow-hidden">
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-[var(--border)] bg-[var(--paper)] text-xs font-bold">
                <div className="md:col-span-3 px-6 py-3.5 text-[var(--muted)]">Qué comparamos</div>
                <div className="md:col-span-4 px-6 py-3.5 text-rose-800 border-t md:border-t-0 md:border-l border-[var(--border)]">
                  A mano o agencia tradicional
                </div>
                <div className="md:col-span-5 px-6 py-3.5 text-[var(--accent)] border-t md:border-t-0 md:border-l border-[var(--border)]">
                  Con SocialPilot Marketing
                </div>
              </div>

              {[
                {
                  metric: "Tiempo semanal",
                  before: "6 a 8 horas perdidas improvisando textos y buscando fotos.",
                  after: "15 minutos los lunes revisando y aprobando tu calendario.",
                },
                {
                  metric: "Precios y ofertas",
                  before: "Escribes todo otra vez aunque ya lo tengas en tu carta o planilla.",
                  after: "Conectado a tu Catálogo Central: eliges el producto y sale la pieza.",
                },
                {
                  metric: "Imagen de marca",
                  before: "Plantillas sueltas donde cada semana tu local parece otro.",
                  after: "Tu logo, colores y forma de hablar consistentes en cada post.",
                },
                {
                  metric: "Costo y rapidez",
                  before: "$300.000 a $450.000 al mes y días de espera por cada ajuste.",
                  after: "Desde $49.990/mes y cambias una oferta en segundos.",
                },
              ].map((row, idx) => (
                <div
                  key={row.metric}
                  className={`grid grid-cols-1 md:grid-cols-12 text-sm ${
                    idx > 0 ? "border-t border-[var(--border)]" : ""
                  }`}
                >
                  <div className="md:col-span-3 px-6 py-5 font-bold text-[var(--ink)]">
                    {row.metric}
                  </div>
                  <div className="md:col-span-4 px-6 py-5 text-[var(--muted)] border-t md:border-t-0 md:border-l border-[var(--border)]">
                    {row.before}
                  </div>
                  <div className="md:col-span-5 px-6 py-5 text-[var(--ink)] bg-[var(--paper)]/55 border-t md:border-t-0 md:border-l border-[var(--border)] font-medium">
                    {row.after}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. CÓMO FUNCIONA (3 pasos directos) */}
        <section id="como-funciona" className="border-b border-[var(--border)] bg-[var(--paper)] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl">
                <h2
                  className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]"
                  style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                >
                  De tu catálogo al calendario de redes en tres pasos.
                </h2>
              </div>
              <Link
                href="/registro?module=marketing&plan=esencial"
                className="text-xs font-bold text-[var(--accent)] hover:underline shrink-0"
              >
                Configurar mi cuenta ahora →
              </Link>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-3">
              {[
                {
                  num: "01",
                  tag: "Una sola vez",
                  title: "Cargas tu identidad y tu catálogo",
                  desc: "Subes tu logo, colores y tus productos o servicios. Si ya usas Carta QR o Fideliza, tus ítems aparecen listos sin repetir el trabajo.",
                  deliverable: "Logo, paleta y catálogo central",
                },
                {
                  num: "02",
                  tag: "En segundos",
                  title: "Nuestros agentes arman tus piezas",
                  desc: "Desde el panel o enviando una foto por WhatsApp, nuestros agentes diseñan el afiche, redactan el copy y preparan los guiones de Reels.",
                  deliverable: "Afiches comerciales y textos listos",
                },
                {
                  num: "03",
                  tag: "En automático",
                  title: "Apruebas la semana y se publica solo",
                  desc: "Revisas todo tu calendario en una sola vista y SocialPilot publica en los horarios elegidos en tus redes conectadas.",
                  deliverable: "Publicación directa en Meta y redes",
                },
              ].map((step) => (
                <div key={step.num} className="flex flex-col justify-between pt-5 border-t-2 border-[var(--ink)]">
                  <div>
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="font-bold text-[var(--accent)]">{step.num}</span>
                      <span className="text-[var(--muted)]">{step.tag}</span>
                    </div>
                    <h3
                      className="mt-3 text-xl font-bold text-[var(--ink)]"
                      style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                    >
                      {step.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[var(--muted)]">
                      {step.desc}
                    </p>
                  </div>
                  <div className="mt-6 pt-3 border-t border-[var(--border)] text-xs font-semibold text-[var(--ink)]">
                    Resultado: {step.deliverable}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. QUÉ INCLUYE POR DENTRO (Índice editorial 2 columnas) */}
        <section id="herramientas" className="border-b border-[var(--border)] bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2
                className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                Lo que opera dentro de tu panel cada semana.
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-2 border-t border-[var(--border)]">
              {[
                {
                  area: "Diseño comercial",
                  name: "Afiches con tus fotos reales",
                  detail:
                    "Toma una foto sacada en tu local y conviértela en una gráfica ordenada con tu logo, el precio claro y el llamado a pedir.",
                },
                {
                  area: "Calendario",
                  name: "Programación mensual en una vista",
                  detail:
                    "Alterna promociones, lanzamientos y contenido cercano, y deja la publicación automática lista para todo el mes.",
                },
                {
                  area: "WhatsApp",
                  name: "Publica sin abrir el computador",
                  detail:
                    "¿Salió un plato o producto nuevo hoy? Envía la foto al bot de WhatsApp y aprueba la pieza lista desde el teléfono.",
                },
                {
                  area: "Video corto",
                  name: "Guiones de Reels y Stories",
                  detail:
                    "Nuestros agentes escriben el gancho de los primeros 3 segundos, las tomas sugeridas y el cierre para que grabar sea rápido.",
                },
                {
                  area: "Radar semanal",
                  name: "Temas que busca tu rubro",
                  detail:
                    "Cada semana ves qué está preguntando tu audiencia local para no quedarte sin ideas ni repetir siempre el mismo aviso.",
                },
                {
                  area: "Ecosistema",
                  name: "Catálogo Central compartido",
                  detail:
                    "Si cambias un precio en Carta QR o sumas un premio en Fideliza, Marketing ya conoce ese valor sin volver a escribirlo.",
                },
              ].map((item, idx) => (
                <div
                  key={item.name}
                  className={`py-7 ${
                    idx % 2 === 0 ? "md:pr-8" : "md:pl-8 md:border-l"
                  } border-b border-[var(--border)]`}
                >
                  <div className="text-xs font-bold text-[var(--accent)]">
                    {item.area}
                  </div>
                  <h3 className="mt-1.5 text-lg font-bold text-[var(--ink)]">
                    {item.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. PLANES CLAROS (Sin banda de falsa escasez) */}
        <section id="planes" className="border-b border-[var(--border)] bg-[var(--well)] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2
                className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                Elige tu ritmo mensual con precio de lanzamiento.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[var(--muted)]">
                Una publicación cuenta como una sola pieza aunque salga en varias redes. Sin contratos de permanencia y con -$10.000/mes congelados al activar hoy.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3 items-stretch">
              {/* Esencial */}
              <div className="rounded-2xl border border-[var(--border)] bg-white p-7 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[var(--muted)]">
                    Hasta 2 redes · 12 posteos/mes
                  </span>
                  <h3 className="mt-2 text-2xl font-bold text-[var(--ink)]">Marketing Esencial</h3>
                  <div className="mt-4">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-stone-400 line-through">$59.990</span>
                      <span className="rounded bg-[#1EA866]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#15803D]">
                        -$10.000 lanzamiento
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="font-mono text-4xl font-bold text-[var(--ink)]">$49.990</span>
                      <span className="text-xs text-[var(--muted)]">CLP / mes</span>
                    </div>
                  </div>
                  <p className="mt-3 text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
                    Presencia constante (3 veces por semana) en hasta 2 redes sociales sin contratar otros módulos.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-[var(--ink)]">
                    {[
                      "Hasta 2 redes a elección (IG, FB, TikTok o LinkedIn)",
                      "12 publicaciones mensuales completas",
                      "Hasta 15 diseños comerciales + 4 guiones de Reels",
                      "Catálogo Central y escudo anti-baneos",
                    ].map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <span className="font-mono font-bold text-[var(--accent)] shrink-0">✓</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  href="/registro?module=marketing&plan=esencial"
                  className="mt-8 block w-full rounded-xl bg-[var(--ink)] hover:bg-stone-800 py-3.5 text-center text-xs font-semibold text-white transition-colors"
                >
                  Activar Marketing Esencial
                </Link>
              </div>

              {/* Crecimiento */}
              <div className="rounded-2xl bg-[var(--ink)] text-[var(--paper)] border-2 border-[var(--ink)] p-7 flex flex-col justify-between shadow-lg">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#E59866]">
                      Hasta 4 redes · 30 posteos/mes
                    </span>
                    <span className="rounded bg-[var(--accent)] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                      Más elegido
                    </span>
                  </div>
                  <h3 className="mt-2 text-2xl font-bold text-white">Marketing Crecimiento</h3>
                  <div className="mt-4">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-stone-400 line-through">$99.990</span>
                      <span className="rounded bg-[#1EA866]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                        -$10.000 lanzamiento
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="font-mono text-4xl font-bold text-white">$89.990</span>
                      <span className="text-xs text-stone-400">CLP / mes</span>
                    </div>
                  </div>
                  <p className="mt-3 text-xs sm:text-sm text-stone-300 leading-relaxed">
                    Presencia diaria en 4 redes con Radar de Nicho, Ads y Carta QR + Fideliza incluidos sin costo adicional.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-stone-200 font-medium">
                    {[
                      "Hasta 4 redes conectadas (IG, FB, TikTok, LinkedIn)",
                      "30 publicaciones mensuales (1 diaria todo el mes)",
                      "Hasta 45 diseños comerciales + 15 guiones de Reels",
                      "Radar de Nicho + Meta y Google Ads",
                    ].map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <span className="font-mono font-bold text-[#E59866] shrink-0">✓</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                    <li className="flex items-start gap-2.5">
                      <span className="font-mono font-bold text-[#E59866] shrink-0">✓</span>
                      <strong className="text-[#E59866]">
                        Carta QR ($14.990) + Fideliza ($19.990) incluidos sin costo extra
                      </strong>
                    </li>
                  </ul>
                </div>
                <Link
                  href="/registro?module=marketing&plan=crecimiento"
                  className="mt-8 block w-full rounded-xl bg-[var(--accent)] hover:bg-[#B83616] py-3.5 text-center text-xs font-semibold text-white transition-colors"
                >
                  Activar Marketing Crecimiento
                </Link>
              </div>

              {/* Escala */}
              <div className="rounded-2xl border border-[var(--border)] bg-white p-7 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[var(--muted)]">
                    Hasta 7 canales · 60 posteos/mes
                  </span>
                  <h3 className="mt-2 text-2xl font-bold text-[var(--ink)]">Marketing Escala</h3>
                  <div className="mt-4">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-stone-400 line-through">$159.990</span>
                      <span className="rounded bg-[#1EA866]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#15803D]">
                        -$10.000 lanzamiento
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="font-mono text-4xl font-bold text-[var(--ink)]">$149.990</span>
                      <span className="text-xs text-[var(--muted)]">CLP / mes</span>
                    </div>
                  </div>
                  <p className="mt-3 text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
                    Para negocios con alto volumen diario, 2 marcas o sucursales, Blog SEO y el ecosistema completo.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-[var(--ink)]">
                    {[
                      "Todas las redes disponibles (hasta 7 canales)",
                      "60 publicaciones mensuales + 100 diseños + 30 Reels",
                      "Hasta 2 marcas o sucursales en la misma cuenta",
                      "Blog SEO + Radar de Nicho + Ads + soporte prioritario",
                      "Carta QR y Fideliza incluidos",
                    ].map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <span className="font-mono font-bold text-[var(--accent)] shrink-0">✓</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  href="/registro?module=marketing&plan=escala"
                  className="mt-8 block w-full rounded-xl border border-[var(--ink)] bg-white hover:bg-[var(--ink)] text-[var(--ink)] hover:text-white py-3.5 text-center text-xs font-semibold transition-colors"
                >
                  Elegir Marketing Escala
                </Link>
              </div>
            </div>

            <div className="mt-8 text-xs sm:text-sm text-[var(--muted)]">
              ¿Solo necesitas digitalizar tu local? También puedes contratar aparte{" "}
              <Link href="/menu" className="font-semibold text-[var(--ink)] underline">
                Carta QR ($14.990/mes)
              </Link>{" "}
              o{" "}
              <Link href="/fideliza" className="font-semibold text-[var(--ink)] underline">
                Fideliza ($19.990/mes)
              </Link>
              .
            </div>
          </div>
        </section>

        {/* 7. FAQ + CIERRE DIRECTO EN DOS COLUMNAS */}
        <section id="faq" className="bg-[var(--paper)] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 items-start">
              <div className="lg:col-span-5 space-y-4">
                <h2
                  className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)] leading-tight"
                  style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                >
                  Deja tu semana programada hoy y vuelve a atender tu negocio.
                </h2>
                <p className="text-sm text-[var(--muted)] leading-relaxed">
                  Creas tu cuenta en 2 minutos, subes tus primeros productos y pruebas SocialPilot Marketing gratis por 7 días sin tarjeta.
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Link
                    href="/registro?module=marketing&plan=esencial"
                    className="rounded-xl bg-[var(--accent)] hover:bg-[#B83616] px-5 py-3 text-xs font-semibold text-white transition-colors"
                  >
                    Empezar 7 días gratis
                  </Link>
                  <Link
                    href="/login"
                    className="rounded-xl border border-[var(--border)] bg-white hover:bg-[var(--well)] px-5 py-3 text-xs font-semibold text-[var(--ink)] transition-colors"
                  >
                    Iniciar sesión
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 border-t border-[var(--border)]">
                {FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.q} className="border-b border-[var(--border)]">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="flex w-full items-center justify-between gap-4 py-5 text-left text-sm sm:text-base font-bold text-[var(--ink)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                        aria-expanded={isOpen}
                      >
                        <span>{item.q}</span>
                        <span className="font-mono text-base text-[var(--accent)] shrink-0">
                          {isOpen ? "−" : "+"}
                        </span>
                      </button>
                      {isOpen && (
                        <div className="pb-5 pr-8 text-sm leading-relaxed text-[var(--muted)]">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      <ProductEcosystemFooter
        currentVertical="marketing"
        surface="light"
        tagline="Publica tus productos y promociones toda la semana desde un solo catálogo, sin pasar las noches diseñando."
      />
    </div>
  );
}
