import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "员工打卡 | 天天鲜果",
  description: "天天鲜果员工排班、打卡与补卡入口"
};

export default function StaffLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh bg-[#f5efe2]">{children}</div>;
}
