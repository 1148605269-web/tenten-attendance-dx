"use client";

import { useState, type ReactNode } from "react";
import { Citrus, LogOut } from "lucide-react";

import { FruitConfetti } from "@/components/staff/fruit-illustrations";
import { StaffBottomNav } from "@/components/staff/staff-bottom-nav";

export function StaffShell({
  children,
  employeeName,
  storeCode,
  scheduleUnread = false,
  showNavigation = true
}: {
  children: ReactNode;
  employeeName: string;
  storeCode: string;
  scheduleUnread?: boolean;
  showNavigation?: boolean;
}) {
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    try {
      await fetch("/api/staff/logout", { method: "POST" });
    } finally {
      window.location.assign(`/staff/${encodeURIComponent(storeCode)}`);
    }
  }

  return (
    <div className="staff-orchard-bg mx-auto min-h-dvh max-w-[430px] overflow-hidden bg-[#fffdf7] text-stone-900 shadow-[0_0_50px_rgba(120,72,20,0.12)]">
      <header className="relative overflow-hidden border-b border-orange-100 bg-gradient-to-br from-[#fff8e8] via-[#fffdf7] to-[#f6ffe8] px-5 pb-5 pt-[max(18px,env(safe-area-inset-top))]">
        <FruitConfetti className="pointer-events-none absolute -right-6 -top-5 h-28 w-28 opacity-75" />
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-200">
              <Citrus className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold tracking-wider text-orange-600">天天鲜果 · STAFF</p>
              <p className="mt-0.5 truncate text-base font-black text-stone-900">你好，{employeeName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            disabled={loggingOut}
            className="relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full border border-orange-100 bg-white/90 text-stone-500 shadow-sm hover:text-orange-600 disabled:opacity-50"
            aria-label="退出登录 / ログアウト"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>
      <main className={showNavigation ? "px-4 pb-28 pt-5" : "px-4 pb-8 pt-5"}>
        {children}
      </main>
      {showNavigation && (
        <StaffBottomNav storeCode={storeCode} scheduleUnread={scheduleUnread} />
      )}
    </div>
  );
}
