"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { GripVertical } from "lucide-react";

import {
  AXIS_WIDTH,
  PIXELS_PER_HOUR,
  SNAP_MINUTES,
  minutesToPixels,
  minutesToTime,
  moveShift,
  resizeShiftEnd,
  resizeShiftStart
} from "@/lib/scheduling/time-axis";

type Range = { startMinutes: number; endMinutes: number };
type DragMode = "move" | "start" | "end";

const COLOR_STYLES = [
  "border-emerald-600 bg-emerald-500 text-white",
  "border-amber-500 bg-amber-400 text-amber-950",
  "border-sky-600 bg-sky-500 text-white",
  "border-rose-600 bg-rose-500 text-white",
  "border-violet-600 bg-violet-500 text-white"
];

export function ShiftBar({
  employeeName,
  colorIndex,
  range,
  breakMinutes,
  onChange
}: {
  employeeName: string;
  colorIndex: number;
  range: Range;
  breakMinutes: number;
  onChange: (range: Range) => void;
}) {
  const drag = useRef<{
    mode: DragMode;
    startX: number;
    initial: Range;
  } | null>(null);
  const style = COLOR_STYLES[colorIndex % COLOR_STYLES.length];

  function changedRange(mode: DragMode, initial: Range, delta: number) {
    if (mode === "start") return resizeShiftStart(initial, delta);
    if (mode === "end") return resizeShiftEnd(initial, delta);
    return moveShift(initial, delta);
  }

  function startDrag(mode: DragMode, event: PointerEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { mode, startX: event.clientX, initial: range };
  }

  function continueDrag(event: PointerEvent<HTMLElement>) {
    if (!drag.current) return;
    const { mode, startX, initial } = drag.current;
    onChange(changedRange(mode, initial, event.clientX - startX));
  }

  function endDrag(event: PointerEvent<HTMLElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    drag.current = null;
  }

  function handleKeyboard(mode: DragMode, event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    event.stopPropagation();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const pixels = direction * (SNAP_MINUTES / 60) * PIXELS_PER_HOUR;
    onChange(changedRange(mode, range, pixels));
  }

  const left = minutesToPixels(range.startMinutes);
  const width = minutesToPixels(range.endMinutes) - left;

  return (
    <div
      className={`group absolute top-3 flex h-12 select-none items-center overflow-hidden rounded-lg border shadow-sm transition-shadow focus-within:ring-2 focus-within:ring-emerald-500 focus-within:ring-offset-2 active:shadow-md ${style}`}
      style={{ left, width }}
    >
      <button
        type="button"
        aria-label={`${employeeName} 调整上班时间`}
        onPointerDown={(event) => startDrag("start", event)}
        onPointerMove={continueDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={(event) => handleKeyboard("start", event)}
        className="grid h-full w-4 shrink-0 touch-none cursor-ew-resize place-items-center border-r border-black/10 bg-black/10 outline-none focus:bg-white/25"
      >
        <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        role="slider"
        aria-label={`${employeeName} 排班时间，方向键每次移动15分钟`}
        aria-valuemin={0}
        aria-valuemax={AXIS_WIDTH}
        aria-valuenow={left}
        aria-valuetext={`${minutesToTime(range.startMinutes)} 至 ${minutesToTime(range.endMinutes)}`}
        onPointerDown={(event) => startDrag("move", event)}
        onPointerMove={continueDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={(event) => handleKeyboard("move", event)}
        className="min-w-0 flex-1 cursor-grab touch-none truncate px-2 text-center text-xs font-semibold drop-shadow-sm outline-none active:cursor-grabbing"
      >
        {minutesToTime(range.startMinutes)}–{minutesToTime(range.endMinutes)}
        <span className="ml-2 font-normal opacity-85">休息 {breakMinutes}分</span>
      </button>
      <button
        type="button"
        aria-label={`${employeeName} 调整下班时间`}
        onPointerDown={(event) => startDrag("end", event)}
        onPointerMove={continueDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={(event) => handleKeyboard("end", event)}
        className="grid h-full w-4 shrink-0 touch-none cursor-ew-resize place-items-center border-l border-black/10 bg-black/10 outline-none focus:bg-white/25"
      >
        <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
