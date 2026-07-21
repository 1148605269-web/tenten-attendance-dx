"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Settings,
  Upload,
  Users,
  CalendarDays,
  Citrus,
  FileSpreadsheet,
  JapaneseYen,
  TriangleAlert
} from "lucide-react";

import { cn } from "@/lib/utils";

const navItems = [
  {
    href: "/dashboard",
    labelJa: "ダッシュボード",
    labelZh: "仪表盘",
    icon: LayoutDashboard
  },
  {
    href: "/upload",
    labelJa: "CSV / Excel Upload",
    labelZh: "データ取込",
    icon: Upload
  },
  {
    href: "/attendance",
    labelJa: "勤怠入力",
    labelZh: "考勤录入",
    icon: CalendarDays
  },
  {
    href: "/schedule",
    labelJa: "週間シフト",
    labelZh: "每周排班",
    icon: CalendarDays
  },
  {
    href: "/attendance/anomalies",
    labelJa: "異常確認",
    labelZh: "异常复核",
    icon: TriangleAlert
  },
  {
    href: "/attendance/corrections",
    labelJa: "打刻修正",
    labelZh: "补卡审核",
    icon: TriangleAlert
  },
  {
    href: "/attendance/imported",
    labelJa: "取込記録",
    labelZh: "导入记录",
    icon: Upload
  },
  {
    href: "/employees",
    labelJa: "従業員",
    labelZh: "员工",
    icon: Users
  },
  {
    href: "/payroll",
    labelJa: "月次給与",
    labelZh: "月度工资",
    icon: JapaneseYen
  },
  {
    href: "/reports/annual",
    labelJa: "年間レポート",
    labelZh: "年度报表",
    icon: FileSpreadsheet
  },
  {
    href: "/settings",
    labelJa: "ルール設定",
    labelZh: "规则设置",
    icon: Settings
  }
];

function NavLink({
  item,
  tone = "dark"
}: {
  item: (typeof navItems)[number];
  tone?: "dark" | "light";
}) {
  const pathname = usePathname();
  const isActive = pathname === item.href;
  const Icon = item.icon;
  const isDark = tone === "dark";

  return (
    <Link
      href={item.href}
      className={cn(
        "group flex shrink-0 items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition",
        isDark
          ? isActive
            ? "bg-white/10 text-white shadow-sm ring-1 ring-white/10"
            : "text-emerald-50/80 hover:bg-white/10 hover:text-white"
          : isActive
            ? "bg-emerald-50 text-brand-forest ring-1 ring-emerald-100"
            : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
      )}
    >
      <span
        className={cn(
          "grid h-8 w-8 place-items-center rounded-md transition",
          isDark
            ? isActive
              ? "bg-brand-citrus text-white"
              : "bg-white/5 text-emerald-50/80 group-hover:bg-white/10 group-hover:text-white"
            : isActive
              ? "bg-brand-forest text-white"
              : "bg-slate-100 text-slate-500 group-hover:bg-emerald-50 group-hover:text-brand-forest"
        )}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block truncate">{item.labelJa}</span>
        <span className="block truncate text-xs font-normal opacity-70">
          {item.labelZh}
        </span>
      </span>
    </Link>
  );
}

export function Sidebar({ fixedDesktop = false }: { fixedDesktop?: boolean }) {
  return (
    <>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 w-64 bg-brand-forest text-white shadow-nav",
          fixedDesktop ? "flex flex-col" : "hidden md:flex md:flex-col"
        )}
      >
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-white/10 text-brand-citrus ring-1 ring-white/15">
            <Citrus className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">天天鲜果</p>
            <p className="truncate text-xs text-emerald-50/70">勤怠チェックDX</p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3 py-5">
          {navItems.map((item) => (
            <NavLink key={item.href} item={item} tone="dark" />
          ))}
        </nav>

        <div className="border-t border-white/10 px-5 py-4 text-xs leading-5 text-emerald-50/65">
          <p className="font-medium text-emerald-50">Attendance DX</p>
          <p>CSV / Excel対応・RLS保存</p>
        </div>
      </aside>

      <nav
        className={cn(
          "sticky top-16 z-10 gap-2 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2",
          fixedDesktop ? "hidden" : "flex md:hidden"
        )}
      >
        {navItems.map((item) => (
          <NavLink key={item.href} item={item} tone="light" />
        ))}
      </nav>
    </>
  );
}
