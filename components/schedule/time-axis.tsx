import {
  AXIS_END_MINUTES,
  AXIS_START_MINUTES,
  AXIS_WIDTH,
  minutesToPixels
} from "@/lib/scheduling/time-axis";

export function TimeAxis({ compact = false }: { compact?: boolean }) {
  const quarters = Array.from(
    { length: (AXIS_END_MINUTES - AXIS_START_MINUTES) / 15 + 1 },
    (_, index) => AXIS_START_MINUTES + index * 15
  );
  const hours = quarters.filter((minute) => minute % 60 === 0);

  return (
    <div
      className={`relative shrink-0 ${compact ? "h-full" : "h-11"}`}
      style={{ width: AXIS_WIDTH }}
      aria-hidden="true"
    >
      {quarters.map((minute) => (
        <span
          key={minute}
          className={`absolute bottom-0 top-0 border-l ${
            minute % 60 === 0 ? "border-slate-300" : "border-slate-100"
          }`}
          style={{ left: minutesToPixels(minute) }}
        />
      ))}
      {!compact &&
        hours.map((minute) => (
          <span
            key={minute}
            className="absolute top-2 -translate-x-1/2 whitespace-nowrap font-mono text-[11px] font-medium text-slate-500"
            style={{ left: minutesToPixels(minute) }}
          >
            {String(Math.floor(minute / 60)).padStart(2, "0")}:00
          </span>
        ))}
    </div>
  );
}
