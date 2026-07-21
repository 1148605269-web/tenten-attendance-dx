"use client";

import { useState, type FormEvent } from "react";
import { KeyRound, Loader2, LogIn, Store, UserRound } from "lucide-react";

export function StaffLoginForm({
  storeCode,
  onSuccess
}: {
  storeCode: string;
  onSuccess?: (storeCode: string) => void;
}) {
  const [employeeId, setEmployeeId] = useState("");
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!employeeId.trim()) {
      setMessage("请输入员工编号。");
      return;
    }
    if (!/^\d{6}$/.test(pin)) {
      setMessage("请输入 6 位数字 PIN。");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/staff/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ storeCode, employeeId, pin })
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error || "登录失败，请稍后重试。");

      if (onSuccess) {
        onSuccess(storeCode);
      } else {
        const staffRoot = `/staff/${encodeURIComponent(storeCode)}/`;
        const requested = new URLSearchParams(window.location.search).get("redirectTo");
        window.location.assign(
          requested?.startsWith(staffRoot) && !requested.startsWith("//")
            ? requested
            : `${staffRoot}schedule`
        );
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "登录失败，请稍后重试。");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3">
        <p className="flex items-center gap-2 text-xs font-semibold text-orange-700">
          <Store className="h-4 w-4" aria-hidden="true" />
          店铺码 / 店舗コード
        </p>
        <p className="mt-1.5 font-mono text-lg font-black tracking-wider text-orange-950">
          {storeCode}
        </p>
      </div>

      <label className="block">
        <span className="mb-2 flex items-center gap-2 text-sm font-bold text-stone-700">
          <UserRound className="h-4 w-4 text-orange-500" aria-hidden="true" />
          员工编号 / 従業員番号
        </span>
        <input
          value={employeeId}
          onChange={(event) => setEmployeeId(event.target.value)}
          autoCapitalize="characters"
          autoComplete="username"
          className="h-12 w-full rounded-xl border border-orange-100 bg-white px-4 text-base font-semibold text-stone-900 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
          placeholder="例如 E001"
        />
      </label>

      <label className="block">
        <span className="mb-2 flex items-center gap-2 text-sm font-bold text-stone-700">
          <KeyRound className="h-4 w-4 text-orange-500" aria-hidden="true" />
          6位 PIN / 6桁PIN
        </span>
        <input
          value={pin}
          onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          maxLength={6}
          className="h-14 w-full rounded-xl border border-orange-100 bg-white px-4 text-center font-mono text-2xl font-black tracking-[0.45em] text-stone-900 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
          placeholder="••••••"
        />
      </label>

      {message && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {message}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 text-base font-black text-white shadow-[0_12px_25px_rgba(249,115,22,0.28)] transition hover:bg-orange-600 disabled:cursor-wait disabled:opacity-60"
      >
        {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <LogIn className="h-5 w-5" aria-hidden="true" />}
        {submitting ? "登录中…" : "登录 / ログイン"}
      </button>
    </form>
  );
}
