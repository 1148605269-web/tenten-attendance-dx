"use client";

import Link from "next/link";
import { CalendarDays, Clock3, FilePenLine } from "lucide-react";
import { usePathname } from "next/navigation";

export function StaffBottomNav({
  storeCode,
  scheduleUnread = false
}: {
  storeCode: string;
  scheduleUnread?: boolean;
}) {
  const pathname = usePathname();
  const schedulePath = `/staff/${encodeURIComponent(storeCode)}/schedule`;
  const correctionsPath = `/staff/${encodeURIComponent(storeCode)}/corrections`;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto flex h-[74px] max-w-[430px] items-center justify-around border-t border-orange-100 bg-[#fffdf7]/95 px-4 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_30px_rgba(120,72,20,0.08)] backdrop-blur">
      <Link
        href={`${schedulePath}#today`}
        className="flex min-w-20 flex-col items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-stone-500 hover:bg-orange-50 hover:text-orange-600"
      >
        <Clock3 className="h-5 w-5" aria-hidden="true" />
        今天 / 今日
      </Link>
      <Link
        href={schedulePath}
        className={`relative flex min-w-20 flex-col items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold ${
          pathname === schedulePath
            ? "bg-orange-50 text-orange-600"
            : "text-stone-500 hover:bg-orange-50 hover:text-orange-600"
        }`}
      >
        <CalendarDays className="h-5 w-5" aria-hidden="true" />
        排班 / シフト
        {scheduleUnread && (
          <span role="status" className="absolute right-4 top-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-[#fffdf7]" aria-label="有新排班" />
        )}
      </Link>
      <Link
        href={correctionsPath}
        className={`flex min-w-20 flex-col items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold ${
          pathname === correctionsPath
            ? "bg-orange-50 text-orange-600"
            : "text-stone-500 hover:bg-orange-50 hover:text-orange-600"
        }`}
      >
        <FilePenLine className="h-5 w-5" aria-hidden="true" />
        补卡 / 修正
      </Link>
    </nav>
  );
}
