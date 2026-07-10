"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Settings,
  Upload,
  Users,
  CalendarDays,
  Sprout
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
    labelJa: "CSVアップロード",
    labelZh: "CSV上传",
    icon: Upload
  },
  {
    href: "/attendance",
    labelJa: "勤怠一覧",
    labelZh: "考勤列表",
    icon: CalendarDays
  },
  {
    href: "/employees",
    labelJa: "従業員",
    labelZh: "员工",
    icon: Users
  },
  {
    href: "/settings",
    labelJa: "ルール設定",
    labelZh: "规则设置",
    icon: Settings
  }
];

function NavLink({ item }: { item: (typeof navItems)[number] }) {
  const pathname = usePathname();
  const isActive = pathname === item.href;
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      className={cn(
        "flex shrink-0 items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition",
        isActive
          ? "bg-emerald-50 text-brand-leaf"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
      )}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      <span className="min-w-0">
        <span className="block truncate">{item.labelJa}</span>
        <span className="block truncate text-xs font-normal opacity-70">
          {item.labelZh}
        </span>
      </span>
    </Link>
  );
}

export function Sidebar() {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-slate-200 bg-white md:flex md:flex-col">
        <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-5">
          <div className="grid h-9 w-9 place-items-center rounded-md bg-emerald-50 text-brand-leaf">
            <Sprout className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-950">天天鲜果</p>
            <p className="truncate text-xs text-slate-500">勤怠チェックDX</p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3 py-4">
          {navItems.map((item) => (
            <NavLink key={item.href} item={item} />
          ))}
        </nav>
      </aside>

      <nav className="sticky top-16 z-10 flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 md:hidden">
        {navItems.map((item) => (
          <NavLink key={item.href} item={item} />
        ))}
      </nav>
    </>
  );
}
