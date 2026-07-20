import { parseClockTime } from "@/lib/attendance/time";
import type { AttendanceSegment } from "@/types/monthly-attendance";

export function calculateSegmentMinutes(segment: AttendanceSegment) {
  const start = parseClockTime(segment.clockIn);
  const end = parseClockTime(segment.clockOut);

  if (start === null || end === null || end <= start) {
    return 0;
  }

  return end - start;
}

export function calculateActualWorkMinutes(
  segments: AttendanceSegment[],
  breakMinutes: number
) {
  const grossMinutes = segments.reduce(
    (total, segment) => total + calculateSegmentMinutes(segment),
    0
  );

  return Math.max(grossMinutes - Math.max(0, breakMinutes), 0);
}
