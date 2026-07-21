import { detectAttendanceAnomalies } from "@/lib/staff-attendance/anomalies";
import { derivePunchState } from "@/lib/staff-attendance/punch-state";
import {
  completeMinutes,
  hasReachedNextDayMissingCutoff,
  parseInstant,
  segmentSeconds
} from "@/lib/staff-attendance/time";
import type {
  ReconciledStaffAttendanceDay,
  StaffAttendanceAnomalyCode,
  StaffPunchEvent,
  StaffScheduleShift,
  StaffTimeSegment
} from "@/types/staff-attendance";

type ReconcileStaffAttendanceDayInput = {
  workDate: string;
  shift: StaffScheduleShift | null;
  events: StaffPunchEvent[];
  now: string | Date;
  lateToleranceMinutes: number;
  earlyToleranceMinutes: number;
};

function makeSegment(start: string, end: string): StaffTimeSegment {
  return { start, end, seconds: segmentSeconds(start, end) };
}

function uniqueAnomalies(anomalies: StaffAttendanceAnomalyCode[]) {
  return [...new Set(anomalies)];
}

export function reconcileStaffAttendanceDay({
  workDate,
  shift,
  events,
  now,
  lateToleranceMinutes,
  earlyToleranceMinutes
}: ReconcileStaffAttendanceDayInput): ReconciledStaffAttendanceDay {
  const orderedEvents = [...events].sort(
    (left, right) => parseInstant(left.occurredAt) - parseInstant(right.occurredAt)
  );
  const punchState = derivePunchState(orderedEvents);
  const cutoffReached = hasReachedNextDayMissingCutoff(workDate, now);
  const workSegments: StaffTimeSegment[] = [];
  const breakSegments: StaffTimeSegment[] = [];
  const missingAnomalies: StaffAttendanceAnomalyCode[] = [];

  let currentWorkStart: string | null = null;
  let currentBreakStart: string | null = null;
  let firstClockIn: string | null = null;
  let lastClockOut: string | null = null;

  for (const event of orderedEvents) {
    if (event.type === "clock_in") {
      firstClockIn = event.occurredAt;
      currentWorkStart = event.occurredAt;
    } else if (event.type === "break_start" && currentWorkStart) {
      workSegments.push(makeSegment(currentWorkStart, event.occurredAt));
      currentWorkStart = null;
      currentBreakStart = event.occurredAt;
    } else if (event.type === "break_end" && currentBreakStart) {
      breakSegments.push(makeSegment(currentBreakStart, event.occurredAt));
      currentBreakStart = null;
      currentWorkStart = event.occurredAt;
    } else if (event.type === "clock_out") {
      lastClockOut = event.occurredAt;
      if (currentBreakStart) {
        missingAnomalies.push("missing_break_end");
        currentBreakStart = null;
      } else if (currentWorkStart) {
        workSegments.push(makeSegment(currentWorkStart, event.occurredAt));
        currentWorkStart = null;
      }
    }
  }

  let calculationStatus: ReconciledStaffAttendanceDay["calculationStatus"];
  if (orderedEvents.length === 0) {
    if (shift && !shift.isDayOff && cutoffReached) {
      calculationStatus = "needs_review";
      missingAnomalies.push("missing_clock_in", "scheduled_no_attendance");
    } else {
      calculationStatus = "not_started";
    }
  } else if (missingAnomalies.includes("missing_break_end")) {
    calculationStatus = "needs_review";
  } else if (punchState === "finished") {
    calculationStatus = "ready";
  } else if (cutoffReached) {
    calculationStatus = "needs_review";
    missingAnomalies.push("missing_clock_out");
    if (punchState === "on_break") missingAnomalies.push("missing_break_end");
  } else {
    calculationStatus = "in_progress";
  }

  const actualBreakSeconds = breakSegments.reduce(
    (total, segment) => total + segment.seconds,
    0
  );
  const actualWorkSeconds =
    calculationStatus === "ready"
      ? workSegments.reduce((total, segment) => total + segment.seconds, 0)
      : null;
  const calculatedAnomalies = detectAttendanceAnomalies({
    shift,
    firstClockIn,
    lastClockOut,
    actualBreakSeconds: calculationStatus === "ready" ? actualBreakSeconds : null,
    lateToleranceMinutes,
    earlyToleranceMinutes
  });

  return {
    workDate,
    punchState,
    calculationStatus,
    workSegments,
    breakSegments,
    actualBreakSeconds,
    actualWorkSeconds,
    actualWorkMinutes:
      actualWorkSeconds === null ? null : completeMinutes(actualWorkSeconds),
    anomalies: uniqueAnomalies([...calculatedAnomalies, ...missingAnomalies])
  };
}
