"use client";

import { useProfile } from "../../contexts/ProfileContext";
import { ShieldCheck, Users, LogOut } from "lucide-react";

export default function ManagedAccountBanner() {
  const { isDelegatedSession, delegatedAccount, activeProfile, exitDelegatedAccount } = useProfile();

  if (!isDelegatedSession) return null;

  const isTenvikaMode = delegatedAccount?.accessMode === "tenvika_managed";
  const accountLabel =
    delegatedAccount?.company || delegatedAccount?.name || activeProfile?.name || "Cliente";

  return (
    <div
      className={`w-full px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs md:text-sm font-semibold shadow-sm z-40 ${
        isTenvikaMode
          ? "bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-700 text-white"
          : "bg-gradient-to-r from-emerald-600 to-teal-600 text-white"
      }`}
    >
      <div className="flex items-center gap-2.5">
        {isTenvikaMode ? (
          <ShieldCheck className="w-4 h-4 shrink-0 text-indigo-200" />
        ) : (
          <Users className="w-4 h-4 shrink-0 text-emerald-200" />
        )}
        <span>
          {isTenvikaMode ? "Modo Tenvika:" : "Cuenta compartida:"}{" "}
          <strong className="font-black underline decoration-white/40 underline-offset-2">
            {accountLabel}
          </strong>
          {delegatedAccount?.email ? (
            <span className="hidden sm:inline opacity-80 font-normal ml-1.5">
              ({delegatedAccount.email})
            </span>
          ) : null}
        </span>
      </div>

      <button
        type="button"
        onClick={() => exitDelegatedAccount()}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors cursor-pointer"
      >
        <LogOut className="w-3.5 h-3.5" />
        Volver a mi cuenta
      </button>
    </div>
  );
}
