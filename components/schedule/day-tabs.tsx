import { CalendarDays } from "lucide-react";

const WEEKDAY_LABELS = [
  ["周一", "月"],
  ["周二", "火"],
  ["周三", "水"],
  ["周四", "木"],
  ["周五", "金"],
  ["周六", "土"],
  ["周日", "日"]
] as const;

function shortDate(value: string) {
  const [, month, day] = value.split("-");
  return `${Number(month)}/${Number(day)}`;
}

export function DayTabs({
  dates,
  selectedDate,
  shiftCounts,
  onSelect
}: {
  dates: string[];
  selectedDate: string;
  shiftCounts: Record<string, number>;
  onSelect: (date: string) => void;
}) {
  return (
    <div className="flex items-stretch gap-2 border-b border-slate-200 bg-white px-4 pt-3">
      <div className="flex w-[204px] shrink-0 items-center gap-2 pb-3 text-sm font-semibold text-slate-700">
        <CalendarDays className="h-4 w-4 text-brand-leaf" aria-hidden="true" />
        每日排班 / 日別シフト
      </div>
      {dates.map((date, index) => {
        const selected = selectedDate === date;
        return (
          <button
            key={date}
            type="button"
            onClick={() => onSelect(date)}
            className={`min-w-[116px] flex-1 rounded-t-xl border-x border-t px-4 py-2.5 text-left transition ${
              selected
                ? "border-emerald-200 bg-emerald-50 text-brand-forest shadow-[0_-2px_10px_rgba(16,185,129,0.08)]"
                : "border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-900"
            }`}
            aria-pressed={selected}
          >
            <span className="flex items-center justify-between gap-2 whitespace-nowrap text-sm font-semibold">
              <span>
                {WEEKDAY_LABELS[index][0]} / {WEEKDAY_LABELS[index][1]}
              </span>
              <span className="text-xs font-normal">{shortDate(date)}</span>
            </span>
            <span className="mt-1 block whitespace-nowrap text-xs opacity-70">
              {shiftCounts[date] ?? 0} 人已排班
            </span>
          </button>
        );
      })}
    </div>
  );
}
