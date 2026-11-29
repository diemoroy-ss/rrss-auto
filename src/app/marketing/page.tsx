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
  brandColor: string;
  brandBg: string;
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
    brandColor: "#D64520",
    brandBg: "from-[#21150F] via-[#341E14] to-[#160E0A]",
    catalogTag: "Sincronizado con Carta QR",
    weekPosts: {
      Lun: {
        day: "Lun",
        format: "post",
        shortFormatLabel: "Post",
        itemTitle: "4 Hand Rolls Panko (Pollo, Queso y Palta)",
        itemPrice: "$10.000",
        itemPromo: "Lunes de Promo · 4 Hand Rolls por $10.000",
        headline: "Lunes sin cocinar: 4 Hand Rolls crujientes recién apanados",
        badge: "LUNES DE PROMO",
        caption:
          "Pollo teriyaki, queso crema y palta fresca envueltos en arroz crocante en panko. Hoy lunes te llevas 4 Hand Rolls completos por $10.000 pidiendo directo por WhatsApp o en nuestra Carta QR. ¿Con quién compartes esta promo?",
        scheduleSlot: "Lunes · 18:30 hrs",
        channels: ["Instagram Feed", "Facebook"],
        ctaPreview: "Pedir por WhatsApp →",
        imageSrc: "/demo-mania/d01.png",
      },
      Mar: {
        day: "Mar",
        format: "reel",
        shortFormatLabel: "Reel",
        itemTitle: "Tabla Mar y Tierra (Comen 3)",
        itemPrice: "$15.990",
        itemPromo: "Martes para compartir · Camarones al ajillo + mechada",
        headline: "Guion 25s: Tabla Mar y Tierra saliendo de cocina",
        badge: "GUION REEL 9:16",
        caption:
          "[0-3s Gancho visual]: Plano cercano vertiendo camarones salteados al ajillo sobre carne mechada deshilachada y papas rústicas. [4-18s]: Mostramos las 3 salsas de la casa y lo que rinde para 3 personas. [19-25s Cierre]: 'Hoy martes a $15.990 en Manía Restobar'.",
        scheduleSlot: "Martes · 19:00 hrs",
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
        itemPromo: "Maracuyá, frambuesa o clásico · Hasta las 22:00 hrs",
        headline: "Corte de semana con 2x1 en Mojitos hasta las 22:00",
        badge: "STORY 2x1 MOJITOS",
        caption:
          "Historia interactiva con sticker de votación: '¿Clásico, Maracuyá o Frambuesa hoy a las 19:30?'. Incluye recordatorio de 2x1 hasta las 22:00 hrs y link directo a la carta de coctelería.",
        scheduleSlot: "Miércoles · 18:00 hrs",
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
        itemPromo: "Válido jueves todo el día para retiro o consumo en local",
        headline: "Jueves de trio clásico: 3 Churrascos recién armados a $10.000",
        badge: "JUEVES CHURRASCOS",
        caption:
          "¿Team Italiano, Barros Luco o Chacarero? Este jueves no tienes que elegir uno: llévate los tres por $10.000 en pan amasado tibio para compartir en salón o retirar camino a casa.",
        scheduleSlot: "Jueves · 19:30 hrs",
        channels: ["Instagram Feed", "Facebook"],
        ctaPreview: "Pedir retiro →",
        imageSrc: "/demo-mania/d04.png",
      },
      Vie: {
        day: "Vie",
        format: "story",
        shortFormatLabel: "Story",
        itemTitle: "Chorrillana XXL para Compartir",
        itemPrice: "$16.990",
        itemPromo: "Viernes en mesa · Pican 4 personas + 2 huevos fritos",
        headline: "Viernes de Chorrillana XXL humeante directo a tu mesa",
        badge: "STORY VIERNES 9:16",
        caption:
          "Secuencia lista de viernes tarde: 1) Foto directa de la paila recién salida con carne picada, papas rústicas y 2 huevos fritos, 2) Sticker de encuesta rápida para juntar al grupo, 3) Botón de reserva por mensaje directo.",
        scheduleSlot: "Viernes · 19:15 hrs",
        channels: ["Instagram Stories"],
        ctaPreview: "Reservar al DM",
        imageSrc: "/demo-mania/d05.png",
      },
      Sáb: {
        day: "Sáb",
        format: "reel",
        shortFormatLabel: "Reel",
        itemTitle: "Noche de Coctelería · 2 Cócteles de Autor",
        itemPrice: "$9.990",
        itemPromo: "Sábado música en terraza · Reserva tu mesa",
        headline: "Guion 20s: Barra encendida y 2 cócteles a $9.990",
        badge: "REEL COCTELERÍA",
        caption:
          "[0-3s Gancho]: Hielo cristalino cayendo en copa con humo frío y frutos rojos. [4-14s]: Planos rápidos de barra y terraza llena el sábado pasado. [15-20s Cierre]: '2 cócteles por $9.990 reservando tu mesa al DM'.",
        scheduleSlot: "Sábado · 20:30 hrs",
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
        itemPromo: "Promo Bajón Domingo · Delivery directo por WhatsApp",
        headline: "Domingo sin moverte del sillón: Doble Cheddar + Papas a $6.990",
        badge: "BAJÓN DOMINGO",
        caption:
          "Doble medallón a la plancha, cheddar fundido, cebolla crispy y papas rústicas crujientes por $6.990. Pide directo por nuestro WhatsApp y ahorra las comisiones de aplicaciones.",
        scheduleSlot: "Domingo · 19:00 hrs",
        channels: ["Instagram Feed", "WhatsApp"],
        ctaPreview: "Pedir por WhatsApp →",
        imageSrc: "/demo-mania/d07.png",
      },
    },
  },
  comercio: {
    label: "Tienda y Calzado",
    shortLabel: "Comercio",
    businessName: "Atelier Sur Calzado",
    category: "Comercio y Retail",
    brandColor: "#2347A8",
    brandBg: "from-[#121D36] via-[#1B2D52] to-[#0D1528]",
    catalogTag: "Producto de Catálogo Central",
    weekPosts: {
      Lun: {
        day: "Lun",
        format: "post",
        shortFormatLabel: "Post",
        itemTitle: "Botín Chelsea Cuero Nobuck Impermeable",
        itemPrice: "$54.990",
        itemPromo: "Envío gratis a todo Chile + 3 cuotas sin interés",
        headline: "Cuero chileno impermeable para caminar todo el invierno",
        badge: "ENVÍO GRATIS HOY",
        caption:
          "No necesitas cambiar de botines cada temporada. Nuestro modelo Chelsea en cuero nobuck tiene suela cosida antideslizante y forro térmico suave. Pídelo hoy a $54.990 con envío sin costo a todo Chile.",
        scheduleSlot: "Lunes · 20:00 hrs",
        channels: ["Instagram Feed", "Facebook"],
        ctaPreview: "Reservar mi talla →",
      },
      Mar: {
        day: "Mar",
        format: "story",
        shortFormatLabel: "Story",
        itemTitle: "Reposición Tallas 36 a 44 · Cuero Nobuck",
        itemPrice: "$54.990",
        itemPromo: "Stock recién llegado a tienda · Retiro en 2 horas",
        headline: "Llegaron tallas nuevas: revisa si está la tuya hoy",
        badge: "STOCK REPUESTO",
        caption:
          "Secuencia corta mostrando las cajas recién abiertas del taller, tabla simple de medidas del pie y cajita de pregunta directa para confirmar stock por número.",
        scheduleSlot: "Martes · 12:30 hrs",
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
        headline: "Guion 30s: Prueba real de agua directo sobre cuero nobuck",
        badge: "GUION DEMOSTRACIÓN",
        caption:
          "[0-3s Gancho]: Vaso de agua cayendo sobre el botín y escurriendo sin dejar mancha. [4-20s]: Explicamos el tratamiento hidrófugo y la costura de planta. [21-30s Cierre]: 'Despacho en 24h y primer cambio de talla gratis'.",
        scheduleSlot: "Miércoles · 20:30 hrs",
        channels: ["Instagram Reels", "TikTok"],
        ctaPreview: "Ver modelo en catálogo",
      },
      Jue: {
        day: "Jue",
        format: "post",
        shortFormatLabel: "Post",
        itemTitle: "Kit Cuidado y Limpieza de Cuero + Impermeabilizante",
        itemPrice: "$14.990",
        itemPromo: "Llévalo a $9.990 junto a tus botines de temporada",
        headline: "Haz que tu calzado dure cinco inviernos con 3 minutos al mes",
        badge: "CUIDADO DEL CUERO",
        caption:
          "Cepillo de cerda suave, bálsamo hidratante natural y spray protector sin siliconas. Cuida tus zapatos desde el primer día y mantenlos firmes frente a la lluvia.",
        scheduleSlot: "Jueves · 19:00 hrs",
        channels: ["Instagram Feed", "Facebook"],
        ctaPreview: "Sumar a mi compra",
      },
      Vie: {
        day: "Vie",
        format: "story",
        shortFormatLabel: "Story",
        itemTitle: "Últimos 4 pares Color Tabaco · Edición Taller",
        itemPrice: "$54.990",
        itemPromo: "Despacho viernes tarde antes de las 17:00 hrs",
        headline: "Últimos 4 pares tono Tabaco para entrega mañana",
        badge: "ÚLTIMOS PARES",
        caption:
          "Historia enfocada en urgencia real de stock: foto con luz natural en vitrina, tallas restantes marcadas y botón directo a WhatsApp para cerrar venta antes del cierre de envíos.",
        scheduleSlot: "Viernes · 13:00 hrs",
        channels: ["Instagram Stories"],
        ctaPreview: "Apartar par por WhatsApp",
      },
      Sáb: {
        day: "Sáb",
        format: "reel",
        shortFormatLabel: "Reel",
        itemTitle: "3 Tenidas de Fin de Semana con Botín Chelsea",
        itemPrice: "$54.990",
        itemPromo: "Versatilidad de oficina a salida nocturna",
        headline: "Guion 25s: Un mismo botín para tres panoramas distintos",
        badge: "ESTILO Y USO REAL",
        caption:
          "[0-4s]: Transición rápida con el botín puesto. [5-18s]: Jeans rectos, pantalón de gabardina y abrigo largo. [19-25s Cierre]: 'Abierto hoy sábado hasta las 19:00 hrs en Barrio Italia'.",
        scheduleSlot: "Sábado · 11:30 hrs",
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
        badge: "DESPACHO LUNES AM",
        caption:
          "Si haces tu pedido antes de las 22:00 de hoy, tu paquete sale a primera hora del lunes con número de seguimiento directo a tu WhatsApp y cambio de talla sin costo.",
        scheduleSlot: "Domingo · 19:30 hrs",
        channels: ["Instagram Feed", "Facebook"],
        ctaPreview: "Comprar online →",
      },
    },
  },
  servicios: {
    label: "Clínica y Servicios",
    shortLabel: "Servicios",
    businessName: "Clínica Dental Aurora",
    category: "Salud y Servicios",
    brandColor: "#0F6E66",
    brandBg: "from-[#072B27] via-[#0E4A43] to-[#051F1C]",
    catalogTag: "Servicio de Catálogo Central",
    weekPosts: {
      Lun: {
        day: "Lun",
        format: "post",
        shortFormatLabel: "Post",
        itemTitle: "Limpieza Ultrasónica + Evaluación y Radiografía",
        itemPrice: "$29.990",
        itemPromo: "Pack preventivo con cupos esta semana",
        headline: "Tu limpieza dental completa en 40 minutos y sin molestias",
        badge: "PACK PREVENTIVO $29.990",
        caption:
          "Postergar el control preventivo siempre sale más caro después. Esta semana incluimos evaluación clínica, radiografía bitewing y limpieza ultrasónica por $29.990. Agenda tu hora directo por WhatsApp.",
        scheduleSlot: "Lunes · 19:00 hrs",
        channels: ["Instagram Feed", "LinkedIn"],
        ctaPreview: "Agendar hora →",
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
        scheduleSlot: "Martes · 20:00 hrs",
        channels: ["Instagram Reels", "TikTok"],
        ctaPreview: "Guardar recomendación",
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
        scheduleSlot: "Miércoles · 10:30 hrs",
        channels: ["Instagram Stories"],
        ctaPreview: "Tomar cupo por WhatsApp",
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
        scheduleSlot: "Jueves · 19:00 hrs",
        channels: ["Instagram Feed", "Facebook"],
        ctaPreview: "Pedir evaluación",
      },
      Vie: {
        day: "Vie",
        format: "story",
        shortFormatLabel: "Story",
        itemTitle: "¿Miedo al dentista? Atención sin apuro",
        itemPrice: "Atención Sábados",
        itemPromo: "Box silencioso + anestesia tópica previa",
        headline: "Si evitas el dentista por nervios, lee cómo trabajamos aquí",
        badge: "ATENCIÓN CERCANA",
        caption:
          "Secuencia humana mostrando la recepción tranquila, música ambiente y explicación paso a paso antes de tocar un diente. Encuesta rápida para agendar el sábado.",
        scheduleSlot: "Viernes · 13:30 hrs",
        channels: ["Instagram Stories"],
        ctaPreview: "Escribir al equipo",
      },
      Sáb: {
        day: "Sáb",
        format: "reel",
        shortFormatLabel: "Reel",
        itemTitle: "Mito vs Realidad sobre el Hilo Dental",
        itemPrice: "Consejo Semanal",
        itemPromo: "Prevención práctica en 20 segundos",
        headline: "Guion 20s: Por qué el cepillo solo llega al 60% del diente",
        badge: "REEL PREVENTIVO",
        caption:
          "[0-3s]: Demostración visual con maqueta limpia. [4-15s]: Cómo pasar el hilo sin lastimar la encía en 30 segundos diarios. [16-20s]: 'Guárdalo para tu rutina de noche'.",
        scheduleSlot: "Sábado · 11:30 hrs",
        channels: ["Instagram Reels", "TikTok"],
        ctaPreview: "Compartir consejo",
      },
      Dom: {
        day: "Dom",
        format: "post",
        shortFormatLabel: "Post",
        itemTitle: "Reserva en Línea Horarios Lunes a Sábado",
        itemPrice: "$29.990",
        itemPromo: "A 2 cuadras del Metro Pedro de Valdivia",
        headline: "Deja tu control anual agendado en 1 minuto para esta semana",
        badge: "AGENDA SEMANA",
        caption:
          "Atendemos desde las 08:30 hasta las 20:00 hrs para que no tengas que pedir permiso en el trabajo. Escríbenos directo y elige el horario que más te acomode.",
        scheduleSlot: "Domingo · 20:00 hrs",
        channels: ["Instagram Feed", "LinkedIn"],
        ctaPreview: "Elegir horario →",
      },
    },
  },
};

const FAQS = [
  {
    q: "¿Necesito contratar Carta QR o Fideliza para usar SocialPilot Marketing?",
    a: "No. SocialPilot Marketing funciona de forma 100% independiente. Puedes contratar solo este módulo, cargar tus productos en tu catálogo y publicar en tus redes. Si más adelante decides sumar Carta QR o Fideliza, compartirán los mismos productos sin que tengas que volver a escribirlos.",
  },
  {
    q: "¿Las publicaciones parecen plantillas repetidas o hechas en serie?",
    a: "Para nada. Desde el inicio defines la identidad de tu marca: tu logo, colores, estilo visual y tono de conversación. Nuestros agentes arman cada pieza respetando esa identidad y redactan textos comerciales directos, sin frases rebuscadas.",
  },
  {
    q: "¿Cuánto tiempo me toma dejar la semana lista?",
    a: "La mayoría de nuestros clientes dedica unos 15 minutos los lunes. Eliges qué productos o promociones quieres mover, revisas las propuestas preparadas por nuestros agentes, ajustas cualquier detalle si quieres y dejas todo programado en el calendario.",
  },
  {
    q: "¿Puedo publicar rápido desde el celular si saco una foto en el local?",
    a: "Sí. Puedes enviar una foto o instrucción al bot de WhatsApp de tu cuenta indicando la promoción que tienes pensada. Nuestros agentes adaptan la imagen a tu línea visual y te devuelven el texto comercial para aprobar desde tu mismo teléfono.",
  },
  {
    q: "¿Hay contratos de permanencia o cobros sorpresa?",
    a: "Ninguno. Empiezas con 7 días de prueba gratis con 5 publicaciones de cortesía sin ingresar tarjeta. Luego eliges el plan mensual que calce con tu ritmo y puedes cambiar o cancelar en cualquier momento desde tu panel.",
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
      className="theme-bloom min-h-screen bg-[#FAF7F2] text-[#1E1714] selection:bg-[#D64520]/15 selection:text-[#D64520] overflow-x-clip"
      style={{ fontFamily: "var(--font-instrument-sans), sans-serif" }}
    >
      {/* 1. Unified Barra Switcher */}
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
          { label: "Mesa de Estudio", href: "#estudio" },
          { label: "Comparativa", href: "#problema" },
          { label: "Cómo Funciona", href: "#como-funciona" },
          { label: "Planes", href: "#planes" },
          { label: "Preguntas", href: "#faq" },
        ]}
      />

      <main>
        {/* 2. HERO: Atmospheric Bloom Studio + Live Production Desk */}
        <section
          id="estudio"
          className="relative border-b border-[#E5DDD2] pt-12 pb-20 lg:pt-16 lg:pb-24 overflow-hidden"
        >
          {/* Ambient Terracotta Radial Glows + Faint Schedule Grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-36 left-1/4 h-[420px] w-[420px] rounded-full bg-[#D64520]/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/3 -right-24 h-80 w-80 rounded-full bg-[#E59866]/12 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#1E171408_1px,transparent_1px),linear-gradient(to_bottom,#1E171408_1px,transparent_1px)] bg-[size:3.5rem_3.5rem]"
          />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-10">
              {/* Left Column (5 cols): Editorial Proposition */}
              <div className="lg:col-span-5 space-y-6 lg:pt-3">
                <div className="flex items-center gap-3">
                  <span className="h-px w-7 bg-[#D64520]" aria-hidden="true" />
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#665B53]">
                    SocialPilot Marketing · Estudio autónomo
                  </span>
                </div>

                <h1
                  className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#1E1714] leading-[1.04]"
                  style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                >
                  Tus productos merecen{" "}
                  <span className="underline decoration-[#D64520] decoration-4 underline-offset-4">
                    verse profesionales
                  </span>{" "}
                  en redes todos los días.
                </h1>

                <p className="text-base leading-relaxed text-[#665B53]">
                  Conecta tu catálogo a nuestro equipo de agentes especializados. Generamos tus afiches comerciales, redactamos textos cercanos para vender y programamos todo tu calendario mensual en minutos.
                </p>

                {/* Primary Actions */}
                <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center lg:items-stretch xl:items-center gap-3 pt-1">
                  <Link
                    href="/registro?module=marketing&plan=esencial"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D64520] hover:bg-[#B83616] px-6 py-3.5 text-sm font-semibold text-white shadow-xs transition-colors"
                  >
                    <span>Crear 5 publicaciones gratis →</span>
                  </Link>
                  <Link
                    href="/demo-plan-mania"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E5DDD2] bg-white hover:bg-[#F1ECE3] px-5 py-3.5 text-sm font-semibold text-[#1E1714] transition-colors"
                  >
                    <span>Probar generador en vivo</span>
                  </Link>
                </div>
                <p className="text-xs font-medium text-[#665B53]">
                  Sin tarjeta · Pruebas con tu negocio real en 5 minutos · Cancelas cuando quieras
                </p>

                {/* Crisp Typographic Proof Line */}
                <div className="border-t border-[#E5DDD2] pt-5 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-xs text-[#665B53]">
                  <span>
                    <strong className="text-[#1E1714]">15 min</strong> cada lunes
                  </span>
                  <span aria-hidden="true" className="text-[#D64520]">/</span>
                  <span>
                    Hasta <strong className="text-[#1E1714]">7 redes</strong>
                  </span>
                  <span aria-hidden="true" className="text-[#D64520]">/</span>
                  <span>
                    Lanzamiento <strong className="text-[#D64520]">$49.990/mes</strong>
                  </span>
                </div>
              </div>

              {/* Right Column (7 cols): Atmospheric Workbench Tray + Proof Sheet */}
              <div className="lg:col-span-7">
                <div className="rounded-2xl border border-[#E5DDD2] bg-[#F1ECE3] p-3 sm:p-4">
                  <div className="rounded-xl bg-white border border-[#E5DDD2] p-4 sm:p-6 shadow-xs">
                    {/* Header Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DDD2] pb-4">
                      <div>
                        <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1E1714]">
                          Mesa de producción en vivo
                        </div>
                        <div className="text-xs text-[#665B53]">
                          {selectedBiz === "gastronomia"
                            ? "Caso activo real: Manía Restobar · Haz clic en cada día o rubro"
                            : "Cambia de rubro, formato o día para ver piezas listas"}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 rounded-lg bg-[#FAF7F2] border border-[#E5DDD2] p-1">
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
                                  ? "bg-[#1E1714] text-white"
                                  : "text-[#665B53] hover:text-[#1E1714]"
                              }`}
                            >
                              {item.shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Source Catalog Bar */}
                    <div className="mt-4 rounded-xl bg-[#FAF7F2] border border-[#E5DDD2] p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="font-mono font-semibold text-[#665B53]">
                            ORIGEN: CATÁLOGO CENTRAL
                          </span>
                          <span className="rounded bg-[#1EA866]/12 px-2 py-0.5 font-mono text-[10px] font-bold text-[#15803D]">
                            {activePreset.catalogTag}
                          </span>
                        </div>
                        <div className="mt-1 text-sm font-bold text-[#1E1714] truncate">
                          {activePost.itemTitle}
                        </div>
                        <div className="text-xs text-[#665B53] truncate">
                          {activePost.itemPromo}
                        </div>
                      </div>
                      <div className="shrink-0 rounded-lg border border-[#E5DDD2] bg-white px-3 py-1.5 font-mono text-sm font-bold text-[#1E1714]">
                        {activePost.itemPrice}
                      </div>
                    </div>

                    {/* Format Selector Tabs */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#665B53]">
                        Pieza generada por nuestros agentes
                      </span>
                      <div className="inline-flex rounded-lg border border-[#E5DDD2] bg-[#FAF7F2] p-1">
                        {(
                          [
                            { id: "post", label: "Post Feed" },
                            { id: "story", label: "Stories 9:16" },
                            { id: "reel", label: "Guion Reel" },
                          ] as Array<{ id: FormatPresetKey; label: string }>
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => handleSelectFormatTab(tab.id)}
                            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                              selectedFormat === tab.id
                                ? "bg-[#D64520] text-white"
                                : "text-[#665B53] hover:text-[#1E1714]"
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Output Spread: Real Creative Image OR Art-Directed Poster + Editorial Copy */}
                    <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-12">
                      {/* Visual Output */}
                      <div className="sm:col-span-5">
                        {activePost.imageSrc ? (
                          <div className="relative overflow-hidden rounded-xl border border-[#E5DDD2] bg-[#1E1714] aspect-square">
                            <img
                              src={activePost.imageSrc}
                              alt={activePost.itemTitle}
                              className="h-full w-full object-cover"
                            />
                            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between rounded-lg bg-[#1E1714]/85 px-2.5 py-1 text-[10px] font-mono text-white backdrop-blur-xs">
                              <span>{activePreset.businessName}</span>
                              <span className="text-[#E59866] font-bold">{activePost.badge}</span>
                            </div>
                          </div>
                        ) : (
                          <div
                            className={`rounded-xl bg-gradient-to-br ${activePreset.brandBg} p-4 text-white flex flex-col justify-between aspect-square border border-[#1E1714]/15`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] uppercase tracking-wider text-white/75 truncate">
                                {activePreset.businessName}
                              </span>
                              <span className="rounded bg-white/15 px-2 py-0.5 font-mono text-[9px] font-bold uppercase shrink-0">
                                {activePost.badge}
                              </span>
                            </div>

                            <div className="my-2 space-y-2">
                              <p
                                className="text-base font-bold leading-snug text-white"
                                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                              >
                                {activePost.headline}
                              </p>
                              <div className="inline-block rounded-md bg-white px-2.5 py-1 font-mono text-xs font-bold text-[#1E1714]">
                                {activePost.itemPrice}
                              </div>
                            </div>

                            <div className="flex items-center justify-between border-t border-white/15 pt-2 text-[10px] text-white/80">
                              <span>Marca aplicada</span>
                              <span className="font-semibold text-white">{activePost.ctaPreview}</span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Editorial Copy Panel */}
                      <div className="sm:col-span-7 flex flex-col justify-between rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2347A8]">
                              Texto comercial listo para publicar
                            </span>
                            <span className="font-mono text-[10px] text-[#665B53]">
                              Sin relleno
                            </span>
                          </div>
                          <p className="text-xs sm:text-[13px] leading-relaxed text-[#1E1714]">
                            “{activePost.caption}”
                          </p>
                        </div>

                        <div className="mt-4 border-t border-[#E5DDD2] pt-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-mono text-[10px] uppercase text-[#665B53]">
                              Horario sugerido
                            </div>
                            <div className="font-mono text-xs font-bold text-[#1E1714]">
                              {activePost.scheduleSlot}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {activePost.channels.map((ch) => (
                              <span
                                key={ch}
                                className="rounded bg-[#2347A8]/10 border border-[#2347A8]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2347A8]"
                              >
                                {ch}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Interactive Weekly Cadence Strip (Lun - Dom) */}
                    <div className="mt-4 border-t border-[#E5DDD2] pt-3.5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#665B53]">
                          Parrilla semanal · Haz clic en cada día
                        </span>
                        <span className="font-mono text-[10px] text-[#2347A8] font-semibold">
                          Slot asignado: {selectedDay} ({activePost.scheduleSlot.split("·")[1]?.trim()})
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
                                  ? "border-[#2347A8] bg-[#2347A8] text-white"
                                  : "border-[#E5DDD2] bg-[#FAF7F2] text-[#665B53] hover:border-[#2347A8]/60 hover:bg-white hover:text-[#1E1714]"
                              }`}
                            >
                              <div className="font-mono text-[10px] font-bold">{day}</div>
                              <div className="mt-0.5 text-[9px] opacity-85 truncate">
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
          </div>
        </section>

        {/* 3. EDITORIAL LEDGER: Manual / Agency vs SocialPilot Marketing */}
        <section id="problema" className="border-b border-[#E5DDD2] bg-[#F1ECE3] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#D64520]">
                El cuello de botella real
              </div>
              <h2
                className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1E1714]"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                Si no publicas, tu negocio pierde alcance. Hacerlo a mano te quita las tardes.
              </h2>
              <p className="mt-3 text-base text-[#665B53] leading-relaxed">
                Sentarte a las 9 de la noche a pensar qué subir después de cerrar caja es agotador. Y pagarle $450.000 al mes a una agencia tradicional para que te pida las ideas a ti tampoco resuelve el día a día.
              </p>
            </div>

            {/* Clean Ruled Editorial Ledger */}
            <div className="mt-10 rounded-2xl border border-[#E5DDD2] bg-white overflow-hidden">
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-[#E5DDD2] bg-[#FAF7F2] font-mono text-[11px] font-bold uppercase tracking-wider">
                <div className="md:col-span-3 px-6 py-3.5 text-[#665B53]">Criterio</div>
                <div className="md:col-span-4 px-6 py-3.5 text-rose-800 border-t md:border-t-0 md:border-l border-[#E5DDD2]">
                  A mano o agencia tradicional
                </div>
                <div className="md:col-span-5 px-6 py-3.5 text-[#D64520] border-t md:border-t-0 md:border-l border-[#E5DDD2]">
                  Con SocialPilot Marketing
                </div>
              </div>

              {[
                {
                  metric: "Tiempo semanal",
                  before: "6 a 8 horas perdidas improvisando textos y buscando fotos.",
                  after: "15 minutos los lunes revisando y aprobando tu parrilla mensual.",
                },
                {
                  metric: "Carga de precios y promos",
                  before: "Digitas todo de nuevo aunque ya exista en tu carta o planilla.",
                  after: "Conectado a tu Catálogo Central: un producto genera posts al instante.",
                },
                {
                  metric: "Coherencia de marca",
                  before: "Plantillas sueltas donde cada semana tu negocio luce distinto.",
                  after: "Logo, colores y tono real de tu negocio firmes en cada pieza.",
                },
                {
                  metric: "Costo y velocidad",
                  before: "$300.000 a $450.000/mes con demoras de días para cambiar un precio.",
                  after: "Desde $49.990 CLP/mes en lanzamiento y cambias ofertas en 10 segundos.",
                },
              ].map((row, idx) => (
                <div
                  key={row.metric}
                  className={`grid grid-cols-1 md:grid-cols-12 text-sm ${
                    idx > 0 ? "border-t border-[#E5DDD2]" : ""
                  }`}
                >
                  <div className="md:col-span-3 px-6 py-5 font-bold text-[#1E1714]">
                    {row.metric}
                  </div>
                  <div className="md:col-span-4 px-6 py-5 text-[#665B53] border-t md:border-t-0 md:border-l border-[#E5DDD2] flex items-start gap-2.5">
                    <span className="text-rose-600 font-bold shrink-0">✕</span>
                    <span>{row.before}</span>
                  </div>
                  <div className="md:col-span-5 px-6 py-5 text-[#1E1714] bg-[#FAF7F2]/60 border-t md:border-t-0 md:border-l border-[#E5DDD2] flex items-start gap-2.5 font-medium">
                    <span className="text-[#1EA866] font-bold shrink-0">✓</span>
                    <span>{row.after}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. 3-STEP STUDIO PIPELINE */}
        <section id="como-funciona" className="border-b border-[#E5DDD2] bg-[#FAF7F2] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2347A8]">
                  Flujo de producción en 3 etapas
                </div>
                <h2
                  className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1E1714]"
                  style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                >
                  De tu catálogo al calendario de redes sin pasos enredados.
                </h2>
              </div>
              <Link
                href="/registro?module=marketing&plan=esencial"
                className="font-mono text-xs font-bold uppercase tracking-wider text-[#D64520] hover:underline shrink-0"
              >
                Configurar mi cuenta ahora →
              </Link>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-3">
              {[
                {
                  num: "01",
                  tag: "Una sola vez",
                  title: "Defines tu identidad y tu catálogo comercial",
                  desc: "Subes tu logo, paleta y registras tus productos, precios y promociones. Si ya usas Carta QR o Fideliza, tus productos ya están cargados.",
                  deliverable: "Logo + Paleta + Catálogo central",
                },
                {
                  num: "02",
                  tag: "Segundos por pieza",
                  title: "Nuestros agentes diseñan y redactan por ti",
                  desc: "Con un clic o enviando una foto al bot de WhatsApp, nuestros agentes generan la gráfica comercial, el texto persuasivo y los guiones de Reels.",
                  deliverable: "Afiches comerciales + Copys humanos",
                },
                {
                  num: "03",
                  tag: "Piloto automático",
                  title: "Apruebas en el calendario y se publica a tiempo",
                  desc: "Visualizas tu semana o mes completo en una pantalla ordenada y SocialPilot publica automáticamente en tus horarios clave.",
                  deliverable: "Publicación directa en Meta y redes",
                },
              ].map((step) => (
                <div key={step.num} className="relative flex flex-col justify-between pt-5 border-t-2 border-[#1E1714]">
                  <div>
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="font-bold text-[#D64520]">ETAPA {step.num}</span>
                      <span className="text-[#665B53]">{step.tag}</span>
                    </div>
                    <h3
                      className="mt-3 text-xl font-bold text-[#1E1714]"
                      style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                    >
                      {step.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#665B53]">
                      {step.desc}
                    </p>
                  </div>
                  <div className="mt-6 pt-3 border-t border-[#E5DDD2] font-mono text-xs font-semibold text-[#1E1714]">
                    Entregable: {step.deliverable}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. 2-COLUMN EDITORIAL SPECIFICATION INDEX (Zero floating emoji cards) */}
        <section id="herramientas" className="border-b border-[#E5DDD2] bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#665B53]">
                Índice técnico de capacidades
              </div>
              <h2
                className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1E1714]"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                Todo lo que opera dentro de SocialPilot Marketing.
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-2 border-t border-[#E5DDD2]">
              {[
                {
                  code: "SPEC 01",
                  name: "Estudio gráfico comercial",
                  detail:
                    "Toma una fotografía simple de tu plato o producto y transfórmala en un afiche publicitario limpio con tu logo, precio y llamado a la acción.",
                },
                {
                  code: "SPEC 02",
                  name: "Calendario mensual visual",
                  detail:
                    "Organiza qué sale cada día alternando ofertas, lanzamientos y educación, y deja programada la publicación automática en cada red.",
                },
                {
                  code: "SPEC 03",
                  name: "Publicación desde WhatsApp",
                  detail:
                    "¿Salió un producto nuevo hoy? Envía la foto al bot de WhatsApp de tu cuenta y recibe la propuesta lista para aprobar en segundos.",
                },
                {
                  code: "SPEC 04",
                  name: "Guiones de Reels y Stories",
                  detail:
                    "Nuestros agentes estructuran guiones segundo a segundo con gancho en los primeros 3 segundos, desarrollo ágil y cierre comercial.",
                },
                {
                  code: "SPEC 05",
                  name: "Radar de Nicho semanal",
                  detail:
                    "Detecta qué buscan y preguntan los clientes de tu sector cada semana para posicionar tu negocio como referente local.",
                },
                {
                  code: "SPEC 06",
                  name: "Catálogo Central compartido",
                  detail:
                    "Cero duplicación con Carta QR y Fideliza: cambias un valor una sola vez y tus futuras piezas toman el precio actualizado al instante.",
                },
              ].map((item, idx) => (
                <div
                  key={item.code}
                  className={`py-7 ${
                    idx % 2 === 0 ? "md:pr-8" : "md:pl-8 md:border-l"
                  } border-b border-[#E5DDD2]`}
                >
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#D64520]">
                    {item.code}
                  </div>
                  <h3 className="mt-1.5 text-lg font-bold text-[#1E1714]">
                    {item.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#665B53]">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. CLEAR RATE CARD (3 Launch Tiers) */}
        <section id="planes" className="border-b border-[#E5DDD2] bg-[#F1ECE3] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#D64520]">
                Inversión clara y sin ataduras
              </div>
              <h2
                className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1E1714]"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                Elige tu frecuencia de publicación con precio de lanzamiento.
              </h2>
              <p className="mt-2 text-sm text-[#665B53]">
                1 publicación = 1 pieza (no descontamos doble por publicarla en tus redes). Sin contratos de permanencia.
              </p>
            </div>

            {/* Cost of Inaction + Price-Lock Strip */}
            <div className="mt-8 rounded-2xl border border-[#E5DDD2] bg-white p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
              <div className="space-y-1.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#665B53]">
                  Si lo dejas para el próximo mes
                </span>
                <p className="text-sm font-bold text-[#1E1714]">
                  Otra semana con tus redes quietas mientras otros locales se quedan con los pedidos del barrio.
                </p>
                <p className="text-xs text-[#665B53] leading-relaxed">
                  Cada día que no apareces con tus promociones antes del almuerzo o la cena, tus clientes eligen al negocio que sí estuvo en su pantalla.
                </p>
              </div>
              <div className="rounded-xl border border-[#D64520]/25 bg-[#FAF7F2] p-4 space-y-1.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D64520]">
                  Tarifa de lanzamiento congelada
                </span>
                <p className="text-xs text-[#1E1714] leading-relaxed">
                  Activando hoy mantienes <strong>-$10.000/mes congelados</strong> mientras sigas activo, más carga asistida de tus primeros productos en 48 hrs (10 cupos/semana). En <strong>Crecimiento</strong> sumas Carta QR + Fideliza gratis ($34.980/mes incluidos).
                </p>
              </div>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3 items-stretch">
              {/* Esencial */}
              <div className="rounded-2xl border border-[#E5DDD2] bg-white p-7 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#665B53]">
                    Hasta 2 redes · 12 posteos / mes
                  </span>
                  <h3 className="mt-2 text-2xl font-bold text-[#1E1714]">Marketing Esencial</h3>
                  <div className="mt-4">
                    <span className="font-mono text-xs text-stone-400 line-through">$59.990 / mes</span>
                    <span className="ml-2 rounded bg-[#1EA866]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#15803D]">
                      Lanzamiento -$10.000
                    </span>
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="font-mono text-4xl font-bold text-[#1E1714]">$49.990</span>
                      <span className="text-xs text-[#665B53]">CLP / mes</span>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-[#665B53] leading-relaxed">
                    Presencia constante (3 veces por semana) en hasta 2 redes sociales a elección sin contratar otros módulos.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs text-[#1E1714]">
                    <li>✓ <strong>Hasta 2 redes a elección</strong> (IG, FB, TikTok o LinkedIn)</li>
                    <li>✓ <strong>12 publicaciones mensuales completas</strong> (1 pieza = 1 posteo)</li>
                    <li>✓ Hasta 15 diseños comerciales + 4 guiones de Reels</li>
                    <li>✓ Catálogo Central + Escudo Policía Anti-Baneos</li>
                  </ul>
                </div>
                <Link
                  href="/registro?module=marketing&plan=esencial"
                  className="mt-8 block w-full rounded-xl bg-[#1E1714] hover:bg-stone-800 py-3.5 text-center text-xs font-semibold text-white transition-colors"
                >
                  Activar Marketing Esencial →
                </Link>
              </div>

              {/* Crecimiento */}
              <div className="relative rounded-2xl bg-[#1E1714] text-[#FAF7F2] border-2 border-[#1E1714] p-7 flex flex-col justify-between shadow-lg overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-1 bg-[#D64520]" aria-hidden="true" />
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#E59866]">
                      Hasta 4 redes · 30 posteos / mes
                    </span>
                    <span className="rounded bg-[#D64520] px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-white">
                      Más elegido
                    </span>
                  </div>
                  <h3 className="mt-2 text-2xl font-bold text-white">Marketing Crecimiento</h3>
                  <div className="mt-4">
                    <span className="font-mono text-xs text-stone-400 line-through">$99.990 / mes</span>
                    <span className="ml-2 rounded bg-[#1EA866]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-300">
                      Lanzamiento -$10.000
                    </span>
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="font-mono text-4xl font-bold text-white">$89.990</span>
                      <span className="text-xs text-stone-400">CLP / mes</span>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-stone-300 leading-relaxed">
                    Presencia diaria en Instagram, Facebook, TikTok y LinkedIn con Radar de Nicho, Ads y el ecosistema local incluido.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs text-stone-200 font-medium">
                    <li>✓ <strong>Hasta 4 redes conectadas</strong> (IG, FB, TikTok, LinkedIn)</li>
                    <li>✓ <strong>30 publicaciones mensuales</strong> (1 diaria todo el mes)</li>
                    <li>✓ Hasta 45 diseños comerciales + 15 Reels / videos cortos</li>
                    <li>✓ Radar de Nicho + Meta y Google Ads</li>
                    <li>✓ <strong className="text-[#E59866]">Carta QR ($14.990) + Fideliza ($19.990) incluidos sin costo extra ($44.980/mes de ahorro total)</strong></li>
                  </ul>
                </div>
                <Link
                  href="/registro?module=marketing&plan=crecimiento"
                  className="mt-8 block w-full rounded-xl bg-[#D64520] hover:bg-[#B83616] py-3.5 text-center text-xs font-semibold text-white transition-colors"
                >
                  Activar Marketing Crecimiento →
                </Link>
              </div>

              {/* Escala */}
              <div className="rounded-2xl border border-[#E5DDD2] bg-white p-7 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2347A8]">
                    Todas las redes · 60 posteos / mes
                  </span>
                  <h3 className="mt-2 text-2xl font-bold text-[#1E1714]">Marketing Escala</h3>
                  <div className="mt-4">
                    <span className="font-mono text-xs text-stone-400 line-through">$159.990 / mes</span>
                    <span className="ml-2 rounded bg-[#1EA866]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#15803D]">
                      Lanzamiento -$10.000
                    </span>
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="font-mono text-4xl font-bold text-[#1E1714]">$149.990</span>
                      <span className="text-xs text-[#665B53]">CLP / mes</span>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-[#665B53] leading-relaxed">
                    Alto volumen multicanal (hasta 2 posteos diarios), 2 marcas o sucursales, Blog SEO y Carta QR + Fideliza completos.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs text-[#1E1714]">
                    <li>✓ <strong>Todas las redes disponibles</strong> (hasta 7 canales)</li>
                    <li>✓ <strong>60 publicaciones mensuales</strong> + 100 diseños + 30 Reels</li>
                    <li>✓ <strong>Hasta 2 marcas o sucursales</strong> en la misma cuenta</li>
                    <li>✓ Blog SEO + Radar de Nicho + Ads + Soporte VIP</li>
                    <li>✓ <strong>Carta QR + Fideliza incluidos</strong></li>
                  </ul>
                </div>
                <Link
                  href="/registro?module=marketing&plan=escala"
                  className="mt-8 block w-full rounded-xl border border-[#1E1714] bg-white hover:bg-[#1E1714] text-[#1E1714] hover:text-white py-3.5 text-center text-xs font-semibold transition-colors"
                >
                  Elegir Marketing Escala →
                </Link>
              </div>
            </div>

            <div className="mt-8 text-center text-xs text-[#665B53]">
              ¿Solo necesitas digitalizar tu local? Contrata por separado{" "}
              <Link href="/menu" className="font-semibold text-[#1E1714] underline">
                Carta QR ($14.990/mes)
              </Link>{" "}
              o{" "}
              <Link href="/fideliza" className="font-semibold text-[#1E1714] underline">
                Fideliza ($19.990/mes)
              </Link>.
            </div>
          </div>
        </section>

        {/* 7. FAQS + CLOSING BAND */}
        <section id="faq" className="bg-[#FAF7F2] py-20 lg:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="text-center">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#665B53]">
                Preguntas frecuentes
              </div>
              <h2
                className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1E1714]"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                Todo claro antes de empezar tu prueba gratis
              </h2>
            </div>

            <div className="mt-10 border-t border-[#E5DDD2]">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="border-b border-[#E5DDD2]">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-bold text-[#1E1714] hover:text-[#D64520] transition-colors cursor-pointer"
                      aria-expanded={isOpen}
                    >
                      <span>{item.q}</span>
                      <span className="font-mono text-base text-[#D64520] shrink-0">
                        {isOpen ? "−" : "+"}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="pb-5 pr-8 text-xs sm:text-sm leading-relaxed text-[#665B53]">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Closing CTA Band */}
            <div className="mt-14 rounded-2xl bg-[#1E1714] p-7 sm:p-10 text-center text-[#FAF7F2]">
              <h3
                className="text-xl sm:text-3xl font-bold text-white"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                Dedícate a tu negocio. Deja que tus redes vendan todas las semanas.
              </h3>
              <p className="mx-auto mt-2.5 max-w-lg text-xs sm:text-sm text-stone-300">
                Crea tu cuenta en 2 minutos, carga tus primeros productos y prueba SocialPilot Marketing gratis por 7 días.
              </p>
              <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  href="/registro?module=marketing&plan=esencial"
                  className="w-full sm:w-auto rounded-xl bg-[#D64520] hover:bg-[#B83616] px-6 py-3 text-xs font-semibold text-white transition-colors"
                >
                  Empezar 7 días gratis →
                </Link>
                <Link
                  href="/login"
                  className="w-full sm:w-auto rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 px-6 py-3 text-xs font-semibold text-white transition-colors"
                >
                  Ya tengo cuenta · Iniciar sesión
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <ProductEcosystemFooter
        currentVertical="marketing"
        surface="light"
        tagline="SocialPilot Marketing te devuelve el control de tus redes sociales: creas piezas desde tu catálogo y dejas el mes programado en minutos."
      />
    </div>
  );
}
