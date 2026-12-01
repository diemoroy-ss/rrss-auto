"use client";

import { useState } from "react";
import Link from "next/link";

interface GuiaRapidaModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface GuideSection {
  id: string;
  tabLabel: string;
  title: string;
  description: string;
  points: { title: string; text: string }[];
  actionLink?: { href: string; label: string };
  tip: string;
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "negocio",
    tabLabel: "Tu negocio",
    title: "Configura tu marca y redes sociales",
    description:
      "Enlaza tus cuentas oficiales y sube tu logotipo para que las publicaciones salgan directo en tus redes con la identidad de tu negocio.",
    points: [
      {
        title: "Conexión de cuentas",
        text: "Vincula tus páginas de Facebook, perfiles de Instagram, LinkedIn o TikTok en pocos clics.",
      },
      {
        title: "Identidad visual y contacto",
        text: "Guarda tu logotipo, WhatsApp, teléfono y dirección para que aparezcan de forma consistente en tus piezas.",
      },
      {
        title: "Acceso directo desde la barra superior",
        text: "Puedes volver a esta configuración cuando quieras usando el botón de ajustes junto a tu Cuenta Activa.",
      },
    ],
    actionLink: {
      href: "/automatizacion-rrss/panel/configuracion",
      label: "Ir a Configuración de Marca",
    },
    tip: "Una vez conectadas tus redes, nuestros agentes publican directamente en los horarios que apruebes.",
  },
  {
    id: "catalogo",
    tabLabel: "Catálogo",
    title: "Carga tu catálogo de productos y servicios",
    description:
      "Registra tus productos estrella o servicios principales para que nuestros agentes los tomen como referencia exacta al preparar cada publicación.",
    points: [
      {
        title: "Fotografías de tus productos",
        text: "Sube fotos de tus platos, artículos o servicios para mantener fidelidad visual en cada diseño.",
      },
      {
        title: "Precios y ofertas definidos",
        text: "Ingresa precios normales y promocionales para que se incluyan en los textos o afiches cuando corresponda.",
      },
      {
        title: "Selección rápida al crear",
        text: "Al generar un post solo eliges el producto de tu lista, sin volver a describir de qué se trata.",
      },
    ],
    actionLink: {
      href: "/automatizacion-rrss/panel/catalogo",
      label: "Abrir Catálogo de Productos",
    },
    tip: "Mantener tu catálogo actualizado reduce a segundos el tiempo necesario para preparar promociones nuevas.",
  },
  {
    id: "creacion",
    tabLabel: "Creación",
    title: "Dos formatos claros para crear contenido",
    description:
      "Separamos la creación en dos formatos concretos para que siempre tengas claro qué tipo de pieza estás preparando:",
    points: [
      {
        title: "Publicación estándar (imagen, carrusel, historia o Reel)",
        text: "Pieza visual limpia o fotográfica sin textos encima de la imagen. El mensaje comercial y los hashtags van en el texto de la publicación.",
      },
      {
        title: "Afiche o diseño con textos (flyer comercial)",
        text: "Cartel promocional donde titulares, precios y llamadas a la acción se integran como capas editables sobre el diseño.",
      },
      {
        title: "Estilos visuales con foto opcional",
        text: "Puedes partir desde una foto de tu producto o dejar que nuestros agentes construyan la composición visual desde cero.",
      },
    ],
    actionLink: {
      href: "/automatizacion-rrss/panel/crear",
      label: "Abrir el Generador de Posts",
    },
    tip: "Para difundir una oferta semanal rápida conviene usar Afiche con textos; para construir presencia de marca funciona mejor Publicación estándar.",
  },
  {
    id: "calendario",
    tabLabel: "Calendario",
    title: "Revisa tu calendario y activa la publicación automática",
    description:
      "Ordena tu semana y deja programadas tus salidas para mantener constancia sin depender del día a día.",
    points: [
      {
        title: "Calendario de próximas publicaciones",
        text: "Consulta en un solo lugar qué día y a qué hora saldrá cada pieza en Facebook, Instagram, TikTok o LinkedIn.",
      },
      {
        title: "Edición libre antes de publicar",
        text: "Puedes ajustar cualquier texto, imagen o fecha agendada en el momento que necesites.",
      },
      {
        title: "Despacho programado",
        text: "Al llegar la hora fijada, nuestros agentes publican el contenido automáticamente sin que tengas que entrar al panel.",
      },
    ],
    actionLink: {
      href: "/automatizacion-rrss/panel",
      label: "Ver Próximos Posts",
    },
    tip: "Con dedicar quince minutos a la semana a revisar o aprobar tus publicaciones mantienes tus redes activas todo el mes.",
  },
];

export default function GuiaRapidaModal({ isOpen, onClose }: GuiaRapidaModalProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  if (!isOpen) return null;

  const currentSection = GUIDE_SECTIONS[currentStepIndex];
  const isFirst = currentStepIndex === 0;
  const isLast = currentStepIndex === GUIDE_SECTIONS.length - 1;

  const handleClose = () => {
    setCurrentStepIndex(0);
    onClose();
  };

  const handleNext = () => {
    if (isLast) {
      handleClose();
    } else {
      setCurrentStepIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (!isFirst) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4 bg-slate-50/70">
          <div>
            <h2 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
              {currentSection.title}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Guía de inicio, sección {currentStepIndex + 1} de {GUIDE_SECTIONS.length}
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center font-semibold text-sm transition-colors shrink-0 cursor-pointer"
            title="Cerrar guía"
            aria-label="Cerrar guía"
          >
            ✕
          </button>
        </div>

        {/* Navegación por secciones */}
        <div className="px-6 pt-3 border-b border-slate-100 flex items-center gap-1 overflow-x-auto">
          {GUIDE_SECTIONS.map((section, idx) => {
            const active = idx === currentStepIndex;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => setCurrentStepIndex(idx)}
                className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? "border-indigo-600 text-indigo-700"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {section.tabLabel}
              </button>
            );
          })}
        </div>

        {/* Contenido scrolleable */}
        <div className="px-6 py-5 space-y-5 overflow-y-auto flex-1">
          <p className="text-sm text-slate-600 leading-relaxed">
            {currentSection.description}
          </p>

          {/* Lista editorial limpia */}
          <div className="divide-y divide-slate-100 border-y border-slate-100">
            {currentSection.points.map((point) => (
              <div key={point.title} className="py-3.5">
                <h4 className="text-sm font-semibold text-slate-900">
                  {point.title}
                </h4>
                <p className="text-xs md:text-sm text-slate-600 leading-relaxed mt-1">
                  {point.text}
                </p>
              </div>
            ))}
          </div>

          {/* Nota de agentes */}
          <div className="px-4 py-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-amber-950 text-xs leading-relaxed">
            <strong className="font-semibold">Recomendación de nuestros agentes:</strong>{" "}
            {currentSection.tip}
          </div>
        </div>

        {/* Barra de acciones */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          {currentSection.actionLink ? (
            <Link
              href={currentSection.actionLink.href}
              onClick={handleClose}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 underline underline-offset-4"
            >
              {currentSection.actionLink.label}
            </Link>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2 ml-auto">
            {!isFirst && (
              <button
                type="button"
                onClick={handlePrev}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
              >
                Anterior
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors cursor-pointer"
            >
              {isLast ? "Empezar a usar" : "Siguiente"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
