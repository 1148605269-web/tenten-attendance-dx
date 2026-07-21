import {
  parseInstant,
  tokyoScheduleInstant
} from "@/lib/staff-attendance/time";
import type {
  StaffAttendanceAnomalyCode,
  StaffScheduleShift
} from "@/types/staff-attendance";

type DetectAttendanceAnomaliesInput = {
  shift: StaffScheduleShift | null;
  firstClockIn: string | null;
  lastClockOut: string | null;
  actualBreakSeconds: number | null;
  lateToleranceMinutes: number;
  earlyToleranceMinutes: number;
};

export function detectAttendanceAnomalies({
  shift,
  firstClockIn,
  lastClockOut,
  actualBreakSeconds,
  lateToleranceMinutes,
  earlyToleranceMinutes
}: DetectAttendanceAnomaliesInput) {
  const anomalies: StaffAttendanceAnomalyCode[] = [];
  const hasAttendance = Boolean(firstClockIn || lastClockOut);

  if (!shift || shift.isDayOff) {
    if (hasAttendance) anomalies.push("unscheduled_work");
    return anomalies;
  }

  if (firstClockIn && shift.plannedStart) {
    const latestOnTime =
      tokyoScheduleInstant(shift.workDate, shift.plannedStart) +
      Math.max(0, lateToleranceMinutes) * 60_000;
    if (parseInstant(firstClockIn) > latestOnTime) anomalies.push("late");
  }

  if (lastClockOut && shift.plannedEnd) {
    const earliestOnTime =
      tokyoScheduleInstant(shift.workDate, shift.plannedEnd) -
      Math.max(0, earlyToleranceMinutes) * 60_000;
    if (parseInstant(lastClockOut) < earliestOnTime) {
      anomalies.push("early_leave");
    }
  }

  if (
    actualBreakSeconds !== null &&
    actualBreakSeconds < Math.max(0, shift.plannedBreakMinutes) * 60
  ) {
    anomalies.push("insufficient_break");
  }

  return anomalies;
}
