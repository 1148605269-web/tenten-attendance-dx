"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Plus, Save, Users } from "lucide-react";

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
import type { MonthlyAttendanceDay } from "@/types/monthly-attendance";

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function normalizeForStatus(day: MonthlyAttendanceDay, status: MonthlyAttendanceDay["status"]) {
  if (status === "worked") {
    return {
      ...day,
      status,
      segments: day.segments.length ? day.segments : [{ position: 0, clockIn: "", clockOut: "" }]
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
  const { employees, isLoading: employeesLoading, error: employeesError } = useEmployees(false);
  const [month, setMonth] = useState(currentMonth());
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [days, setDays] = useState<MonthlyAttendanceDay[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingDate, setSavingDate] = useState("");
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [daysInMonth, setDaysInMonth] = useState(0);
  const [locked, setLocked] = useState(false);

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
        if (active) setMessage(caught instanceof Error ? caught.message : "月份状态读取失败 / 月状態を読み込めませんでした");
      });
    return () => {
      active = false;
    };
  }, [employees, month]);

  useEffect(() => {
    if (!selectedEmployeeId) {
      setDays([]);
      return;
    }

    let active = true;
    setLoading(true);
    fetchMonthlyAttendance(selectedEmployeeId, month)
      .then((result) => {
        if (active) {
          setDays(result);
          setMessage("");
        }
      })
      .catch((caught) => {
        if (active) setMessage(caught instanceof Error ? caught.message : "考勤读取失败 / 勤怠を読み込めませんでした");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month, selectedEmployeeId]);

  const summary = useMemo(() => {
    return days.reduce(
      (total, day) => {
        total.actual += day.actualWorkMinutes;
        total.payable += day.payableWorkMinutes;
        if (day.status !== "pending") total.completed += 1;
        return total;
      },
      { actual: 0, payable: 0, completed: 0 }
    );
  }, [days]);

  function updateDay(index: number, updater: (day: MonthlyAttendanceDay) => MonthlyAttendanceDay) {
    setDays((current) => current.map((day, dayIndex) => {
      if (dayIndex !== index) return day;
      const next = updater(day);
      if (next.status !== "worked") return next;
      const actual = calculateActualWorkMinutes(next.segments, next.breakMinutes);
      return {
        ...next,
        actualWorkMinutes: actual,
        payableWorkMinutes: next.manualAdjusted ? next.payableWorkMinutes : actual
      };
    }));
  }

  async function handleSave(index: number) {
    const day = days[index];
    setSavingDate(day.date);
    try {
      const saved = await saveAttendanceDay(selectedEmployeeId, day);
      setDays((current) => current.map((item, itemIndex) => itemIndex === index ? saved : item));
      if (!day.id && day.status !== "pending") {
        setProgress((current) => ({
          ...current,
          [selectedEmployeeId]: (current[selectedEmployeeId] ?? 0) + 1
        }));
      }
      setMessage(`${day.date} 已保存 / 保存しました`);
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "保存失败 / 保存できませんでした");
    } finally {
      setSavingDate("");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
        <label className="w-full sm:w-56">
          <span className="mb-1 block text-xs font-medium text-slate-600">月份 / 対象月</span>
          <Input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
        </label>
        <div className="grid grid-cols-3 gap-3 text-center text-sm">
          <div><span className="block text-xs text-slate-500">完成 / 完了</span><strong>{summary.completed}/{days.length || 0}</strong></div>
          <div><span className="block text-xs text-slate-500">实际 / 実働</span><strong>{formatDuration(summary.actual)}</strong></div>
          <div><span className="block text-xs text-slate-500">计薪 / 給与計算</span><strong>{formatDuration(summary.payable)}</strong></div>
        </div>
      </div>

      {(message || employeesError) && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message || employeesError}</div>
      )}

      {locked && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          本月工资已确认，考勤为只读。请先到工资页面解锁。 / この月の給与は確定済みです。給与画面で解除してください。
        </div>
      )}

      <div className="grid grid-cols-[210px_minmax(0,1fr)] gap-4">
        <aside className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-3">
            <Users className="h-4 w-4 text-emerald-700" />
            <div><strong className="block text-sm">员工进度 / 従業員</strong><span className="text-xs text-slate-500">{formatMonthLabel(month)}</span></div>
          </div>
          <div className="space-y-1">
            {employeesLoading ? <p className="p-2 text-sm text-slate-500">读取中...</p> : employees.map((employee) => (
              <button
                key={employee.id}
                type="button"
                onClick={() => setSelectedEmployeeId(employee.id)}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition ${selectedEmployeeId === employee.id ? "bg-emerald-700 text-white" : "hover:bg-slate-100"}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate whitespace-nowrap font-medium" title={employee.name}>{employee.name}</span>
                  <span className="block truncate whitespace-nowrap text-xs opacity-70" title={employee.employeeId}>{employee.employeeId}</span>
                </span>
                <span className="ml-2 flex shrink-0 items-center gap-1 text-xs">
                  {progress[employee.id] ?? 0}/{daysInMonth}
                  {(progress[employee.id] ?? 0) === daysInMonth && daysInMonth > 0 ? <Check className="h-4 w-4" /> : null}
                </span>
              </button>
            ))}
          </div>
        </aside>

        <fieldset disabled={locked} className="min-w-0 border-0 p-0">
        <section className={`overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm ${locked ? "opacity-70" : ""}`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] table-fixed text-sm">
              <colgroup>
                <col className="w-16" />
                <col className="w-[140px]" />
                <col className="w-[290px]" />
                <col className="w-[90px]" />
                <col className="w-[90px]" />
                <col className="w-[110px]" />
                <col className="w-16" />
                <col className="w-[180px]" />
                <col className="w-[92px]" />
              </colgroup>
              <thead className="bg-slate-50 text-xs text-slate-600"><tr><th className="p-3 text-left">日期</th><th className="p-3 text-left">状态 / 区分</th><th className="p-3 text-left">工作时段 / 勤務時間帯</th><th className="p-3 text-left">休息</th><th className="p-3 text-left">实际工时</th><th className="p-3 text-left">计薪工时</th><th className="p-3 text-left">补录</th><th className="p-3 text-left">备注</th><th className="sticky right-0 z-10 bg-slate-50 p-3 text-center shadow-[-6px_0_10px_-8px_rgba(15,23,42,0.45)]">操作</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? <tr><td colSpan={9} className="p-10 text-center text-slate-500">读取中 / 読み込み中...</td></tr> : days.map((day, index) => (
                  <tr key={day.date} className={day.status === "pending" ? "bg-amber-50/40" : ""}>
                    <td className="whitespace-nowrap p-3 font-medium">{Number(day.date.slice(-2))}日</td>
                    <td className="p-2"><Select value={day.status} onChange={(event) => updateDay(index, (current) => normalizeForStatus(current, event.target.value as MonthlyAttendanceDay["status"]))}><option value="pending">未填写 / 未入力</option><option value="worked">出勤 / 出勤</option><option value="rest">休息日 / 休日</option><option value="absent">缺勤 / 欠勤</option></Select></td>
                    <td className="p-2">
                      {day.status === "worked" ? <div className="space-y-1">{day.segments.map((segment, segmentIndex) => (
                        <div key={segmentIndex} className="flex items-center gap-1">
                          <Input type="time" value={segment.clockIn} onChange={(event) => updateDay(index, (current) => ({ ...current, segments: current.segments.map((item, itemIndex) => itemIndex === segmentIndex ? { ...item, clockIn: event.target.value } : item) }))} />
                          <span>–</span>
                          <Input type="time" value={segment.clockOut} onChange={(event) => updateDay(index, (current) => ({ ...current, segments: current.segments.map((item, itemIndex) => itemIndex === segmentIndex ? { ...item, clockOut: event.target.value } : item) }))} />
                          {segmentIndex > 0 && <button type="button" className="px-1 text-rose-600" onClick={() => updateDay(index, (current) => ({ ...current, segments: current.segments.filter((_, itemIndex) => itemIndex !== segmentIndex) }))}>×</button>}
                        </div>
                      ))}<button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700" onClick={() => updateDay(index, (current) => ({ ...current, segments: [...current.segments, { position: current.segments.length, clockIn: "", clockOut: "" }] }))}><Plus className="h-3 w-3" />增加时段</button></div> : <span className="text-slate-400">—</span>}
                    </td>
                    <td className="p-2">{day.status === "worked" ? <Input className="w-20" type="number" min="0" value={day.breakMinutes} onChange={(event) => updateDay(index, (current) => ({ ...current, breakMinutes: Number(event.target.value) }))} /> : "—"}</td>
                    <td className="p-3 font-mono">{formatDuration(day.actualWorkMinutes)}</td>
                    <td className="p-2">{day.status === "worked" ? <Input className="w-24 font-mono" type="time" value={formatDuration(day.payableWorkMinutes).padStart(5, "0")} onChange={(event) => { const [hours, minutes] = event.target.value.split(":").map(Number); updateDay(index, (current) => ({ ...current, payableWorkMinutes: hours * 60 + minutes, manualAdjusted: true })); }} /> : "—"}</td>
                    <td className="p-2 text-center">{day.status === "worked" ? <input type="checkbox" checked={day.handwrittenCorrection} onChange={(event) => updateDay(index, (current) => ({ ...current, handwrittenCorrection: event.target.checked }))} /> : "—"}</td>
                    <td className="p-2"><Input value={day.memo} onChange={(event) => updateDay(index, (current) => ({ ...current, memo: event.target.value }))} placeholder="可选 / 任意" /></td>
                    <td className={`sticky right-0 z-[1] p-2 shadow-[-6px_0_10px_-8px_rgba(15,23,42,0.45)] ${day.status === "pending" ? "bg-amber-50" : "bg-white"}`}><Button className="w-full whitespace-nowrap" type="button" size="sm" variant="secondary" disabled={locked || savingDate === day.date || day.status === "pending"} onClick={() => void handleSave(index)}><Save className="h-4 w-4 shrink-0" />保存</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        </fieldset>
      </div>
    </div>
  );
}
