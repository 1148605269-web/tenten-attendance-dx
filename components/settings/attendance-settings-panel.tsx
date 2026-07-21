"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Loader2, Router, ShieldCheck, Wifi, WifiOff } from "lucide-react";

type NetworkState = {
  currentIp: string | null;
  configuredIp: string | null;
  configured: boolean;
  matches: boolean;
  updatedAt: string | null;
};

export function AttendanceSettingsPanel() {
  const [state, setState] = useState<NetworkState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/owner/attendance-network", {
        cache: "no-store"
      });
      const body = (await response.json()) as NetworkState & { error?: string };
      if (!response.ok) throw new Error(body.error || "网络状态读取失败");
      setState(body);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "网络状态读取失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveCurrentNetwork() {
    if (!window.confirm("确定把老板当前连接的网络设为店内打卡网络吗？")) return;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/owner/attendance-network", {
        method: "POST"
      });
      const body = (await response.json()) as NetworkState & { error?: string };
      if (!response.ok) throw new Error(body.error || "店内网络保存失败");
      setState(body);
      setMessage("当前网络已保存为店内打卡网络。/ 店内ネットワークを保存しました");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "店内网络保存失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mb-6 overflow-hidden rounded-xl border border-emerald-200 bg-white shadow-panel">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-100 bg-gradient-to-r from-emerald-50 to-lime-50 px-6 py-5">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-forest text-white shadow-sm">
            <Router className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-950">店内 WiFi 打卡 / 店内ネットワーク</h2>
            <p className="mt-1 text-sm text-slate-500">老板必须连接店内 WiFi 后保存；员工只有同一公网 IP 才能打卡。</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void saveCurrentNetwork()}
          disabled={loading || saving || !state?.currentIp}
          className="flex h-11 items-center gap-2 rounded-lg bg-brand-forest px-5 text-sm font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
          保存当前网络 / 現在の回線を保存
        </button>
      </div>

      <div className="p-6">
        {loading ? (
          <div className="flex h-24 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            正在检查网络…
          </div>
        ) : state ? (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-4">
              <p className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <Wifi className="h-4 w-4" aria-hidden="true" />
                老板当前网络 / 現在のIP
              </p>
              <p className="mt-2 font-mono text-base font-bold text-slate-900">{state.currentIp ?? "无法识别"}</p>
            </div>
            <div className={`rounded-xl border px-4 py-4 ${state.matches ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
              <p className={`flex items-center gap-2 text-xs font-semibold ${state.matches ? "text-emerald-700" : "text-amber-700"}`}>
                {state.matches ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <WifiOff className="h-4 w-4" aria-hidden="true" />}
                已保存店内网络 / 保存済みIP
              </p>
              <p className="mt-2 font-mono text-base font-bold text-slate-900">{state.configuredIp ?? "尚未设置"}</p>
              <p className="mt-1 text-xs text-slate-500">{state.matches ? "当前网络与店内设置一致。" : state.configured ? "当前网络与已保存网络不同。" : "请在店内 WiFi 下点击保存。"}</p>
            </div>
          </div>
        ) : null}

        {(message || error) && (
          <p role={error ? "alert" : "status"} className={`mt-4 rounded-lg border px-4 py-3 text-sm ${error ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
            {error || message}
          </p>
        )}
        <p className="mt-4 text-xs leading-5 text-slate-500">家用或店铺路由器重启后公网 IP 可能变化；员工都无法打卡时，老板回到这里重新保存一次即可。</p>
      </div>
    </section>
  );
}
