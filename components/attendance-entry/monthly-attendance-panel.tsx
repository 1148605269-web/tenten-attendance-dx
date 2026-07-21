"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock3,
  Plus,
  Save,
  ShieldCheck,
  TriangleAlert,
  Users
} from "lucide-react";

import { PayableAdjustmentHistory } from "@/components/attendance-entry/payable-adjustment-history";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { useEmployees } from "@/hooks/use-employees";
import { calculateActualWorkMinutes } from "@/lib/attendance/calculate-day";
import { formatDuration, formatMonthLabel } from "@/lib/attendance/time";
import {
  fetchAttendanceMonthMeta,
  fetchMonthlyAttendance,
  saveAttendanceDay
} from "@/lib/repositories/monthly-attendance";
import {
  confirmNormalPayableWork,
  reviewPayableWorkDay
} from "@/lib/repositories/payable-adjustments";
import {
  canReviewPayableWork,
  payableQuarterHourSuggestions
} from "@/lib/staff-attendance/payable-review";
import type { MonthlyAttendanceDay } from "@/types/monthly-attendance";

const ANOMALY_LABELS: Record<string, string> = {
  late: "迟到",
  early_leave: "早退",
  unscheduled_work: "无排班",
  insufficient_break: "休息不足",
  missing_clock_in: "漏上班卡",
  missing_clock_out: "漏下班卡",
  missing_break_end: "漏休息结束",
  scheduled_no_attendance: "排班未出勤"
};

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function isStaffCalculated(day: MonthlyAttendanceDay) {
  return day.attendanceSource === "staff" || day.attendanceSource === "mixed";
}

function normalizeForStatus(
  day: MonthlyAttendanceDay,
  status: MonthlyAttendanceDay["status"]
) {
  if (status === "worked") {
    return {
      ...day,
      status,
      segments:
        day.segments.length > 0
          ? day.segments
          : [{ position: 0, clockIn: "", clockOut: "" }]
    };
  }
  return {
    ...day,
    status,
    breakMinutes: 0,
    actualWorkMinutes: 0,
    payableWorkMinutes: 0,
    manualAdjusted: false,
    segments: []
  };
}

export function MonthlyAttendancePanel() {
  const { employees, isLoading: employeesLoading, error: employeesError } =
    useEmployees(false);
  const [month, setMonth] = useState(currentMonth());
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [days, setDays] = useState<MonthlyAttendanceDay[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingDate, setSavingDate] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [daysInMonth, setDaysInMonth] = useState(0);
  const [locked, setLocked] = useState(false);
  const [adjustmentReasons, setAdjustmentReasons] = useState<Record<string, string>>({});
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!selectedEmployeeId && employees.length > 0) {
      setSelectedEmployeeId(employees[0].id);
    }
  }, [employees, selectedEmployeeId]);

  useEffect(() => {
    let active = true;
    fetchAttendanceMonthMeta(employees.map((employee) => employee.id), month)
      .then((meta) => {
        if (!active) return;
        setProgress(meta.progress);
        setDaysInMonth(meta.daysInMonth);
        setLocked(meta.locked);
      })
      .catch((caught) => {
        if (active) {
          setIsError(true);
          setMessage(
            caught instanceof Error
              ? caught.message
              : "月份状态读取失败 / 月状態を読み込めませんでした"
          );
        }
      });
    return () => {
      active = false;
    };
  }, [employees, month, reloadKey]);

  useEffect(() => {
    if (!selectedEmployeeId) {
      setDays([]);
      return;
    }
    let active = true;
    setLoading(true);
    fetchMonthlyAttendance(selectedEmployeeId, month)
      .then((result) => {
        if (!active) return;
        setDays(result);
        setAdjustmentReasons({});
        setMessage("");
        setIsError(false);
      })
      .catch((caught) => {
        if (active) {
          setIsError(true);
          setMessage(
            caught instanceof Error
              ? caught.message
              : "考勤读取失败 / 勤怠を読み込めませんでした"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month, reloadKey, selectedEmployeeId]);

  const summary = useMemo(
    () =>
      days.reduce(
        (total, day) => {
          total.actual += day.actualWorkMinutes;
          total.payable += day.payableWorkMinutes;
          if (day.status !== "pending") total.completed += 1;
          if (day.payableReviewStatus === "unreviewed" && day.status !== "pending") {
            total.payablePending += 1;
          }
          return total;
        },
        { actual: 0, payable: 0, completed: 0, payablePending: 0 }
      ),
    [days]
  );

  const normalBatchIds = days
    .filter(
      (day) =>
        day.id &&
        isStaffCalculated(day) &&
        day.status !== "pending" &&
        day.calculationStatus === "ready" &&
        (day.anomalyCodes?.length ?? 0) === 0 &&
        day.payableReviewStatus === "unreviewed"
    )
    .map((day) => day.id!);

  function updateDay(
    index: number,
    updater: (day: MonthlyAttendanceDay) => MonthlyAttendanceDay
  ) {
    setDays((current) =>
      current.map((day, dayIndex) => {
        if (dayIndex !== index) return day;
        const next = updater(day);
        if (next.status !== "worked" || isStaffCalculated(next)) return next;
        const actual = calculateActualWorkMinutes(next.segments, next.breakMinutes);
        return {
          ...next,
          actualWorkMinutes: actual,
          payableWorkMinutes: next.manualAdjusted
            ? next.payableWorkMinutes
            : actual
        };
      })
    );
  }

  async function handleSave(index: number) {
    const day = days[index];
    setSavingDate(day.date);
    setIsError(false);
    try {
      if (isStaffCalculated(day)) {
        if (!day.id) throw new Error("员工打卡记录尚未生成，请先重新计算。");
        const reason = adjustmentReasons[day.date]?.trim() ?? "";
        if (day.payableWorkMinutes !== day.actualWorkMinutes && reason.length < 2) {
          throw new Error("计薪工时与实际工时不同时，请填写调整原因。");
        }
        const reviewed = await reviewPayableWorkDay({
          attendanceDayId: day.id,
          newMinutes: day.payableWorkMinutes,
          reason
        });
        setDays((current) =>
          current.map((item, itemIndex) =>
            itemIndex === index ? { ...item, ...reviewed } : item
          )
        );
        setMessage(`${day.date} 计薪工时已确认 / 給与時間を確認しました`);
      } else {
        const saved = await saveAttendanceDay(selectedEmployeeId, day);
        setDays((current) =>
          current.map((item, itemIndex) => (itemIndex === index ? saved : item))
        );
        if (!day.id && day.status !== "pending") {
          setProgress((current) => ({
            ...current,
            [selectedEmployeeId]: (current[selectedEmployeeId] ?? 0) + 1
          }));
        }
        setMessage(`${day.date} 已保存并确认 / 保存しました`);
      }
    } catch (caught) {
      setIsError(true);
      setMessage(caught instanceof Error ? caught.message : "保存失败 / 保存できませんでした");
    } finally {
      setSavingDate("");
    }
  }

  async function handleBatchConfirm() {
    if (normalBatchIds.length === 0) return;
    setSavingDate("batch");
    setIsError(false);
    try {
      const count = await confirmNormalPayableWork(normalBatchIds);
      setMessage(`已按实际工时确认 ${count} 个正常日期。/ 一括確認しました`);
      setReloadKey((value) => value + 1);
    } catch (caught) {
      setIsError(true);
      setMessage(caught instanceof Error ? caught.message : "批量确认失败");
    } finally {
      setSavingDate("");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <label className="w-56">
          <span className="mb-1 block text-xs font-medium text-slate-600">月份 / 対象月</span>
          <Input type="month" value={month} onChange={(event) => event.target.value && setMonth(event.target.value)} />
        </label>
        <div className="grid grid-cols-4 gap-6 text-center text-sm">
          <div><span className="block text-xs text-slate-500">完成 / 完了</span><strong>{summary.completed}/{days.length || 0}</strong></div>
          <div><span className="block text-xs text-slate-500">实际 / 実働</span><strong>{formatDuration(summary.actual)}</strong></div>
          <div><span className="block text-xs text-slate-500">计薪 / 給与計算</span><strong>{formatDuration(summary.payable)}</strong></div>
          <div><span className="block text-xs text-slate-500">计薪待确认</span><strong className={summary.payablePending ? "text-amber-600" : "text-emerald-700"}>{summary.payablePending}</strong></div>
        </div>
        <Button type="button" onClick={() => void handleBatchConfirm()} disabled={locked || savingDate === "batch" || normalBatchIds.length === 0}>
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          正常日期按实际确认（{normalBatchIds.length}）
        </Button>
      </div>

      {(message || employeesError) && (
        <div role={isError || employeesError ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${isError || employeesError ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
          {message || employeesError}
        </div>
      )}
      {locked && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          本月工资已确认，考勤为只读。请先到工资页面解锁。 / この月の給与は確定済みです。
        </div>
      )}

      <div className="grid grid-cols-[210px_minmax(0,1fr)] gap-4">
        <aside className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-3">
            <Users className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            <div><strong className="block text-sm">员工进度 / 従業員</strong><span className="text-xs text-slate-500">{formatMonthLabel(month)}</span></div>
          </div>
          <div className="space-y-1">
            {employeesLoading ? <p className="p-2 text-sm text-slate-500">读取中...</p> : employees.map((employee) => (
              <button key={employee.id} type="button" onClick={() => setSelectedEmployeeId(employee.id)} className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition ${selectedEmployeeId === employee.id ? "bg-emerald-700 text-white" : "hover:bg-slate-100"}`}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate whitespace-nowrap font-medium" title={employee.name}>{employee.name}</span>
                  <span className="block truncate whitespace-nowrap text-xs opacity-70" title={employee.employeeId}>{employee.employeeId}</span>
                </span>
                <span className="ml-2 flex shrink-0 items-center gap-1 text-xs">{progress[employee.id] ?? 0}/{daysInMonth}{(progress[employee.id] ?? 0) === daysInMonth && daysInMonth > 0 ? <Check className="h-4 w-4" aria-hidden="true" /> : null}</span>
              </button>
            ))}
          </div>
        </aside>

        <fieldset disabled={locked} className="min-w-0 border-0 p-0">
          <section className={`overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm ${locked ? "opacity-70" : ""}`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1580px] table-fixed text-sm">
                <colgroup>
                  <col className="w-20" /><col className="w-36" /><col className="w-36" /><col className="w-72" />
                  <col className="w-28" /><col className="w-24" /><col className="w-44" /><col className="w-72" />
                  <col className="w-48" /><col className="w-16" /><col className="w-44" /><col className="w-28" />
                </colgroup>
                <thead className="bg-slate-50 text-xs text-slate-600">
                  <tr><th className="p-3 text-left">日期</th><th className="p-3 text-left">来源 / 状态</th><th className="p-3 text-left">区分</th><th className="p-3 text-left">排班 / 实际时段</th><th className="p-3 text-left">休息</th><th className="p-3 text-left">实际工时</th><th className="p-3 text-left">15分钟建议</th><th className="p-3 text-left">计薪工时 / 原因</th><th className="p-3 text-left">异常 / 确认</th><th className="p-3 text-left">补录</th><th className="p-3 text-left">备注</th><th className="sticky right-0 z-10 bg-slate-50 p-3 text-center shadow-[-6px_0_10px_-8px_rgba(15,23,42,0.45)]">操作</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? <tr><td colSpan={12} className="p-10 text-center text-slate-500">读取中 / 読み込み中...</td></tr> : days.map((day, index) => {
                    const staff = isStaffCalculated(day);
                    const suggestions = payableQuarterHourSuggestions(day.actualWorkMinutes);
                    const canReviewPayable = canReviewPayableWork({
                      calculationStatus: day.calculationStatus ?? "not_started",
                      anomalyCount: day.anomalyCodes?.length ?? 0,
                      anomalyReviewStatus: day.reviewStatus ?? "unreviewed"
                    });
                    return (
                      <tr key={day.date} className={day.status === "pending" ? "bg-amber-50/40" : ""}>
                        <td className="whitespace-nowrap p-3 font-medium">{Number(day.date.slice(-2))}日</td>
                        <td className="p-2"><SourceStatus day={day} /></td>
                        <td className="p-2"><Select aria-label={`${day.date} 出勤区分`} value={day.status} disabled={staff} onChange={(event) => updateDay(index, (current) => normalizeForStatus(current, event.target.value as MonthlyAttendanceDay["status"]))}><option value="pending">未填写 / 未入力</option><option value="worked">出勤 / 出勤</option><option value="rest">休息日 / 休日</option><option value="absent">缺勤 / 欠勤</option></Select></td>
                        <td className="p-2"><WorkSegments day={day} readOnly={staff} onChange={(segments) => updateDay(index, (current) => ({ ...current, segments }))} /></td>
                        <td className="p-2">{day.status === "worked" ? staff ? <div className="text-xs"><strong className="block text-slate-800">实际 {day.actualBreakMinutes ?? day.breakMinutes}分</strong><span className="text-slate-400">排班 {day.plannedBreakMinutes ?? 0}分</span></div> : <Input aria-label={`${day.date} 休息分钟`} className="w-20" type="number" min="0" value={day.breakMinutes} onChange={(event) => updateDay(index, (current) => ({ ...current, breakMinutes: Number(event.target.value) }))} /> : "—"}</td>
                        <td className="p-3 font-mono font-semibold">{formatDuration(day.actualWorkMinutes)}</td>
                        <td className="p-2">{staff && day.status === "worked" ? <div className="flex gap-1"><SuggestionButton label="向下" minutes={suggestions.down} onClick={() => updateDay(index, (current) => ({ ...current, payableWorkMinutes: suggestions.down, manualAdjusted: suggestions.down !== current.actualWorkMinutes }))} /><SuggestionButton label="向上" minutes={suggestions.up} onClick={() => updateDay(index, (current) => ({ ...current, payableWorkMinutes: suggestions.up, manualAdjusted: suggestions.up !== current.actualWorkMinutes }))} /></div> : "—"}</td>
                        <td className="p-2">{day.status === "worked" ? <div className="space-y-1.5"><Input aria-label={`${day.date} 计薪工时`} className="w-24 font-mono" type="time" value={formatDuration(day.payableWorkMinutes).padStart(5, "0")} disabled={staff && !canReviewPayable} onChange={(event) => { const [hours, minutes] = event.target.value.split(":").map(Number); updateDay(index, (current) => ({ ...current, payableWorkMinutes: hours * 60 + minutes, manualAdjusted: hours * 60 + minutes !== current.actualWorkMinutes })); }} />{staff && <Input aria-label={`${day.date} 计薪调整原因`} value={adjustmentReasons[day.date] ?? ""} onChange={(event) => setAdjustmentReasons((current) => ({ ...current, [day.date]: event.target.value }))} placeholder={day.payableWorkMinutes === day.actualWorkMinutes ? "原因可选" : "调整原因（必填）"} />}{day.id && <PayableAdjustmentHistory attendanceDayId={day.id} />}</div> : "—"}</td>
                        <td className="p-2"><ReviewStatus day={day} /></td>
                        <td className="p-2 text-center">{day.status === "worked" && !staff ? <input aria-label={`${day.date} 手写补录`} type="checkbox" checked={day.handwrittenCorrection} onChange={(event) => updateDay(index, (current) => ({ ...current, handwrittenCorrection: event.target.checked }))} /> : "—"}</td>
                        <td className="p-2"><Input aria-label={`${day.date} 备注`} value={day.memo} disabled={staff} onChange={(event) => updateDay(index, (current) => ({ ...current, memo: event.target.value }))} placeholder="可选 / 任意" /></td>
                        <td className={`sticky right-0 z-[1] p-2 shadow-[-6px_0_10px_-8px_rgba(15,23,42,0.45)] ${day.status === "pending" ? "bg-amber-50" : "bg-white"}`}><Button className="w-full whitespace-nowrap" type="button" size="sm" variant={staff ? "primary" : "secondary"} disabled={locked || savingDate === day.date || day.status === "pending" || (staff && !canReviewPayable)} onClick={() => void handleSave(index)}>{staff ? <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Save className="h-4 w-4 shrink-0" aria-hidden="true" />}{staff ? "确认" : "保存"}</Button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </fieldset>
      </div>
    </div>
  );
}

function SourceStatus({ day }: { day: MonthlyAttendanceDay }) {
  const source = day.attendanceSource === "staff" ? "员工打卡" : day.attendanceSource === "mixed" ? "打卡+调整" : "手工录入";
  const tone = day.calculationStatus === "needs_review" ? "bg-rose-100 text-rose-700" : day.calculationStatus === "in_progress" ? "bg-sky-100 text-sky-700" : "bg-emerald-100 text-emerald-700";
  return <div><span className="whitespace-nowrap text-xs font-semibold text-slate-700">{source}</span><span className={`mt-1 block w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold ${tone}`}>{day.calculationStatus === "needs_review" ? "需处理" : day.calculationStatus === "in_progress" ? "打卡中" : day.status === "pending" ? "未开始" : "已计算"}</span></div>;
}

function WorkSegments({ day, readOnly, onChange }: { day: MonthlyAttendanceDay; readOnly: boolean; onChange: (segments: MonthlyAttendanceDay["segments"]) => void }) {
  if (day.status !== "worked") return <span className="text-slate-400">—</span>;
  return <div className="space-y-1.5">{day.scheduledStart && day.scheduledEnd && <p className="text-[10px] text-slate-400">排班 {day.scheduledStart}–{day.scheduledEnd}</p>}{day.segments.map((segment, segmentIndex) => readOnly ? <p key={segment.id ?? segmentIndex} className="font-mono text-xs font-semibold text-slate-800">实际 {segment.clockIn}–{segment.clockOut}</p> : <div key={segment.id ?? segmentIndex} className="flex items-center gap-1"><Input aria-label={`${day.date} 第${segmentIndex + 1}段上班时间`} type="time" value={segment.clockIn} onChange={(event) => onChange(day.segments.map((item, itemIndex) => itemIndex === segmentIndex ? { ...item, clockIn: event.target.value } : item))} /><span>–</span><Input aria-label={`${day.date} 第${segmentIndex + 1}段下班时间`} type="time" value={segment.clockOut} onChange={(event) => onChange(day.segments.map((item, itemIndex) => itemIndex === segmentIndex ? { ...item, clockOut: event.target.value } : item))} />{segmentIndex > 0 && <button type="button" aria-label={`${day.date} 删除第${segmentIndex + 1}时段`} className="px-1 text-rose-600" onClick={() => onChange(day.segments.filter((_, itemIndex) => itemIndex !== segmentIndex))}>×</button>}</div>)}{!readOnly && <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700" onClick={() => onChange([...day.segments, { position: day.segments.length, clockIn: "", clockOut: "" }])}><Plus className="h-3 w-3" aria-hidden="true" />增加时段</button>}</div>;
}

function SuggestionButton({ label, minutes, onClick }: { label: string; minutes: number; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-left text-[10px] font-semibold text-orange-700 hover:bg-orange-100"><span className="block">{label}</span><strong className="font-mono text-xs">{formatDuration(minutes)}</strong></button>;
}

function ReviewStatus({ day }: { day: MonthlyAttendanceDay }) {
  const anomalies = day.anomalyCodes ?? [];
  return <div className="space-y-1.5">{anomalies.length > 0 ? <div className="flex flex-wrap gap-1">{anomalies.map((code) => <span key={code} className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">{ANOMALY_LABELS[code] ?? code}</span>)}</div> : day.status !== "pending" ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />正常</span> : null}<p className={`flex items-center gap-1 text-[10px] font-semibold ${day.payableReviewStatus === "reviewed" ? "text-emerald-700" : "text-amber-600"}`}>{day.payableReviewStatus === "reviewed" ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />}计薪{day.payableReviewStatus === "reviewed" ? "已确认" : "待确认"}</p>{day.calculationStatus === "needs_review" && <p className="flex items-center gap-1 text-[10px] font-semibold text-rose-600"><TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />先处理漏卡/异常</p>}</div>;
}
