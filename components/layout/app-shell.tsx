import type { ReactNode } from "react";

import { Sidebar } from "@/components/layout/sidebar";
import { TopHeader } from "@/components/layout/top-header";

type AppShellProps = {
  children: ReactNode;
  title: string;
  description: string;
  fixedCanvasWidth?: boolean;
};

export function AppShell({ children, title, description, fixedCanvasWidth = false }: AppShellProps) {
  return (
    <div
      className={`min-h-screen bg-slate-50 text-slate-900 ${fixedCanvasWidth ? "w-[1800px] min-w-[1800px]" : ""}`}
    >
      <Sidebar fixedDesktop={fixedCanvasWidth} />
      <div className={fixedCanvasWidth ? "pl-64" : "md:pl-64"}>
        <TopHeader fixedDesktop={fixedCanvasWidth} />
        <main className={fixedCanvasWidth ? "px-10 py-7" : "px-4 py-7 md:px-7 lg:px-10"}>
          <div className={fixedCanvasWidth ? "mx-auto w-full" : "mx-auto max-w-7xl"}>
            <div className="mb-7">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-leaf">
                天天鲜果 勤怠チェックDX
              </p>
              <h1
                className={`mt-2 font-semibold tracking-normal text-slate-950 ${fixedCanvasWidth ? "text-3xl" : "text-2xl md:text-3xl"}`}
              >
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
