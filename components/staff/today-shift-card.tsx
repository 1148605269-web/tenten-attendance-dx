import { CalendarCheck2, CalendarOff, Coffee, MoveRight } from "lucide-react";

import { minutesToTime } from "@/lib/scheduling/time-axis";
import type { ScheduleShiftDraft } from "@/types/schedule";

export function TodayShiftCard({
  employeeName,
  shift
}: {
  employeeName: string;
  shift: ScheduleShiftDraft | null;
}) {
  return (
    <section id="today" className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-orange-500 to-amber-400 p-5 text-white shadow-[0_18px_35px_rgba(249,115,22,0.27)]">
      <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full border-[18px] border-white/15" aria-hidden="true" />
      <p className="relative flex items-center gap-2 text-xs font-bold text-orange-50">
        <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
        TODAY · 今日
      </p>
      <h1 className="relative mt-2 text-xl font-black">{employeeName}，今天的排班</h1>

      {!shift ? (
        <div className="relative mt-5 rounded-2xl bg-white/15 px-4 py-5 text-center ring-1 ring-white/25">
          <p className="text-lg font-black">今天没有安排 / シフトなし</p>
          <p className="mt-1 text-xs text-orange-50">如需替班，可照常到店并打卡。</p>
        </div>
      ) : shift.isDayOff ? (
        <div className="relative mt-5 flex items-center gap-3 rounded-2xl bg-white/15 px-4 py-5 ring-1 ring-white/25">
          <CalendarOff className="h-8 w-8" aria-hidden="true" />
          <div>
            <p className="text-lg font-black">休息日 / 休日</p>
            <p className="mt-1 text-xs text-orange-50">好好休息，明天见。</p>
          </div>
        </div>
      ) : (
        <div className="relative mt-5">
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-4 text-orange-950 shadow-sm">
            <div>
              <p className="text-[10px] font-bold text-orange-500">上班 / 出勤</p>
              <p className="mt-1 font-mono text-2xl font-black">{minutesToTime(shift.startMinutes ?? 0)}</p>
            </div>
            <MoveRight className="h-7 w-7 text-orange-300" aria-hidden="true" />
            <div className="text-right">
              <p className="text-[10px] font-bold text-orange-500">下班 / 退勤</p>
              <p className="mt-1 font-mono text-2xl font-black">{minutesToTime(shift.endMinutes ?? 0)}</p>
            </div>
          </div>
          <p className="mt-3 flex items-center gap-2 text-sm font-bold text-orange-50">
            <Coffee className="h-4 w-4" aria-hidden="true" />
            休息 {shift.plannedBreakMinutes} 分钟
          </p>
        </div>
      )}
    </section>
  );
}
