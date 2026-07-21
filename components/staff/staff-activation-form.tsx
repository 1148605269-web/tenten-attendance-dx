"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CheckCircle2, KeyRound, Loader2, ShieldCheck } from "lucide-react";

export function StaffActivationForm({
  storeCode,
  token
}: {
  storeCode: string;
  token: string;
}) {
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [message, setMessage] = useState("");
  const [employeeName, setEmployeeName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!/^\d{6}$/.test(pin)) {
      setMessage("请输入 6 位数字 PIN。");
      return;
    }
    if (pin !== confirmPin) {
      setMessage("两次 PIN 不一致，请重新输入。");
      return;
    }
    if (!token) {
      setMessage("启用链接缺少安全令牌，请让老板重新生成二维码。");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/staff/activate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ storeCode, token, pin })
      });
      const body = (await response.json()) as { employeeName?: string; error?: string };
      if (!response.ok) throw new Error(body.error || "启用失败，请让老板重新生成二维码。");
      setEmployeeName(body.employeeName ?? "员工");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "启用失败，请稍后重试。");
    } finally {
      setSubmitting(false);
    }
  }

  if (employeeName) {
    return (
      <div className="text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-lime-100 text-lime-700">
          <CheckCircle2 className="h-10 w-10" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-2xl font-black text-stone-900">{employeeName}，启用成功！</h1>
        <p className="mt-2 text-sm leading-6 text-stone-500">以后使用员工编号和刚设置的 6 位 PIN 登录。</p>
        <Link
          href={`/staff/${encodeURIComponent(storeCode)}`}
          className="mt-6 inline-flex h-[52px] items-center justify-center rounded-2xl bg-orange-500 px-7 py-3.5 text-sm font-black text-white shadow-lg shadow-orange-200"
        >
          去登录 / ログインへ
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="flex items-start gap-3 rounded-2xl border border-lime-200 bg-lime-50 px-4 py-3 text-lime-900">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-lime-700" aria-hidden="true" />
        <p className="text-xs font-semibold leading-5">请设置只有你自己知道的 6 位数字 PIN。二维码启用后立即失效。</p>
      </div>
      {[
        { label: "设置 PIN / PIN設定", value: pin, setValue: setPin, autocomplete: "new-password" },
        { label: "再次输入 / PIN確認", value: confirmPin, setValue: setConfirmPin, autocomplete: "new-password" }
      ].map((field) => (
        <label key={field.label} className="block">
          <span className="mb-2 flex items-center gap-2 text-sm font-bold text-stone-700">
            <KeyRound className="h-4 w-4 text-orange-500" aria-hidden="true" />
            {field.label}
          </span>
          <input
            type="password"
            inputMode="numeric"
            autoComplete={field.autocomplete}
            maxLength={6}
            value={field.value}
            onChange={(event) => field.setValue(event.target.value.replace(/\D/g, "").slice(0, 6))}
            className="h-14 w-full rounded-xl border border-orange-100 bg-white px-4 text-center font-mono text-2xl font-black tracking-[0.45em] outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
            placeholder="••••••"
          />
        </label>
      ))}
      {message && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{message}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 text-base font-black text-white shadow-lg shadow-orange-200 disabled:opacity-60"
      >
        {submitting && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
        {submitting ? "启用中…" : "启用员工端 / 利用開始"}
      </button>
    </form>
  );
}
