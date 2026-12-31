"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useProfile } from "../contexts/ProfileContext";
import GuiaRapidaModal from "./GuiaRapidaModal";

export default function NetworkSwitcher() {
  const {
    activeProfile,
    profiles,
    setActiveProfile,
    addProfile,
    deleteProfile,
    isBusiness,
    loading,
    planConfig,
    guiaRapidaSeen,
    markGuiaRapidaSeen,
    isDelegatedSession,
    delegatedAccount,
    accessibleAccounts,
    switchToAccount,
    exitDelegatedAccount,
    effectiveUserId,
  } = useProfile();
  const [isOpen, setIsOpen] = useState(false);
  const [showGuia, setShowGuia] = useState(false);
  const hasEvaluatedAutoGuiaRef = useRef(false);
  const pathname = usePathname();
  const isLaboratorio = pathname?.includes("/laboratorio");
  
  // Filtrar empresas demo: solo deben existir y gestionarse dentro del Laboratorio
  const realProfiles = profiles.filter(
    (p) => !p.isTestProfile && !p.id.startsWith("prof_test_")
  );
  const displayProfiles = realProfiles.length > 0 ? realProfiles : profiles;

  // Si la cuenta activa es demo y estamos fuera del laboratorio, usar la cuenta real
  const effectiveActiveProfile =
    !isLaboratorio && (activeProfile?.isTestProfile || activeProfile?.id?.startsWith("prof_test_")) && realProfiles.length > 0
      ? realProfiles[0]
      : activeProfile;

  // Mostrar automáticamente la guía rápida SOLO a cuentas nuevas sin marca configurada y sin flag en Firestore
  useEffect(() => {
    if (loading || !effectiveActiveProfile || hasEvaluatedAutoGuiaRef.current) return;
    hasEvaluatedAutoGuiaRef.current = true;

    if (guiaRapidaSeen) return;

    try {
      const seenLocally = localStorage.getItem("santisoft_guia_rapida_seen");
      if (seenLocally === "true") {
        markGuiaRapidaSeen();
        return;
      }
    } catch (_) {}

    setShowGuia(true);
    markGuiaRapidaSeen();
  }, [loading, effectiveActiveProfile, guiaRapidaSeen, markGuiaRapidaSeen]);

  useEffect(() => {
    // Si el usuario sale del laboratorio teniendo una demo seleccionada, restaurar su cuenta real activa
    if (!isLaboratorio && (activeProfile?.isTestProfile || activeProfile?.id?.startsWith("prof_test_")) && realProfiles.length > 0) {
      setActiveProfile(realProfiles[0].id);
    }
  }, [isLaboratorio, activeProfile, realProfiles, setActiveProfile]);
  
  // Creation state
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newIcon, setNewIcon] = useState("🏢");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Deletion state
  const [profileToDelete, setProfileToDelete] = useState<{ id: string; name: string; icon?: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const emojis = [
    '🏢', '🚀', '⚡', '🎯', '💼', '🛍️',
    '🍽️', '☕', '🍕', '🍰', '🍔', '🍷',
    '💇‍♀️', '💄', '🏋️‍♂️', '🩺', '🦷', '🐾',
    '🔧', '💧', '🏠', '🏗️', '🚗', '✈️',
    '📸', '🎬', '🎵', '💻', '📚', '🌿',
  ];

  if (loading || !effectiveActiveProfile) return null;

  const handleAdd = async () => {
     if (!newName.trim()) return;
     setIsSubmitting(true);
     setError("");
     try {
        await addProfile(newName.trim(), newIcon);
        setIsCreating(false);
        setIsOpen(false);
        setNewName("");
     } catch (e: any) {
        setError(e?.message || "Error al crear la cuenta. Inténtalo nuevamente.");
     } finally {
        setIsSubmitting(false);
     }
  };

  const handleConfirmDelete = async () => {
     if (!profileToDelete) return;
     setIsDeleting(true);
     setDeleteError("");
     try {
        await deleteProfile(profileToDelete.id);
        setProfileToDelete(null);
     } catch (e: any) {
        setDeleteError(e?.message || "Error al eliminar la cuenta. Inténtalo nuevamente.");
     } finally {
        setIsDeleting(false);
     }
  };

  const tenvikaManagedAccounts = accessibleAccounts.filter(
    (a) => a.accessMode === "tenvika_managed"
  );
  const sharedCollaboratorAccounts = accessibleAccounts.filter(
    (a) => a.accessMode === "collaborator"
  );

  return (
    <>
      {/* 🚀 EL BOTÓN DEL NAVBAR CON ENGRANAJE DE CONFIGURACIÓN 🚀 */}
      <div className="flex items-center gap-2 mr-2 md:mr-6">
        <button 
           onClick={() => setIsOpen(true)}
           className={`flex items-center gap-2.5 md:gap-3 bg-white border hover:shadow-md px-3 md:px-4 py-1.5 md:py-2 rounded-xl transition-all group shrink-0 ${
             isDelegatedSession
               ? "border-indigo-400 ring-2 ring-indigo-100"
               : "border-slate-200 hover:border-indigo-300"
           }`}
           title="Cambiar cuenta activa"
        >
           <span className="text-lg md:text-xl group-hover:scale-110 transition-transform">{effectiveActiveProfile.icon || '🏢'}</span>
           <div className="text-left hidden sm:block">
              <div className={`text-[9px] font-black uppercase tracking-widest ${isDelegatedSession ? "text-indigo-600" : "text-slate-400"}`}>
                {isDelegatedSession
                  ? delegatedAccount?.accessMode === "tenvika_managed"
                    ? "Modo Tenvika"
                    : "Cuenta Compartida"
                  : "Cuenta Activa"}
              </div>
              <div className="text-xs md:text-sm font-bold text-slate-800 leading-tight line-clamp-1 max-w-[110px] md:max-w-[130px]">{effectiveActiveProfile.name}</div>
           </div>
           <span className="text-slate-300 ml-1 md:ml-2 group-hover:text-indigo-400 text-xs">▼</span>
        </button>

        {/* ⚙️ ACCESO RÁPIDO A CONFIGURACIÓN DE MARCA Y REDES */}
        <a
          href="/automatizacion-rrss/panel/configuracion"
          className="flex items-center justify-center w-9 h-9 md:w-10 md:h-10 bg-white border border-slate-200 hover:border-indigo-400 hover:text-indigo-600 text-slate-500 rounded-xl shadow-xs hover:shadow-md transition-all group shrink-0"
          title="Configuración de Marca y Redes Sociales"
        >
          <span className="text-base md:text-lg group-hover:rotate-45 transition-transform duration-300">⚙️</span>
        </a>

        {/* 💡 ACCESO A GUÍA RÁPIDA DE PRIMEROS PASOS */}
        <button
          type="button"
          onClick={() => setShowGuia(true)}
          className="flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 md:py-2 bg-white border border-slate-200 hover:border-amber-300 hover:bg-amber-50/50 text-slate-600 hover:text-amber-800 rounded-xl shadow-xs hover:shadow-md transition-all group shrink-0 text-xs font-bold"
          title="Ver Guía Rápida de Inicio"
        >
          <span className="text-base group-hover:scale-110 transition-transform">💡</span>
          <span className="hidden xl:inline">Guía Rápida</span>
        </button>
      </div>

      {/* 🎬 EL MODAL NETFLIX STYLE 🎬 */}
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/95 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-200">
           <div className="absolute top-8 right-8 text-white/50 hover:text-white cursor-pointer text-5xl font-light transition-colors" onClick={() => { setIsOpen(false); setIsCreating(false); setError(""); }}>×</div>
           
           <div className="text-center w-full max-w-6xl px-4 mt-8">
              {!isCreating ? (
                <>
                  <h2 className="text-4xl md:text-5xl font-black text-white tracking-tight mb-4">¿Quién está gestionando?</h2>
                  <p className="text-indigo-200 text-lg mb-16 font-medium">Selecciona una cuenta para cargar su estrategia, calendario y estadísticas.</p>
                  
                  <div className="flex flex-wrap items-center justify-center gap-6 md:gap-10">
                    {displayProfiles.map(p => (
                        <div key={p.id} className="relative group flex flex-col items-center gap-6 transition-all hover:-translate-y-2">
                          <button 
                            type="button"
                            onClick={() => { setActiveProfile(p.id); setIsOpen(false); }}
                            className="flex flex-col items-center gap-6 cursor-pointer"
                          >
                            <div className={`w-32 h-32 md:w-44 md:h-44 rounded-[2rem] flex items-center justify-center text-6xl md:text-7xl shadow-2xl transition-all border-4 relative overflow-hidden ${
                              effectiveActiveProfile.id === p.id 
                              ? 'bg-indigo-600 border-indigo-400 shadow-indigo-600/50 scale-105' 
                              : 'bg-slate-800 border-slate-700/50 group-hover:border-slate-500 shadow-xl opacity-80 group-hover:opacity-100'
                            }`}>
                              {/* Glow effect for active profile */}
                              {effectiveActiveProfile.id === p.id && <div className="absolute inset-0 bg-white/20 animate-pulse mix-blend-overlay"></div>}
                              <span className="relative z-10">{p.icon || '🏢'}</span>
                            </div>
                            <span className={`text-lg md:text-xl font-bold tracking-tight transition-colors line-clamp-1 max-w-[140px] md:max-w-[200px] text-center px-2 ${effectiveActiveProfile.id === p.id ? 'text-white' : 'text-slate-400 group-hover:text-white'}`}>
                              {p.name}
                            </span>
                          </button>

                          {/* Botón eliminar cuenta (no permite eliminar la cuenta principal ni la última cuenta) */}
                          {p.id !== "default" && displayProfiles.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteError("");
                                setProfileToDelete({ id: p.id, name: p.name, icon: p.icon });
                              }}
                              title={`Eliminar cuenta ${p.name}`}
                              className="absolute -top-2 -right-2 z-20 w-8 h-8 rounded-full bg-slate-900/90 hover:bg-rose-600 text-slate-300 hover:text-white border border-slate-600 hover:border-rose-400 flex items-center justify-center text-sm font-bold shadow-lg opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                            >
                              🗑️
                            </button>
                          )}
                        </div>
                    ))}

                    {/* Botón de Agregar (para cuentas multi-marca y administradores, sin contar demos) */}
                    {isBusiness && displayProfiles.length < (planConfig?.maxAccounts || 1) && (
                        <button 
                          onClick={() => setIsCreating(true)}
                          className="group flex flex-col items-center gap-6 transition-all hover:-translate-y-2 opacity-80 hover:opacity-100 cursor-pointer"
                        >
                          <div className="w-32 h-32 md:w-44 md:h-44 rounded-[2rem] flex items-center justify-center text-5xl md:text-6xl bg-slate-800/30 border-4 border-dashed border-slate-600 group-hover:border-indigo-400 group-hover:text-indigo-300 text-slate-400 transition-all font-light">
                            +
                          </div>
                          <span className="text-xl font-bold tracking-tight text-slate-300 group-hover:text-white transition-colors">
                            Añadir Cuenta
                          </span>
                        </button>
                    )}
                  </div>
                  {/* Botón volver a mi cuenta si estamos operando una cuenta delegada */}
                  {isDelegatedSession && (
                    <div className="mb-8 flex justify-center">
                      <button
                        type="button"
                        onClick={async () => {
                          await exitDelegatedAccount();
                          setIsOpen(false);
                        }}
                        className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-bold border border-white/20 transition-all cursor-pointer"
                      >
                        ← Volver a mi cuenta propia
                      </button>
                    </div>
                  )}

                  {/* Cuentas de Clientes Administradas por Tenvika */}
                  {tenvikaManagedAccounts.length > 0 && (
                    <div className="mt-12 pt-8 border-t border-slate-700/80 text-left max-w-4xl mx-auto">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-xs font-black uppercase tracking-widest text-indigo-300">
                          🛡️ Administradas por Tenvika ({tenvikaManagedAccounts.length})
                        </h3>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-60 overflow-y-auto pr-1">
                        {tenvikaManagedAccounts.map((acc) => {
                          const isSelected = effectiveUserId === acc.uid;
                          return (
                            <button
                              key={acc.uid}
                              type="button"
                              onClick={async () => {
                                await switchToAccount(acc.uid);
                                setIsOpen(false);
                              }}
                              className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                                isSelected
                                  ? "bg-indigo-600/30 border-indigo-400 text-white"
                                  : "bg-slate-800/70 border-slate-700 text-slate-200 hover:border-indigo-400 hover:bg-slate-800"
                              }`}
                            >
                              <span className="text-2xl shrink-0">{acc.primaryProfileIcon || "🏢"}</span>
                              <div className="min-w-0">
                                <div className="text-sm font-bold truncate">{acc.company}</div>
                                <div className="text-[11px] text-slate-400 truncate">{acc.email}</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Cuentas Compartidas conmigo (Colaborador) */}
                  {sharedCollaboratorAccounts.length > 0 && (
                    <div className="mt-8 pt-6 border-t border-slate-700/80 text-left max-w-4xl mx-auto">
                      <h3 className="text-xs font-black uppercase tracking-widest text-emerald-300 mb-4">
                        🤝 Compartidas conmigo ({sharedCollaboratorAccounts.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-48 overflow-y-auto pr-1">
                        {sharedCollaboratorAccounts.map((acc) => {
                          const isSelected = effectiveUserId === acc.uid;
                          return (
                            <button
                              key={acc.uid}
                              type="button"
                              onClick={async () => {
                                await switchToAccount(acc.uid);
                                setIsOpen(false);
                              }}
                              className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                                isSelected
                                  ? "bg-emerald-600/30 border-emerald-400 text-white"
                                  : "bg-slate-800/70 border-slate-700 text-slate-200 hover:border-emerald-400 hover:bg-slate-800"
                              }`}
                            >
                              <span className="text-2xl shrink-0">{acc.primaryProfileIcon || "🏢"}</span>
                              <div className="min-w-0">
                                <div className="text-sm font-bold truncate">{acc.company}</div>
                                <div className="text-[11px] text-slate-400 truncate">{acc.email}</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="max-w-md mx-auto">
                    <h2 className="text-3xl md:text-4xl font-black text-white tracking-tight mb-8">Nueva Marca o Cuenta</h2>
                    <div className="bg-slate-800/50 p-8 rounded-[32px] border border-slate-700 shadow-2xl space-y-8">
                        {error && (
                           <div className="p-4 bg-rose-500/20 text-rose-300 rounded-2xl font-bold text-xs border border-rose-500/30 text-left animate-in fade-in">
                              {error}
                           </div>
                        )}
                        <div className="flex justify-center mb-4">
                           <div className="w-24 h-24 bg-indigo-600 rounded-3xl flex items-center justify-center text-5xl shadow-lg border-2 border-indigo-400">
                              {newIcon}
                           </div>
                        </div>

                        <div>
                           <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest text-left mb-3">Nombre de la Marca / Local</label>
                           <input 
                              type="text"
                              value={newName}
                              onChange={e => setNewName(e.target.value)}
                              placeholder="Ej: Peluquería Brillo"
                              className="w-full bg-slate-900 border border-slate-700 px-6 py-4 rounded-2xl focus:ring-4 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none text-white font-bold transition-all"
                              autoFocus
                           />
                        </div>

                        <div>
                           <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest text-left mb-3">Elige un ícono</label>
                           <div className="grid grid-cols-6 gap-2.5 max-h-56 overflow-y-auto pr-1">
                              {emojis.map(e => (
                                 <button 
                                    key={e}
                                    type="button"
                                    onClick={() => setNewIcon(e)}
                                    className={`text-2xl p-2.5 rounded-xl transition-all cursor-pointer ${newIcon === e ? 'bg-indigo-600 scale-105 shadow-lg shadow-indigo-600/30' : 'bg-slate-900 hover:bg-slate-700'}`}
                                 >
                                    {e}
                                 </button>
                              ))}
                           </div>
                        </div>

                        <div className="pt-4 flex gap-4">
                           <button 
                              onClick={() => { setIsCreating(false); setError(""); setNewName(""); }}
                              className="flex-1 py-4 font-bold text-slate-400 hover:text-white transition-colors"
                           >
                              Cancelar
                           </button>
                           <button 
                              onClick={handleAdd}
                              disabled={isSubmitting || !newName.trim()}
                              className="flex-[2] bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-black py-4 rounded-2xl shadow-xl transition-all hover:-translate-y-1 active:scale-95 flex items-center justify-center gap-2"
                           >
                              {isSubmitting ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Crear Cuenta'}
                           </button>
                        </div>
                    </div>
                </div>
              )}
           </div>
        </div>
      )}

      {/* MODAL DE CONFIRMACIÓN PARA ELIMINAR CUENTA */}
      {profileToDelete && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 p-6 md:p-8 shadow-2xl text-center">
            <div className="mx-auto mb-4 w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-3xl">
              {profileToDelete.icon || "🏢"}
            </div>
            <h3 className="text-2xl font-black text-white mb-2">
              ¿Eliminar &ldquo;{profileToDelete.name}&rdquo;?
            </h3>
            <p className="text-sm text-slate-300 mb-6">
              Esta cuenta se quitará de tu selector de perfiles. Esta acción no se puede deshacer.
            </p>
            {deleteError && (
              <div className="mb-4 rounded-xl bg-rose-500/20 border border-rose-500/40 px-4 py-2.5 text-xs font-semibold text-rose-200">
                {deleteError}
              </div>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setProfileToDelete(null);
                  setDeleteError("");
                }}
                className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:bg-rose-800 text-white font-black text-sm shadow-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {isDeleting ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  "Sí, eliminar"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE GUÍA RÁPIDA DE INICIO */}
      <GuiaRapidaModal
        isOpen={showGuia}
        onClose={() => {
          setShowGuia(false);
          if (!guiaRapidaSeen) {
            markGuiaRapidaSeen();
          }
        }}
      />
    </>
  );
}
