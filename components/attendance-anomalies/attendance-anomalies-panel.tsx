"use client";

import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Coffee,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Users
} from "lucide-react";

import {
  fetchAttendanceAnomalyMonth,
  markAttendanceReviewed
} from "@/lib/repositories/attendance-anomalies";
import type {
  AttendanceAnomalyMonth,
  AttendanceAnomalyRow
} from "@/types/attendance-anomaly";
import type {
  StaffAttendanceAnomalyCode,
  StaffPunchAction
} from "@/types/staff-attendance";

const ANOMALY_LABELS: Record<
  StaffAttendanceAnomalyCode,
  { zh: string; ja: string; tone: string }
> = {
  late: { zh: "迟到", ja: "遅刻", tone: "bg-rose-100 text-rose-700" },
  early_leave: { zh: "早退", ja: "早退", tone: "bg-amber-100 text-amber-800" },
  unscheduled_work: {
    zh: "无排班出勤",
    ja: "予定外出勤",
    tone: "bg-violet-100 text-violet-700"
  },
  insufficient_break: {
    zh: "休息不足",
    ja: "休憩不足",
    tone: "bg-orange-100 text-orange-700"
  },
  missing_clock_in: {
    zh: "漏上班卡",
    ja: "出勤漏れ",
    tone: "bg-red-100 text-red-700"
  },
  missing_clock_out: {
    zh: "漏下班卡",
    ja: "退勤漏れ",
    tone: "bg-red-100 text-red-700"
  },
  missing_break_end: {
    zh: "漏休息结束",
    ja: "休憩終了漏れ",
    tone: "bg-fuchsia-100 text-fuchsia-700"
  },
  scheduled_no_attendance: {
    zh: "排班未出勤",
    ja: "予定あり未出勤",
    tone: "bg-slate-200 text-slate-700"
  }
};

const PUNCH_LABELS: Record<StaffPunchAction, { label: string; tone: string }> = {
  clock_in: { label: "上班", tone: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  break_start: { label: "休始", tone: "border-amber-200 bg-amber-50 text-amber-700" },
  break_end: { label: "休终", tone: "border-sky-200 bg-sky-50 text-sky-700" },
  clock_out: { label: "下班", tone: "border-rose-200 bg-rose-50 text-rose-700" }
};

function defaultMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function formatMinutes(minutes: number) {
  const safe = Math.max(0, minutes);
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

function punchTime(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date(value));
}

function dateLabel(value: string) {
  const date = new Date(`${value}T12:00:00.000Z`);
  const weekday = new Intl.DateTimeFormat("zh-CN", {
    weekday: "short",
    timeZone: "Asia/Tokyo"
  }).format(date);
  return `${value.slice(5).replace("-", "/")} ${weekday}`;
}

function hasAttention(row: AttendanceAnomalyRow) {
  return row.anomalyCodes.length > 0 || row.calculationStatus === "needs_review";
}

export function AttendanceAnomaliesPanel() {
  const [month, setMonth] = useState(defaultMonth);
  const [data, setData] = useState<AttendanceAnomalyMonth | null>(null);
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [anomalyFilter, setAnomalyFilter] = useState("attention");
  const [reviewFilter, setReviewFilter] = useState("all");
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    async function load() {
      setLoading(true);
      setError("");
      setMessage("");
      try {
        const result = await fetchAttendanceAnomalyMonth(month);
        if (!ignore) setData(result);
      } catch (reason) {
        if (!ignore) {
          setError(reason instanceof Error ? reason.message : "异常记录读取失败");
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    void load();
    return () => {
      ignore = true;
    };
  }, [month, reloadKey]);

  const employees = useMemo(() => {
    const unique = new Map<string, { id: string; name: string; code: string }>();
    for (const row of data?.rows ?? []) {
      unique.set(row.employeeId, {
        id: row.employeeId,
        name: row.employeeName,
        code: row.employeeCode
      });
    }
    return [...unique.values()].sort((left, right) => left.code.localeCompare(right.code));
  }, [data]);

  const filteredRows = useMemo(
    () =>
      (data?.rows ?? []).filter((row) => {
        if (employeeFilter !== "all" && row.employeeId !== employeeFilter) return false;
        if (reviewFilter !== "all" && row.reviewStatus !== reviewFilter) return false;
        if (anomalyFilter === "attention" && !hasAttention(row)) return false;
        if (anomalyFilter === "normal" && hasAttention(row)) return false;
        if (
          anomalyFilter !== "all" &&
          anomalyFilter !== "attention" &&
          anomalyFilter !== "normal" &&
          !row.anomalyCodes.includes(anomalyFilter as StaffAttendanceAnomalyCode)
        ) {
          return false;
        }
        return true;
      }),
    [anomalyFilter, data, employeeFilter, reviewFilter]
  );

  const summary = useMemo(() => {
    const rows = data?.rows ?? [];
    return {
      attention: rows.filter(hasAttention).length,
      unreviewed: rows.filter((row) => row.reviewStatus === "unreviewed").length,
      normalUnreviewed: rows.filter(
        (row) => !hasAttention(row) && row.reviewStatus === "unreviewed"
      ).length,
      reviewed: rows.filter((row) => row.reviewStatus === "reviewed").length
    };
  }, [data]);

  async function confirmRows(ids: string[], successMessage: string) {
    if (ids.length === 0 || data?.locked) return;
    setSavingIds((current) => new Set([...current, ...ids]));
    setError("");
    setMessage("");
    try {
      const count = await markAttendanceReviewed(ids);
      setData((current) =>
        current
          ? {
              ...current,
              rows: current.rows.map((row) =>
                ids.includes(row.id) ? { ...row, reviewStatus: "reviewed" } : row
              )
            }
          : current
      );
      setMessage(`${successMessage}（${count} 条）`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "确认失败，请重试");
    } finally {
      setSavingIds((current) => {
        const next = new Set(current);
        for (const id of ids) next.delete(id);
        return next;
      });
    }
  }

  const normalUnreviewedIds = (data?.rows ?? [])
    .filter((row) => !hasAttention(row) && row.reviewStatus === "unreviewed")
    .map((row) => row.id);

  return (
    <section className="space-y-5">
      <div className="grid grid-cols-4 gap-4">
        <SummaryCard
          icon={AlertTriangle}
          label="异常天数 / 異常"
          value={summary.attention}
          tone="rose"
        />
        <SummaryCard
          icon={Clock3}
          label="全部待确认 / 未確認"
          value={summary.unreviewed}
          tone="amber"
        />
        <SummaryCard
          icon={CheckCircle2}
          label="正常待确认 / 正常"
          value={summary.normalUnreviewed}
          tone="emerald"
        />
        <SummaryCard
          icon={ShieldCheck}
          label="老板已确认 / 確認済み"
          value={summary.reviewed}
          tone="sky"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <FilterField label="月份 / 対象月">
              <input
                type="month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
                className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
              />
            </FilterField>
            <FilterField label="员工 / 従業員">
              <select
                value={employeeFilter}
                onChange={(event) => setEmployeeFilter(event.target.value)}
                className="h-10 min-w-44 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
              >
                <option value="all">全部员工</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.name}（{employee.code}）
                  </option>
                ))}
              </select>
            </FilterField>
            <FilterField label="类型 / 種類">
              <select
                value={anomalyFilter}
                onChange={(event) => setAnomalyFilter(event.target.value)}
                className="h-10 min-w-44 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
              >
                <option value="attention">只看异常</option>
                <option value="all">全部记录</option>
                <option value="normal">只看正常</option>
                {Object.entries(ANOMALY_LABELS).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label.zh} / {label.ja}
                  </option>
                ))}
              </select>
            </FilterField>
            <FilterField label="确认 / 確認">
              <select
                value={reviewFilter}
                onChange={(event) => setReviewFilter(event.target.value)}
                className="h-10 min-w-36 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
              >
                <option value="all">全部状态</option>
                <option value="unreviewed">待确认</option>
                <option value="reviewed">已确认</option>
              </select>
            </FilterField>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              disabled={loading}
              className="flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
              重新计算 / 再計算
            </button>
            <button
              type="button"
              onClick={() =>
                void confirmRows(normalUnreviewedIds, "本月正常记录已全部确认")
              }
              disabled={
                data?.locked || normalUnreviewedIds.length === 0 || savingIds.size > 0
              }
              className="flex h-10 items-center gap-2 rounded-lg bg-brand-forest px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              一键确认正常记录
            </button>
          </div>
        </div>

        {data?.locked && (
          <p className="mt-4 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-800">
            这个月的工资已经确认，考勤已锁定，只能查看。/ 給与確定済み
          </p>
        )}
        {(message || error) && (
          <p
            role={error ? "alert" : "status"}
            className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
              error
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {error || message}
          </p>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-panel">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <CalendarDays className="h-4 w-4 text-brand-leaf" aria-hidden="true" />
            复核记录 / 確認一覧
          </p>
          <p className="text-xs text-slate-500">显示 {filteredRows.length} 条</p>
        </div>

        {loading ? (
          <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            正在对照排班和打卡记录…
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center text-center">
            <CheckCircle2 className="h-10 w-10 text-emerald-400" aria-hidden="true" />
            <p className="mt-3 font-semibold text-slate-700">当前筛选没有记录</p>
            <p className="mt-1 text-sm text-slate-400">可以切换到“全部记录”查看正常考勤。</p>
          </div>
        ) : (
          <div className="max-h-[720px] overflow-auto">
            <table className="w-full min-w-[1480px] border-separate border-spacing-0 text-left text-sm">
              <thead className="sticky top-0 z-20 bg-slate-100 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="sticky left-0 z-30 w-44 border-b border-r border-slate-200 bg-slate-100 px-4 py-3">员工 / 日期</th>
                  <th className="w-36 border-b border-slate-200 px-4 py-3">排班</th>
                  <th className="w-[420px] border-b border-slate-200 px-4 py-3">原始打卡 / 打刻</th>
                  <th className="w-40 border-b border-slate-200 px-4 py-3">系统工时</th>
                  <th className="w-44 border-b border-slate-200 px-4 py-3">休息</th>
                  <th className="border-b border-slate-200 px-4 py-3">异常 / 異常</th>
                  <th className="sticky right-0 z-30 w-32 border-b border-l border-slate-200 bg-slate-100 px-4 py-3 text-center">确认</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => (
                  <AttendanceReviewRow
                    key={row.id}
                    row={row}
                    locked={Boolean(data?.locked)}
                    saving={savingIds.has(row.id)}
                    onConfirm={() => void confirmRows([row.id], "记录已确认")}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

function AttendanceReviewRow({
  row,
  locked,
  saving,
  onConfirm
}: {
  row: AttendanceAnomalyRow;
  locked: boolean;
  saving: boolean;
  onConfirm: () => void;
}) {
  const attention = hasAttention(row);
  return (
    <tr className={attention ? "bg-rose-50/25" : "bg-white"}>
      <td className={`sticky left-0 z-10 border-b border-r border-slate-100 px-4 py-4 ${attention ? "bg-[#fffafa]" : "bg-white"}`}>
        <p className="whitespace-nowrap font-semibold text-slate-950">{row.employeeName}</p>
        <p className="mt-1 whitespace-nowrap text-xs text-slate-500">
          {row.employeeCode} · {dateLabel(row.workDate)}
        </p>
      </td>
      <td className="border-b border-slate-100 px-4 py-4 align-top">
        {row.scheduledStart && row.scheduledEnd ? (
          <>
            <p className="whitespace-nowrap font-mono font-semibold text-slate-800">
              {row.scheduledStart}–{row.scheduledEnd}
            </p>
            <p className="mt-1 text-xs text-slate-400">休 {row.plannedBreakMinutes} 分</p>
          </>
        ) : (
          <p className="text-slate-400">无排班 / 予定なし</p>
        )}
      </td>
      <td className="border-b border-slate-100 px-4 py-4 align-top">
        {row.punches.length > 0 ? (
          <ol className="flex flex-wrap gap-1.5" aria-label="原始打卡记录">
            {row.punches.map((punch) => {
              const label = PUNCH_LABELS[punch.type];
              return (
                <li
                  key={punch.id}
                  className={`whitespace-nowrap rounded-md border px-2 py-1 font-mono text-xs font-semibold ${label.tone}`}
                >
                  {label.label} {punchTime(punch.occurredAt)}
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="text-xs font-medium text-slate-400">没有打卡 / 打刻なし</p>
        )}
      </td>
      <td className="border-b border-slate-100 px-4 py-4 align-top">
        <p className="font-mono text-base font-bold text-slate-950">
          {formatMinutes(row.actualWorkMinutes)}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          计薪 {formatMinutes(row.payableWorkMinutes)}
          {row.manualAdjusted ? " · 已调整" : ""}
        </p>
      </td>
      <td className="border-b border-slate-100 px-4 py-4 align-top">
        <p className="flex items-center gap-1.5 font-semibold text-slate-700">
          <Coffee className="h-4 w-4 text-amber-500" aria-hidden="true" />
          实际 {row.actualBreakMinutes} 分
        </p>
        <p className="mt-1 text-xs text-slate-400">
          来源：{row.attendanceSource === "staff" ? "员工打卡" : row.attendanceSource === "manual" ? "手工录入" : "混合"}
        </p>
      </td>
      <td className="border-b border-slate-100 px-4 py-4 align-top">
        {row.anomalyCodes.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {row.anomalyCodes.map((code) => {
              const label = ANOMALY_LABELS[code];
              return (
                <span key={code} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${label.tone}`}>
                  {label.zh} / {label.ja}
                </span>
              );
            })}
          </div>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            正常
          </span>
        )}
        {row.memo && <p className="mt-2 max-w-sm text-xs text-slate-500">备注：{row.memo}</p>}
      </td>
      <td className={`sticky right-0 z-10 border-b border-l border-slate-100 px-3 py-4 text-center ${attention ? "bg-[#fffafa]" : "bg-white"}`}>
        {row.reviewStatus === "reviewed" ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            已确认
          </span>
        ) : (
          <button
            type="button"
            onClick={onConfirm}
            disabled={locked || saving}
            aria-label={`确认此记录：${row.employeeName} ${row.workDate}`}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-forest px-3 text-xs font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            确认
          </button>
        )}
      </td>
    </tr>
  );
}

function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label>
      <span className="mb-1.5 block text-xs font-semibold text-slate-500">{label}</span>
      {children}
    </label>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  tone
}: {
  icon: typeof Users;
  label: string;
  value: number;
  tone: "rose" | "amber" | "emerald" | "sky";
}) {
  const tones = {
    rose: "bg-rose-50 text-rose-600 ring-rose-100",
    amber: "bg-amber-50 text-amber-600 ring-amber-100",
    emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    sky: "bg-sky-50 text-sky-600 ring-sky-100"
  };
  return (
    <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <span className={`grid h-11 w-11 place-items-center rounded-xl ring-1 ${tones[tone]}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div>
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-bold text-slate-950">{value}</p>
      </div>
    </div>
  );
}
