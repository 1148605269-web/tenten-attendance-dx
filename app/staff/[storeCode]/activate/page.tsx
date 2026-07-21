import { Citrus } from "lucide-react";

import { FruitConfetti } from "@/components/staff/fruit-illustrations";
import { StaffActivationForm } from "@/components/staff/staff-activation-form";

export default async function StaffActivationPage({
  params,
  searchParams
}: {
  params: Promise<{ storeCode: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ storeCode }, query] = await Promise.all([params, searchParams]);
  const normalizedCode = storeCode.trim().toLowerCase();

  return (
    <main className="staff-orchard-bg mx-auto min-h-dvh max-w-[430px] overflow-hidden bg-[#fffdf7] px-5 pb-8 pt-[max(22px,env(safe-area-inset-top))] shadow-[0_0_50px_rgba(120,72,20,0.12)]">
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-lime-100 via-[#fff8e8] to-orange-100 px-5 py-6">
        <FruitConfetti className="absolute -right-5 -top-5 h-28 w-28 opacity-70" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-200">
            <Citrus className="h-7 w-7" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold tracking-wider text-orange-600">WELCOME · ようこそ</p>
            <h1 className="text-xl font-black text-stone-900">启用员工端</h1>
          </div>
        </div>
      </div>
      <section className="mt-5 rounded-[28px] border border-orange-100 bg-white/95 p-6 shadow-[0_18px_40px_rgba(120,72,20,0.11)]">
        <StaffActivationForm storeCode={normalizedCode} token={query.token ?? ""} />
      </section>
    </main>
  );
}
