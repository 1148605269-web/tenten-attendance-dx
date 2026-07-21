"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BriefcaseBusiness,
  CheckCircle2,
  Coffee,
  Loader2,
  LogOut,
  Play,
  RefreshCw,
} from "lucide-react";

import { NetworkBadge } from "@/components/staff/network-badge";
import {
  fetchStaffPunchStatus,
  submitStaffPunch,
  type StaffPunchStatusResponse
} from "@/lib/repositories/staff-punch";
import type { StaffPunchAction } from "@/types/staff-attendance";

const ACTIONS: Array<{
  action: StaffPunchAction;
  label: string;
  Icon: typeof Play;
  enabledClass: string;
}> = [
  {
    action: "clock_in",
    label: "上班打卡 / 出勤",
    Icon: BriefcaseBusiness,
    enabledClass: "bg-emerald-500 text-white shadow-emerald-200"
  },
  {
    action: "break_start",
    label: "开始休息 / 休憩開始",
    Icon: Coffee,
    enabledClass: "bg-amber-400 text-amber-950 shadow-amber-200"
  },
  {
    action: "break_end",
    label: "结束休息 / 休憩終了",
    Icon: Play,
    enabledClass: "bg-sky-500 text-white shadow-sky-200"
  },
  {
    action: "clock_out",
    label: "下班打卡 / 退勤",
    Icon: LogOut,
    enabledClass: "bg-rose-500 text-white shadow-rose-200"
  }
];

const EVENT_LABELS: Record<StaffPunchAction, string> = {
  clock_in: "上班 / 出勤",
  break_start: "休息开始 / 休憩開始",
  break_end: "休息结束 / 休憩終了",
  clock_out: "下班 / 退勤"
};

function tokyoTime(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(new Date(value));
}

export function PunchPanel() {
  const [status, setStatus] = useState<StaffPunchStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<StaffPunchAction | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const retryIds = useRef<Partial<Record<StaffPunchAction, string>>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setStatus(await fetchStaffPunchStatus());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "打卡状态读取失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function punch(action: StaffPunchAction) {
    if (action === "clock_out" && !window.confirm("确定现在下班打卡吗？")) return;
    const requestId = retryIds.current[action] ?? crypto.randomUUID();
    retryIds.current[action] = requestId;
    setBusyAction(action);
    setError("");
    setMessage("");
    try {
      const result = await submitStaffPunch(action, requestId);
      delete retryIds.current[action];
      setStatus(result.status);
      setMessage(`服务器已记录 ${tokyoTime(result.event.occurredAt)}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "打卡失败，请安全重试。");
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <section className="rounded-[26px] border border-orange-100 bg-white/95 p-4 shadow-[0_14px_35px_rgba(120,72,20,0.09)]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-base font-black text-stone-900">手机打卡</p>
          <p className="mt-0.5 text-xs font-medium text-stone-400">タイムカード</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading || Boolean(busyAction)}
          className="grid h-10 w-10 place-items-center rounded-full bg-stone-50 text-stone-500 hover:bg-orange-50 hover:text-orange-600 disabled:opacity-50"
          aria-label="刷新打卡状态"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
        </button>
      </div>

      {loading && !status ? (
        <div className="flex h-36 items-center justify-center gap-2 text-sm font-bold text-orange-600">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          检查服务器状态…
        </div>
      ) : status ? (
        <div className="mt-4 space-y-4">
          <NetworkBadge network={status.network} />
          <div className="grid grid-cols-2 gap-2.5">
            {ACTIONS.map(({ action, label, Icon, enabledClass }) => {
              const allowed = status.allowedActions.includes(action) && status.network.matches;
              const busy = busyAction === action;
              return (
                <button
                  key={action}
                  type="button"
                  onClick={() => void punch(action)}
                  disabled={!allowed || Boolean(busyAction)}
                  className={`flex min-h-[82px] flex-col items-center justify-center gap-2 rounded-2xl px-2 text-xs font-black transition ${
                    allowed
                      ? `${enabledClass} shadow-lg active:scale-[0.98]`
                      : "border border-stone-100 bg-stone-50 text-stone-300"
                  }`}
                  aria-label={label}
                >
                  {busy ? <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" /> : <Icon className="h-6 w-6" aria-hidden="true" />}
                  {label}
                </button>
              );
            })}
          </div>

          {message && (
            <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {message}
            </p>
          )}

          {status.events.length > 0 && (
            <div className="rounded-2xl bg-[#fffaf0] px-3.5 py-3">
              <p className="text-[11px] font-black text-stone-500">今日记录 / 本日の記録</p>
              <ol className="mt-2 space-y-1.5">
                {status.events.map((event) => (
                  <li key={event.id} className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-600">{EVENT_LABELS[event.type]}</span>
                    <time className="font-mono font-black text-stone-800">{tokyoTime(event.occurredAt)}</time>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      ) : null}

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700">
          {error}
        </p>
      )}
      <p className="mt-3 text-center text-[10px] leading-4 text-stone-400">时间、员工和网络均由服务器确认；失败不会显示为成功。</p>
    </section>
  );
}
