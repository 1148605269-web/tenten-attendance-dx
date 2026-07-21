import { Citrus, ShieldCheck } from "lucide-react";

import { OrchardFruitCluster } from "@/components/staff/fruit-illustrations";
import { StaffLoginForm } from "@/components/staff/staff-login-form";

export default async function StaffLoginPage({
  params
}: {
  params: Promise<{ storeCode: string }>;
}) {
  const { storeCode } = await params;
  const normalizedCode = storeCode.trim().toLowerCase();

  return (
    <main className="staff-orchard-bg mx-auto min-h-dvh max-w-[430px] overflow-hidden bg-[#fffdf7] px-5 pb-8 pt-[max(22px,env(safe-area-inset-top))] shadow-[0_0_50px_rgba(120,72,20,0.12)]">
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-200">
          <Citrus className="h-7 w-7" aria-hidden="true" />
        </div>
        <div>
          <p className="text-xs font-bold tracking-wider text-orange-600">天天鲜果 · STAFF</p>
          <h1 className="text-xl font-black text-stone-900">员工登录 / ログイン</h1>
        </div>
      </div>

      <OrchardFruitCluster className="mx-auto mt-4 h-auto w-[230px] max-w-full" />
      <section className="-mt-2 rounded-[28px] border border-orange-100 bg-white/95 p-6 shadow-[0_18px_40px_rgba(120,72,20,0.11)] backdrop-blur">
        <StaffLoginForm storeCode={normalizedCode} />
      </section>
      <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[11px] font-semibold text-stone-400">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        连续输错 5 次会锁定 15 分钟
      </p>
    </main>
  );
}
