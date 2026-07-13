import type { ReactNode } from "react";

import { Sidebar } from "@/components/layout/sidebar";
import { TopHeader } from "@/components/layout/top-header";

type AppShellProps = {
  children: ReactNode;
  title: string;
  description: string;
};

export function AppShell({ children, title, description }: AppShellProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar />
      <div className="md:pl-64">
        <TopHeader />
        <main className="px-4 py-7 md:px-7 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <div className="mb-7">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-leaf">
                天天鲜果 勤怠チェックDX
              </p>
              <h1 className="mt-2 text-2xl font-semibold tracking-normal text-slate-950 md:text-3xl">
                {title}
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                {description}
              </p>
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
