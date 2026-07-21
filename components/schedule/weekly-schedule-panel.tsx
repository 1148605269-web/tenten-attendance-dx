"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarOff, Clock3, Plus, RotateCcw, Trash2, Users } from "lucide-react";

import { DayTabs } from "@/components/schedule/day-tabs";
import { PublishControls } from "@/components/schedule/publish-controls";
import { ShiftBar } from "@/components/schedule/shift-bar";
import { TimeAxis } from "@/components/schedule/time-axis";
import { fetchEmployees } from "@/lib/repositories/employees";
import {
  fetchPreviousWeekAsDraft,
  fetchWeeklySchedule,
  publishWeeklySchedule,
  saveWeeklySchedule
} from "@/lib/repositories/schedules";
import {
  AXIS_WIDTH,
  addDays,
  mondayOfWeek,
  weekDates
} from "@/lib/scheduling/time-axis";
import type { Employee } from "@/types/employee";
import type { ScheduleShiftDraft, ScheduleWeekVersion } from "@/types/schedule";

function todayInTokyo() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

function weekLabel(dates: string[]) {
  const first = dates[0].split("-");
  const last = dates[6].split("-");
  return `${first[0]}年 ${Number(first[1])}月${Number(first[2])}日 — ${Number(last[1])}月${Number(last[2])}日`;
}

function newWorkShift(employeeId: string, workDate: string): ScheduleShiftDraft {
  return {
    employeeId,
    workDate,
    startMinutes: 10 * 60,
    endMinutes: 18 * 60,
    plannedBreakMinutes: 60,
    isDayOff: false
  };
}

export function WeeklySchedulePanel() {
  const today = useMemo(todayInTokyo, []);
  const [weekStart, setWeekStart] = useState(() => mondayOfWeek(today));
  const dates = useMemo(() => weekDates(weekStart), [weekStart]);
  const [selectedDate, setSelectedDate] = useState(() =>
    weekDates(today).includes(today) ? today : mondayOfWeek(today)
  );
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [week, setWeek] = useState<ScheduleWeekVersion | null>(null);
  const [shifts, setShifts] = useState<ScheduleShiftDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotice(null);
    setSelectedDate(dates.includes(today) ? today : weekStart);

    Promise.all([fetchEmployees(false), fetchWeeklySchedule(weekStart)])
      .then(([employeeRows, schedule]) => {
        if (cancelled) return;
        setEmployees(employeeRows);
        setWeek(schedule.week);
        setShifts(schedule.shifts);
        setDirty(false);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setNotice({
          tone: "error",
          text: error instanceof Error ? error.message : "排班读取失败"
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [dates, today, weekStart]);

  const shiftsByDate = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const date of dates) {
      counts[date] = shifts.filter(
        (shift) => shift.workDate === date && !shift.isDayOff
      ).length;
    }
    return counts;
  }, [dates, shifts]);

  function replaceShift(next: ScheduleShiftDraft) {
    setShifts((current) => [
      ...current.filter(
        (shift) =>
          !(
            shift.employeeId === next.employeeId &&
            shift.workDate === next.workDate
          )
      ),
      next
    ]);
    setDirty(true);
    setNotice(null);
  }

  function removeShift(employeeId: string) {
    setShifts((current) =>
      current.filter(
        (shift) =>
          !(shift.employeeId === employeeId && shift.workDate === selectedDate)
      )
    );
    setDirty(true);
  }

  function changeWeek(nextWeek: string) {
    if (dirty && !window.confirm("当前有未保存的修改，确定离开这一周吗？")) {
      return;
    }
    setWeekStart(nextWeek);
  }

  async function copyPrevious() {
    if (
      shifts.length > 0 &&
      !window.confirm("复制上周会替换当前这一周尚未保存的排班，继续吗？")
    ) {
      return;
    }

    setBusy(true);
    setNotice(null);
    try {
      const copied = await fetchPreviousWeekAsDraft(weekStart);
      const activeIds = new Set(employees.map((employee) => employee.id));
      const usable = copied.filter((shift) => activeIds.has(shift.employeeId));
      setShifts(usable);
      setDirty(true);
      setNotice({
        tone: "success",
        text:
          usable.length > 0
            ? `已复制上周 ${usable.length} 条排班，确认后请保存草稿。`
            : "上周没有可复制的排班。"
      });
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "复制上周失败"
      });
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft() {
    setBusy(true);
    setNotice(null);
    try {
      const savedWeek = await saveWeeklySchedule(weekStart, shifts);
      setWeek(savedWeek);
      setDirty(false);
      setNotice({ tone: "success", text: "排班草稿已保存 / 下書きを保存しました" });
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "排班保存失败"
      });
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (!window.confirm("发布后员工端会看到这份排班。确定发布吗？")) return;
    setBusy(true);
    setNotice(null);
    try {
      const publishedWeek = await publishWeeklySchedule(weekStart, shifts);
      setWeek(publishedWeek);
      setDirty(false);
      setNotice({ tone: "success", text: "排班已发布，员工端现在可以查看。" });
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "排班发布失败"
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="min-w-[1372px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-panel">
      <PublishControls
        weekLabel={weekLabel(dates)}
        status={week?.status ?? "none"}
        dirty={dirty}
        busy={busy || loading}
        onPrevious={() => changeWeek(addDays(weekStart, -7))}
        onToday={() => changeWeek(mondayOfWeek(today))}
        onNext={() => changeWeek(addDays(weekStart, 7))}
        onCopyPrevious={copyPrevious}
        onSave={saveDraft}
        onPublish={publish}
      />

      {notice && (
        <div
          role={notice.tone === "error" ? "alert" : "status"}
          className={`mx-5 mt-4 rounded-lg border px-4 py-3 text-sm ${
            notice.tone === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {notice.text}
        </div>
      )}

      <DayTabs
        dates={dates}
        selectedDate={selectedDate}
        shiftCounts={shiftsByDate}
        onSelect={setSelectedDate}
      />

      <div className="flex border-b border-slate-200 bg-slate-50">
        <div className="sticky left-0 z-10 flex h-11 w-[220px] shrink-0 items-center border-r border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-600">
          员工 / 従業員
        </div>
        <TimeAxis />
      </div>

      {loading ? (
        <div className="flex h-60 items-center justify-center gap-3 text-sm text-slate-500">
          <RotateCcw className="h-4 w-4 animate-spin" aria-hidden="true" />
          正在读取排班…
        </div>
      ) : employees.length === 0 ? (
        <div className="flex h-60 flex-col items-center justify-center text-center">
          <Users className="h-9 w-9 text-slate-300" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-slate-700">还没有可排班的员工</p>
          <p className="mt-1 text-xs text-slate-500">请先到“员工 / 従業員”添加员工。</p>
        </div>
      ) : (
        <div>
          {employees.map((employee, employeeIndex) => {
            const shift = shifts.find(
              (item) =>
                item.employeeId === employee.id &&
                item.workDate === selectedDate
            );

            return (
              <div
                key={employee.id}
                className="flex h-[78px] border-b border-slate-100 last:border-b-0"
              >
                <div className="sticky left-0 z-10 flex w-[220px] shrink-0 items-center justify-between gap-3 border-r border-slate-200 bg-white px-4 shadow-[5px_0_10px_rgba(15,23,42,0.035)]">
                  <div className="min-w-0">
                    <p className="truncate whitespace-nowrap text-sm font-semibold text-slate-900" title={employee.name}>
                      {employee.name}
                    </p>
                    <p className="mt-0.5 whitespace-nowrap text-xs text-slate-400">
                      {employee.employeeId}
                    </p>
                    {shift && !shift.isDayOff && (
                      <label className="mt-1 flex items-center gap-1 whitespace-nowrap text-[11px] text-slate-500">
                        休息
                        <input
                          type="number"
                          min={0}
                          max={720}
                          step={5}
                          value={shift.plannedBreakMinutes}
                          onChange={(event) =>
                            replaceShift({
                              ...shift,
                              plannedBreakMinutes: Math.min(
                                720,
                                Math.max(0, Number(event.target.value) || 0)
                              )
                            })
                          }
                          className="h-6 w-12 rounded border border-slate-200 px-1 text-center font-mono text-[11px] outline-none focus:border-emerald-400"
                          aria-label={`${employee.name} 休息分钟`}
                        />
                        分
                      </label>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <label className="flex cursor-pointer items-center gap-1 whitespace-nowrap text-[11px] text-slate-500">
                      <input
                        type="checkbox"
                        checked={shift?.isDayOff ?? false}
                        onChange={(event) =>
                          replaceShift(
                            event.target.checked
                              ? {
                                  employeeId: employee.id,
                                  workDate: selectedDate,
                                  startMinutes: null,
                                  endMinutes: null,
                                  plannedBreakMinutes: 0,
                                  isDayOff: true
                                }
                              : newWorkShift(employee.id, selectedDate)
                          )
                        }
                        className="h-3.5 w-3.5 accent-emerald-700"
                      />
                      休息日
                    </label>
                    {shift && (
                      <button
                        type="button"
                        onClick={() => removeShift(employee.id)}
                        className="flex items-center gap-1 whitespace-nowrap text-[11px] text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        清除
                      </button>
                    )}
                  </div>
                </div>

                <div
                  className="relative shrink-0 overflow-hidden bg-white"
                  style={{ width: AXIS_WIDTH }}
                >
                  <TimeAxis compact />
                  {shift?.isDayOff ? (
                    <div className="absolute inset-y-3 left-4 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 text-xs font-medium text-slate-500">
                      <CalendarOff className="h-4 w-4" aria-hidden="true" />
                      休息日 / 休日
                    </div>
                  ) : shift && shift.startMinutes !== null && shift.endMinutes !== null ? (
                    <ShiftBar
                      employeeName={employee.name}
                      colorIndex={employeeIndex}
                      range={{
                        startMinutes: shift.startMinutes,
                        endMinutes: shift.endMinutes
                      }}
                      breakMinutes={shift.plannedBreakMinutes}
                      onChange={(range) => replaceShift({ ...shift, ...range })}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        replaceShift(newWorkShift(employee.id, selectedDate))
                      }
                      className="absolute left-4 top-4 flex h-10 items-center gap-2 rounded-lg border border-dashed border-emerald-300 bg-emerald-50/70 px-4 text-xs font-semibold text-brand-forest hover:bg-emerald-100"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      添加 10:00–18:00
                    </button>
                  )}
                  <div className="pointer-events-none absolute bottom-1 right-3 flex items-center gap-1 text-[10px] text-slate-300">
                    <Clock3 className="h-3 w-3" aria-hidden="true" />
                    15分钟刻度
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex min-w-[1372px] items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-500">
        <span>拖动色块移动时间；拖动两端调整上下班；每次自动吸附15分钟。</span>
        <span className="whitespace-nowrap">员工 {employees.length} 人 · 当日排班 {shiftsByDate[selectedDate] ?? 0} 人</span>
      </div>
    </section>
  );
}
