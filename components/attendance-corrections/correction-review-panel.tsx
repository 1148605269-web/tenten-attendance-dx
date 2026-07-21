"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  FileCheck2,
  History,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle
} from "lucide-react";

import {
  fetchOwnerCorrections,
  reviewCorrectionRequest
} from "@/lib/repositories/corrections";
import type { OwnerCorrectionRow, OwnerCorrectionsData } from "@/types/correction";
import type { StaffPunchAction } from "@/types/staff-attendance";

const EVENT_LABELS: Record<StaffPunchAction, string> = {
  clock_in: "上班 / 出勤",
  break_start: "休息开始 / 休憩開始",
  break_end: "休息结束 / 休憩終了",
  clock_out: "下班 / 退勤"
};

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function time(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date(value));
}

export function CorrectionReviewPanel() {
  const [month, setMonth] = useState(currentMonth);
  const [statusFilter, setStatusFilter] = useState("pending");
  const [data, setData] = useState<OwnerCorrectionsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await fetchOwnerCorrections(month));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "补卡申请读取失败");
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const summary = useMemo(() => ({
    pending: data?.rows.filter((row) => row.status === "pending").length ?? 0,
    approved: data?.rows.filter((row) => row.status === "approved").length ?? 0,
    rejected: data?.rows.filter((row) => row.status === "rejected").length ?? 0
  }), [data]);
  const rows = (data?.rows ?? []).filter(
    (row) => statusFilter === "all" || row.status === statusFilter
  );

  return (
    <section className="space-y-5">
      <div className="grid grid-cols-3 gap-4">
        <Summary icon={Clock3} label="待审核 / 審査待ち" value={summary.pending} tone="amber" />
        <Summary icon={CheckCircle2} label="已批准 / 承認済み" value={summary.approved} tone="emerald" />
        <Summary icon={XCircle} label="未批准 / 却下" value={summary.rejected} tone="rose" />
      </div>

      <div className="flex items-end justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-end gap-3">
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-500">月份 / 対象月</span>
            <input type="month" value={month} onChange={(event) => event.target.value && setMonth(event.target.value)} className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold" />
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-500">状态 / 状態</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-10 min-w-40 rounded-lg border border-slate-300 bg-white px-3 text-sm">
              <option value="pending">只看待审核</option>
              <option value="all">全部申请</option>
              <option value="approved">已批准</option>
              <option value="rejected">未批准</option>
            </select>
          </label>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading} className="flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          刷新 / 更新
        </button>
      </div>

      {(message || error) && (
        <p role={error ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${error ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
          {error || message}
        </p>
      )}

      {loading ? (
        <div className="flex h-64 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          正在读取补卡申请…
        </div>
      ) : rows.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-slate-200 bg-white text-center">
          <FileCheck2 className="h-10 w-10 text-emerald-400" aria-hidden="true" />
          <p className="mt-3 font-semibold text-slate-700">当前没有需要处理的申请</p>
          <p className="mt-1 text-sm text-slate-400">员工提交后会显示在这里。</p>
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map((row) => (
            <CorrectionReviewCard
              key={row.id}
              row={row}
              onReviewed={async (input) => {
                setError("");
                setMessage("");
                try {
                  await reviewCorrectionRequest({ requestId: row.id, ...input });
                  setMessage(input.decision === "approved" ? "补卡已批准并重新计算考勤。" : "补卡申请已拒绝，原始考勤没有改变。");
                  await refresh();
                } catch (reason) {
                  const caught = reason instanceof Error ? reason : new Error("审核失败");
                  setError(caught.message);
                  throw caught;
                }
              }}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function CorrectionReviewCard({
  row,
  onReviewed
}: {
  row: OwnerCorrectionRow;
  onReviewed: (input: {
    decision: "approved" | "rejected";
    effectiveTime: string | null;
    reviewNote: string;
  }) => Promise<void>;
}) {
  const [effectiveTime, setEffectiveTime] = useState(() => time(row.requestedAt));
  const [reviewNote, setReviewNote] = useState("");
  const [busy, setBusy] = useState<"approved" | "rejected" | null>(null);

  async function review(decision: "approved" | "rejected") {
    if (decision === "rejected" && reviewNote.trim().length < 2) return;
    setBusy(decision);
    try {
      await onReviewed({
        decision,
        effectiveTime: decision === "approved" ? effectiveTime : null,
        reviewNote: reviewNote.trim()
      });
    } catch {
      // The parent displays the API error above the review list.
    } finally {
      setBusy(null);
    }
  }

  const statusTone = row.status === "approved"
    ? "bg-emerald-100 text-emerald-700"
    : row.status === "rejected"
      ? "bg-rose-100 text-rose-700"
      : "bg-amber-100 text-amber-700";
  return (
    <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-panel">
      <header className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-50 px-5 py-4">
        <div>
          <h2 className="text-base font-bold text-slate-950">{row.employeeName} <span className="ml-2 text-xs font-normal text-slate-400">{row.employeeCode}</span></h2>
          <p className="mt-1 text-sm text-slate-500">{row.workDate} · 排班 {row.scheduledStart && row.scheduledEnd ? `${row.scheduledStart}–${row.scheduledEnd}` : "无排班"}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusTone}`}>
          {row.status === "pending" ? "待审核 / 審査待ち" : row.status === "approved" ? "已批准 / 承認済み" : "未批准 / 却下"}
        </span>
      </header>

      <div className="grid grid-cols-[1fr_1fr_0.9fr] gap-5 p-5">
        <Timeline title="不可变原始打卡 / 元の打刻" events={row.rawPunches} raw />
        <Timeline title="当前有效时间线 / 有効時刻" events={row.effectiveEvents} />
        <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">
          <p className="text-xs font-semibold text-orange-700">员工申请 / 申請内容</p>
          <p className="mt-2 text-base font-bold text-slate-950">{EVENT_LABELS[row.requestedEventType]} <span className="font-mono text-orange-700">{time(row.requestedAt)}</span></p>
          <p className="mt-2 text-sm leading-6 text-slate-600">{row.reason}</p>
          <p className="mt-2 text-xs text-slate-400">{row.targetPunchEventId ? "修改已有打卡" : "新增漏卡"}</p>
        </div>
      </div>

      {row.status === "pending" ? (
        <div className="flex items-end gap-3 border-t border-slate-100 bg-white px-5 py-4">
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-500">老板最终采用时间 / 採用時刻</span>
            <input type="time" value={effectiveTime} onChange={(event) => setEffectiveTime(event.target.value)} className="h-10 w-36 rounded-lg border border-slate-300 px-3 font-mono text-sm font-bold" />
          </label>
          <label className="min-w-0 flex-1">
            <span className="mb-1.5 block text-xs font-semibold text-slate-500">审核备注（拒绝时必填）/ 確認メモ</span>
            <input value={reviewNote} onChange={(event) => setReviewNote(event.target.value.slice(0, 300))} placeholder="例如：采用纸卡上记录的时间" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />
          </label>
          <button type="button" onClick={() => void review("rejected")} disabled={Boolean(busy) || reviewNote.trim().length < 2} className="flex h-10 items-center gap-2 rounded-lg border border-rose-300 bg-white px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40">
            {busy === "rejected" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <XCircle className="h-4 w-4" aria-hidden="true" />}
            不批准 / 却下
          </button>
          <button type="button" onClick={() => void review("approved")} disabled={Boolean(busy) || !effectiveTime} className="flex h-10 items-center gap-2 rounded-lg bg-brand-forest px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-40">
            {busy === "approved" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
            批准并重算 / 承認
          </button>
        </div>
      ) : (
        <div className="border-t border-slate-100 px-5 py-4 text-sm text-slate-600">
          {row.status === "approved" && <span>老板采用时间：<strong className="font-mono">{row.ownerEffectiveAt ? time(row.ownerEffectiveAt) : "—"}</strong></span>}
          {row.reviewNote && <span className="ml-5">备注：{row.reviewNote}</span>}
        </div>
      )}
    </article>
  );
}

function Timeline({ title, events, raw = false }: { title: string; events: OwnerCorrectionRow["rawPunches"]; raw?: boolean }) {
  return (
    <div>
      <p className="flex items-center gap-2 text-xs font-semibold text-slate-500">
        {raw ? <History className="h-4 w-4" aria-hidden="true" /> : <Clock3 className="h-4 w-4" aria-hidden="true" />}
        {title}
      </p>
      {events.length === 0 ? <p className="mt-3 text-sm text-slate-400">没有记录</p> : (
        <ol className="mt-3 flex flex-wrap gap-2">
          {events.map((event) => (
            <li key={event.id} className={`rounded-lg border px-2.5 py-2 text-xs ${event.source === "adjustment" ? "border-orange-200 bg-orange-50 text-orange-700" : "border-slate-200 bg-slate-50 text-slate-700"}`}>
              <span className="font-semibold">{EVENT_LABELS[event.type]}</span>
              <strong className="ml-2 font-mono">{time(event.occurredAt)}</strong>
              {event.source === "adjustment" && <span className="ml-1 text-[10px]">已调整</span>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Summary({ icon: Icon, label, value, tone }: { icon: typeof Clock3; label: string; value: number; tone: "amber" | "emerald" | "rose" }) {
  const tones = { amber: "bg-amber-50 text-amber-600", emerald: "bg-emerald-50 text-emerald-600", rose: "bg-rose-50 text-rose-600" };
  return (
    <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <span className={`grid h-11 w-11 place-items-center rounded-xl ${tones[tone]}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <div><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold text-slate-950">{value}</p></div>
    </div>
  );
}
