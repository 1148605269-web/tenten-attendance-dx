"use client";

import { useState, type FormEvent } from "react";
import { Citrus, MoveRight, Store } from "lucide-react";
import { useRouter } from "next/navigation";

import { OrchardFruitCluster } from "@/components/staff/fruit-illustrations";

export default function StaffStoreEntryPage() {
  const router = useRouter();
  const [storeCode, setStoreCode] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = storeCode.trim().toLowerCase();
    if (normalized) router.push(`/staff/${encodeURIComponent(normalized)}`);
  }

  return (
    <main className="staff-orchard-bg mx-auto flex min-h-dvh max-w-[430px] flex-col overflow-hidden bg-[#fffdf7] px-5 pb-8 pt-[max(24px,env(safe-area-inset-top))] shadow-[0_0_50px_rgba(120,72,20,0.12)]">
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-200">
          <Citrus className="h-7 w-7" aria-hidden="true" />
        </div>
        <div>
          <p className="text-xs font-bold tracking-wider text-orange-600">天天鲜果</p>
          <h1 className="text-xl font-black text-stone-900">员工入口 / スタッフ入口</h1>
        </div>
      </div>
      <OrchardFruitCluster className="mx-auto mt-8 h-auto w-[260px] max-w-full" />
      <div className="mt-4 rounded-[28px] border border-orange-100 bg-white/95 p-6 shadow-[0_18px_40px_rgba(120,72,20,0.1)]">
        <h2 className="text-xl font-black text-stone-900">输入店铺码</h2>
        <p className="mt-1 text-sm text-stone-500">店舗コードを入力してください</p>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <label className="block">
            <span className="mb-2 flex items-center gap-2 text-sm font-bold text-stone-700">
              <Store className="h-4 w-4 text-orange-500" aria-hidden="true" />
              店铺码 / 店舗コード
            </span>
            <input
              value={storeCode}
              onChange={(event) => setStoreCode(event.target.value)}
              className="h-[52px] w-full rounded-xl border border-orange-100 px-4 py-3 font-mono text-base font-bold outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
              placeholder="tt-xxxxxxxx"
              autoCapitalize="none"
              autoComplete="organization"
              required
            />
          </label>
          <button type="submit" className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-orange-200">
            继续 / 次へ
            <MoveRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </main>
  );
}
