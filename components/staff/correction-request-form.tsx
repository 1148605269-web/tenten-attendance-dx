"use client";

import type { FormEvent } from "react";
import { useMemo, useState } from "react";
import { Clock3, FilePenLine, Loader2, Send } from "lucide-react";

import { addDays } from "@/lib/scheduling/time-axis";
import type { StaffCorrectionPunch } from "@/types/correction";
import type { StaffPunchAction } from "@/types/staff-attendance";

const EVENT_LABELS: Record<StaffPunchAction, string> = {
  clock_in: "上班 / 出勤",
  break_start: "休息开始 / 休憩開始",
  break_end: "休息结束 / 休憩終了",
  clock_out: "下班 / 退勤"
};

function tokyoTime(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date(value));
}

export function CorrectionRequestForm({
  today,
  punches,
  onSubmit
}: {
  today: string;
  punches: StaffCorrectionPunch[];
  onSubmit: (input: {
    workDate: string;
    eventType: StaffPunchAction;
    requestedTime: string;
    targetPunchEventId: string | null;
    reason: string;
  }) => Promise<void>;
}) {
  const [workDate, setWorkDate] = useState(today);
  const [targetId, setTargetId] = useState("new");
  const [eventType, setEventType] = useState<StaffPunchAction>("clock_in");
  const [requestedTime, setRequestedTime] = useState("09:00");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const dayPunches = useMemo(
    () => punches.filter((punch) => punch.workDate === workDate),
    [punches, workDate]
  );

  function changeTarget(value: string) {
    setTargetId(value);
    if (value === "new") return;
    const punch = punches.find((item) => item.id === value);
    if (!punch) return;
    setEventType(punch.type);
    setRequestedTime(tokyoTime(punch.occurredAt));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (reason.trim().length < 2) {
      setError("请填写补卡原因（至少 2 个字）。");
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        workDate,
        eventType,
        requestedTime,
        targetPunchEventId: targetId === "new" ? null : targetId,
        reason: reason.trim()
      });
      setReason("");
      setTargetId("new");
    } catch (reasonCaught) {
      setError(reasonCaught instanceof Error ? reasonCaught.message : "申请提交失败");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-[26px] border border-orange-100 bg-white p-5 shadow-[0_14px_35px_rgba(120,72,20,0.09)]">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-orange-100 text-orange-600">
          <FilePenLine className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-black text-stone-900">提交补卡申请</h2>
          <p className="text-xs font-semibold text-stone-400">打刻修正申請</p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <label className="col-span-2">
          <span className="mb-1.5 block text-xs font-black text-stone-600">日期 / 日付</span>
          <input
            type="date"
            value={workDate}
            min={addDays(today, -90)}
            max={today}
            onChange={(event) => {
              setWorkDate(event.target.value);
              setTargetId("new");
            }}
            required
            className="h-12 w-full rounded-xl border border-orange-100 bg-[#fffdf7] px-3 text-sm font-bold text-stone-800 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
          />
        </label>

        <label className="col-span-2">
          <span className="mb-1.5 block text-xs font-black text-stone-600">申请方式 / 修正対象</span>
          <select
            value={targetId}
            onChange={(event) => changeTarget(event.target.value)}
            className="h-12 w-full rounded-xl border border-orange-100 bg-[#fffdf7] px-3 text-sm font-bold text-stone-800 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
          >
            <option value="new">新增漏掉的打卡 / 打刻を追加</option>
            {dayPunches.map((punch) => (
              <option key={punch.id} value={punch.id}>
                修改 {EVENT_LABELS[punch.type]} {tokyoTime(punch.occurredAt)}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="mb-1.5 block text-xs font-black text-stone-600">类型 / 種類</span>
          <select
            value={eventType}
            onChange={(event) => setEventType(event.target.value as StaffPunchAction)}
            disabled={targetId !== "new"}
            className="h-12 w-full rounded-xl border border-orange-100 bg-[#fffdf7] px-2 text-xs font-bold text-stone-800 outline-none disabled:bg-stone-100 disabled:text-stone-500"
          >
            {Object.entries(EVENT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>

        <label>
          <span className="mb-1.5 block text-xs font-black text-stone-600">正确时间 / 正しい時刻</span>
          <span className="relative block">
            <Clock3 className="pointer-events-none absolute left-3 top-4 h-4 w-4 text-orange-400" aria-hidden="true" />
            <input
              type="time"
              value={requestedTime}
              onChange={(event) => setRequestedTime(event.target.value)}
              required
              className="h-12 w-full rounded-xl border border-orange-100 bg-[#fffdf7] pl-9 pr-2 font-mono text-sm font-black text-stone-800 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
            />
          </span>
        </label>

        <label className="col-span-2">
          <span className="mb-1.5 block text-xs font-black text-stone-600">原因 / 理由</span>
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value.slice(0, 300))}
            rows={3}
            required
            placeholder="例如：下班太忙忘记打卡"
            className="w-full resize-none rounded-xl border border-orange-100 bg-[#fffdf7] px-3 py-3 text-sm font-medium text-stone-800 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
          />
          <span className="mt-1 block text-right text-[10px] text-stone-400">{reason.length}/300</span>
        </label>
      </div>

      {error && <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-bold text-rose-700">{error}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-black text-white shadow-lg shadow-orange-200 hover:bg-orange-600 disabled:opacity-50"
      >
        {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Send className="h-5 w-5" aria-hidden="true" />}
        {submitting ? "提交中…" : "提交给老板 / 申請する"}
      </button>
    </form>
  );
}
