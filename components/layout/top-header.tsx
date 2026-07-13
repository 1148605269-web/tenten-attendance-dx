import Link from "next/link";
import { Bell } from "lucide-react";

import { LogoutButton } from "@/components/auth/logout-button";
import { Button } from "@/components/ui/button";

export function TopHeader() {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 shadow-sm shadow-slate-200/40 backdrop-blur md:px-7">
      <div className="flex min-w-0 items-center gap-3">
        <Link href="/dashboard" className="min-w-0">
          <p className="truncate text-base font-semibold text-slate-950">
            天天鲜果 勤怠チェックDX
          </p>
          <p className="truncate text-xs text-slate-500">
            小型飲食店向け勤怠CSV / Excelチェック / 面向小型门店
          </p>
        </Link>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" aria-label="通知" className="hidden sm:inline-flex">
          <Bell className="h-4 w-4" aria-hidden="true" />
        </Button>
        <LogoutButton />
      </div>
    </header>
  );
}
