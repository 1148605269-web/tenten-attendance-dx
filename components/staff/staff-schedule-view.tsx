import { CalendarDays, CalendarOff, Clock3, Coffee } from "lucide-react";

import { TodayShiftCard } from "@/components/staff/today-shift-card";
import { minutesToTime, weekDates } from "@/lib/scheduling/time-axis";
import type { ScheduleShiftDraft } from "@/types/schedule";

const DAY_LABELS = ["周一 / 月", "周二 / 火", "周三 / 水", "周四 / 木", "周五 / 金", "周六 / 土", "周日 / 日"];

function dateLabel(date: string) {
  const [, month, day] = date.split("-");
  return `${Number(month)}月${Number(day)}日`;
}

export function StaffScheduleView({
  employeeName,
  weekStart,
  today,
  shifts
}: {
  employeeName: string;
  weekStart: string;
  today: string;
  shifts: ScheduleShiftDraft[];
}) {
  const dates = weekDates(weekStart);
  const todayShift = shifts.find((shift) => shift.workDate === today) ?? null;

  return (
    <div className="space-y-5">
      <TodayShiftCard employeeName={employeeName} shift={todayShift} />

      <section className="rounded-[24px] border border-orange-100 bg-white/90 p-4 shadow-[0_14px_35px_rgba(120,72,20,0.08)]">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-lime-100 text-lime-700">
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-black text-stone-900">本周排班</h2>
            <p className="text-xs font-medium text-stone-400">今週のシフト</p>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {dates.map((date, index) => {
            const shift = shifts.find((item) => item.workDate === date);
            const isToday = date === today;
            return (
              <article
                key={date}
                data-testid="schedule-day"
                className={`flex min-h-[72px] items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 ${
                  isToday
                    ? "border-orange-300 bg-orange-50 shadow-sm"
                    : "border-stone-100 bg-[#fffdf8]"
                }`}
              >
                <div className="shrink-0">
                  <p className={`text-xs font-black ${isToday ? "text-orange-600" : "text-stone-600"}`}>
                    {DAY_LABELS[index]}
                  </p>
                  <p className="mt-1 text-[11px] text-stone-400">{dateLabel(date)}</p>
                </div>
                {!shift ? (
                  <p className="text-xs font-semibold text-stone-300">未安排 / 未定</p>
                ) : shift.isDayOff ? (
                  <p className="flex items-center gap-1.5 text-xs font-bold text-lime-700">
                    <CalendarOff className="h-4 w-4" aria-hidden="true" />
                    休息日 / 休日
                  </p>
                ) : (
                  <div className="text-right">
                    <p className="flex items-center justify-end gap-1.5 font-mono text-sm font-black text-stone-800">
                      <Clock3 className="h-3.5 w-3.5 text-orange-400" aria-hidden="true" />
                      <span>{minutesToTime(shift.startMinutes ?? 0)}</span>
                      <span className="text-stone-300">—</span>
                      <span>{minutesToTime(shift.endMinutes ?? 0)}</span>
                    </p>
                    <p className="mt-1 flex items-center justify-end gap-1 text-[11px] font-medium text-stone-400">
                      <Coffee className="h-3 w-3" aria-hidden="true" />
                      休息 {shift.plannedBreakMinutes} 分钟
                    </p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
