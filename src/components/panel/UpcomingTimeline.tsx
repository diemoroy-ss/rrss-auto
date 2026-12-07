"use client";

import { useMemo, useRef, useEffect } from "react";
import { format, isSameDay, addDays, subDays } from "date-fns";
import { es } from "date-fns/locale";
import { SocialPost } from "../../types/dashboard";
import {
  PostStatusFilter,
  PostStatusCounts,
  countPostsForDay,
} from "../../lib/dashboard-posts";
import {
  CalendarDays,
  AlertTriangle,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import Link from "next/link";
import NetworkIcon from "./NetworkIcon";

interface UpcomingTimelineProps {
  /** Posts ya filtrados por estado activo y red social (sin filtro de fecha), para conteos consistentes */
  statusAndNetworkPosts: SocialPost[];
  statusFilter: PostStatusFilter;
  onSelectStatusFilter: (status: PostStatusFilter) => void;
  statusCounts: PostStatusCounts;
  networkFilter: string;
  onSelectNetworkFilter: (net: string) => void;
  selectedDateFilter: Date | null;
  onSelectDateFilter: (d: Date | null) => void;
  isCalendarOpen: boolean;
  setIsCalendarOpen: (open: boolean) => void;
  currentMonth: Date;
  nextMonth: () => void;
  prevMonth: () => void;
  daysInMonth: Date[];
  startDayIndex: number;
  getDotsForDate: (date: Date) => { color: string; title: string }[];
}

const NETWORK_OPTIONS = [
  "all",
  "instagram",
  "facebook",
  "linkedin",
  "tiktok",
  "youtube",
  "x",
  "googleBusiness",
  "blog",
] as const;

export default function UpcomingTimeline({
  statusAndNetworkPosts,
  statusFilter,
  onSelectStatusFilter,
  statusCounts,
  networkFilter,
  onSelectNetworkFilter,
  selectedDateFilter,
  onSelectDateFilter,
  isCalendarOpen,
  setIsCalendarOpen,
  currentMonth,
  nextMonth,
  prevMonth,
  daysInMonth,
  startDayIndex,
  getDotsForDate,
}: UpcomingTimelineProps) {
  const calendarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isCalendarOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (calendarRef.current && !calendarRef.current.contains(event.target as Node)) {
        setIsCalendarOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isCalendarOpen, setIsCalendarOpen]);

  // Tira de 7 días adaptada al estado activo:
  // - En Publicados: últimos 7 días terminando hoy
  // - En Cola / Borradores / Con error: hoy + próximos 6 días
  const dayStrip = useMemo(() => {
    const today = new Date();
    if (statusFilter === "published") {
      return Array.from({ length: 7 }, (_, i) => subDays(today, 6 - i));
    }
    return Array.from({ length: 7 }, (_, i) => addDays(today, i));
  }, [statusFilter]);

  const hasEmptyUpcomingDays = useMemo(() => {
    if (statusFilter !== "scheduled") return false;
    return dayStrip.some((day) => countPostsForDay(statusAndNetworkPosts, day) === 0);
  }, [dayStrip, statusAndNetworkPosts, statusFilter]);

  const handleDayClick = (date: Date) => {
    if (selectedDateFilter && isSameDay(selectedDateFilter, date)) {
      onSelectDateFilter(null);
    } else {
      onSelectDateFilter(date);
    }
  };

  const statusTabs: Array<{
    id: PostStatusFilter;
    label: string;
    count: number;
    tone: "default" | "danger" | "success";
  }> = [
    { id: "scheduled", label: "En cola", count: statusCounts.scheduled, tone: "default" },
    { id: "drafts", label: "Borradores", count: statusCounts.drafts, tone: "default" },
    { id: "error", label: "Con error", count: statusCounts.error, tone: "danger" },
    { id: "published", label: "Publicados", count: statusCounts.published, tone: "success" },
  ];

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-5 mb-8">
      {/* ══════════════════════════════════════════════════════════════
          1. HEADER UNIFICADO: TÍTULO + CALENDARIO MENSUAL
      ══════════════════════════════════════════════════════════════ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-lg font-black text-slate-900 tracking-tight flex flex-wrap items-center gap-2">
            <span>Programación de Contenidos</span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {statusCounts.scheduled}{" "}
              {statusCounts.scheduled === 1 ? "en cola" : "en cola"}
            </span>
            {statusCounts.error > 0 && (
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                {statusCounts.error} con error
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {statusFilter === "published"
              ? "Revisa tus publicaciones entregadas en los últimos 30 días o filtra por fecha y red."
              : "Explora tu cola por día, revisa borradores o errores y filtra por red social desde un solo lugar."}
          </p>
        </div>

        {/* Botón de Calendario Mensual único */}
        <div className="flex items-center gap-2 self-start sm:self-auto" ref={calendarRef}>
          {selectedDateFilter && (
            <button
              type="button"
              onClick={() => onSelectDateFilter(null)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 text-xs font-bold transition-all"
              title="Quitar filtro de fecha"
            >
              <span>{format(selectedDateFilter, "d 'de' MMM", { locale: es })}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setIsCalendarOpen(!isCalendarOpen)}
              className={`flex items-center justify-between gap-2.5 px-4 py-2 rounded-xl font-bold text-xs border transition-all shadow-2xs ${
                isCalendarOpen || selectedDateFilter
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300"
              }`}
            >
              <CalendarDays
                className={`w-4 h-4 ${
                  isCalendarOpen || selectedDateFilter ? "text-orange-400" : "text-orange-500"
                }`}
              />
              <span>
                {selectedDateFilter
                  ? format(selectedDateFilter, "d 'de' MMMM", { locale: es })
                  : "Calendario mensual"}
              </span>
            </button>

            {isCalendarOpen && (
              <div className="absolute right-0 top-full mt-2 w-[310px] sm:w-[320px] bg-white rounded-[24px] p-5 shadow-2xl border border-slate-200/80 z-50 animate-in fade-in zoom-in-95 duration-200">
                {/* Month nav */}
                <div className="flex justify-between items-center mb-4 px-1">
                  <h4 className="text-sm font-black text-slate-900 capitalize tracking-tight flex items-center gap-2">
                    <span className="w-6 h-6 bg-orange-50 text-orange-600 rounded-lg flex items-center justify-center border border-orange-100">
                      <CalendarDays className="w-3.5 h-3.5" />
                    </span>
                    {format(currentMonth, "MMMM yyyy", { locale: es })}
                  </h4>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={prevMonth}
                      aria-label="Mes anterior"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-orange-600 hover:bg-orange-50 transition-all"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={nextMonth}
                      aria-label="Mes siguiente"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-orange-600 hover:bg-orange-50 transition-all"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Day grid */}
                <div className="grid grid-cols-7 gap-1">
                  {["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"].map((d) => (
                    <div
                      key={d}
                      className="text-center text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1"
                    >
                      {d}
                    </div>
                  ))}
                  {Array.from({ length: startDayIndex }).map((_, i) => (
                    <div key={`empty-${i}`} aria-hidden="true" className="h-8" />
                  ))}
                  {daysInMonth.map((day, i) => {
                    const dots = getDotsForDate(day);
                    const isToday = isSameDay(day, new Date());
                    const hasPosts = dots.length > 0;
                    const isSelected = selectedDateFilter && isSameDay(day, selectedDateFilter);

                    return (
                      <button
                        type="button"
                        key={i}
                        onClick={() => {
                          onSelectDateFilter(isSelected ? null : day);
                          setIsCalendarOpen(false);
                        }}
                        className={`h-9 rounded-lg border flex flex-col items-center justify-center p-0.5 transition-all cursor-pointer ${
                          isSelected
                            ? "bg-orange-500 border-orange-500 shadow-sm scale-105"
                            : isToday
                            ? "bg-orange-50 border-orange-200 text-orange-700 hover:bg-orange-100"
                            : hasPosts
                            ? "bg-white border-slate-200 hover:border-orange-300 hover:shadow-2xs"
                            : "bg-slate-50/50 border-transparent hover:bg-slate-100"
                        }`}
                      >
                        <span
                          className={`text-[11px] font-bold ${
                            isSelected
                              ? "text-white"
                              : isToday
                              ? "text-orange-700"
                              : hasPosts
                              ? "text-slate-900"
                              : "text-slate-400"
                          }`}
                        >
                          {format(day, "d")}
                        </span>
                        <div className="flex flex-wrap justify-center gap-[2px] mt-0.5 w-full">
                          {dots.slice(0, 3).map((dot, idx) => (
                            <div
                              key={idx}
                              aria-hidden="true"
                              className={`w-1.5 h-1.5 rounded-full ${
                                isSelected ? "bg-white" : dot.color
                              }`}
                              title={dot.title}
                            />
                          ))}
                          {dots.length > 3 && (
                            <span
                              aria-hidden="true"
                              className={`text-[6px] font-black leading-none ${
                                isSelected ? "text-orange-100" : "text-slate-400"
                              }`}
                            >
                              +
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Legend */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-3 border-t border-slate-100 pt-3">
                  {[
                    { color: "bg-pink-500", label: "Reel" },
                    { color: "bg-purple-500", label: "Carrusel" },
                    { color: "bg-blue-500", label: "Post" },
                    { color: "bg-amber-500", label: "Story" },
                  ].map(({ color, label }) => (
                    <div
                      key={label}
                      className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-slate-500"
                    >
                      <div aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${color}`} />
                      {label}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════
          2. TIRA RÁPIDA DE 7 DÍAS (CONTEO CONSISTENTE CON EL FILTRO ACTIVO)
      ══════════════════════════════════════════════════════════════ */}
      <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1">
        {dayStrip.map((dayDate, i) => {
          const isToday = isSameDay(dayDate, new Date());
          const isSelected = selectedDateFilter && isSameDay(selectedDateFilter, dayDate);
          const count = countPostsForDay(statusAndNetworkPosts, dayDate);

          return (
            <button
              type="button"
              key={i}
              onClick={() => handleDayClick(dayDate)}
              className={`shrink-0 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all flex flex-col items-center min-w-[82px] ${
                isSelected
                  ? "bg-orange-500 text-white border-orange-500 shadow-sm shadow-orange-500/25"
                  : isToday
                  ? "border-orange-300 bg-orange-50/50 text-slate-800 hover:border-orange-400"
                  : count > 0
                  ? "border-slate-300 text-slate-800 hover:border-orange-300 bg-white"
                  : "border-slate-200 text-slate-500 hover:border-slate-300 bg-slate-50/40"
              }`}
            >
              <span
                className={`text-[9px] uppercase font-bold ${
                  isSelected ? "text-orange-100" : isToday ? "text-orange-600" : "text-slate-400"
                }`}
              >
                {isToday ? "Hoy" : format(dayDate, "EEE d", { locale: es })}
              </span>
              <span className="text-xs font-black mt-0.5">
                {count > 0 ? `${count} ${count === 1 ? "post" : "posts"}` : "Sin posts"}
              </span>
            </button>
          );
        })}
      </div>

      {/* ══════════════════════════════════════════════════════════════
          3. ALERTA CONDICIONAL DE PUBLICACIONES CON ERROR
      ══════════════════════════════════════════════════════════════ */}
      {statusCounts.error > 0 && statusFilter !== "error" && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-rose-50/80 rounded-2xl border border-rose-200">
          <div className="flex items-start sm:items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-black text-rose-900">
                {statusCounts.error === 1
                  ? "1 publicación con error requiere revisión"
                  : `${statusCounts.error} publicaciones con error requieren revisión`}
              </p>
              <p className="text-[11px] text-rose-700 font-medium">
                Estas piezas no se publicarán automáticamente hasta que las corrijas o reagendes.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onSelectStatusFilter("error");
              onSelectDateFilter(null);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-all shadow-xs shrink-0 self-start sm:self-auto"
          >
            <span>Revisar con error</span>
            <span>→</span>
          </button>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          4. FILTROS UNIFICADOS: ESTADO + RED SOCIAL
      ══════════════════════════════════════════════════════════════ */}
      <div className="flex flex-col gap-4 pt-3 border-t border-slate-100">
        {/* Fila de Estado */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-1">
              Estado
            </span>
            {statusTabs.map((tab) => {
              const isActive = statusFilter === tab.id;
              const isDangerWithItems = tab.tone === "danger" && tab.count > 0;

              return (
                <button
                  type="button"
                  key={tab.id}
                  onClick={() => onSelectStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                    isActive
                      ? tab.tone === "danger"
                        ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                        : tab.tone === "success"
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "bg-slate-900 text-white border-slate-900 shadow-xs"
                      : isDangerWithItems
                      ? "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300"
                  }`}
                >
                  {isDangerWithItems && !isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                  )}
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-md font-black leading-none ${
                      isActive
                        ? "bg-white/20 text-white"
                        : isDangerWithItems
                        ? "bg-rose-200/70 text-rose-800"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {statusFilter === "published" && (
            <Link
              href="/automatizacion-rrss/panel/publicados"
              className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:text-orange-700 hover:underline self-start sm:self-auto"
            >
              <span>Últimos 30 días · Ver historial y métricas</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {/* Fila de RRSS */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-1">
            RRSS
          </span>
          {NETWORK_OPTIONS.map((net) => (
            <button
              type="button"
              key={net}
              onClick={() => onSelectNetworkFilter(net)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 border shadow-2xs ${
                networkFilter === net
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300"
              }`}
            >
              {net === "all" ? (
                <span>🌐 Todos</span>
              ) : (
                <NetworkIcon network={net} postId={`filter-${net}`} />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════
          5. BARRA DE ACCESO RÁPIDO A ESTRATEGIA (SOLO SI HAY DÍAS VACÍOS EN COLA)
      ══════════════════════════════════════════════════════════════ */}
      {hasEmptyUpcomingDays && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-gradient-to-r from-orange-50/70 via-slate-50 to-orange-50/40 rounded-2xl border border-orange-200/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-500/15 text-orange-600 flex items-center justify-center shrink-0 text-sm font-black">
              🎯
            </div>
            <div>
              <p className="text-xs font-black text-slate-900">
                ¿Días sin publicaciones en tu negocio?
              </p>
              <p className="text-[11px] text-slate-500 font-medium">
                Nuestros agentes diseñan los copys, hooks y gráficas listas para publicar en piloto automático.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <Link
              href="/automatizacion-rrss/panel/estrategia?duration=7"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-orange-50 text-slate-800 hover:text-orange-600 font-bold text-xs border border-slate-200 hover:border-orange-200 transition-all shadow-2xs"
            >
              <span>📅 Estrategia Semanal (7d)</span>
            </Link>
            <Link
              href="/automatizacion-rrss/panel/estrategia?duration=14"
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-all shadow-xs"
            >
              <span>🚀 Estrategia 14 Días</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
