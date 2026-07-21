import { describe, expect, it } from "vitest";

import { reconcileStaffAttendanceDay } from "@/lib/staff-attendance/reconcile-day";
import type {
  StaffPunchEvent,
  StaffScheduleShift
} from "@/types/staff-attendance";

const shift: StaffScheduleShift = {
  workDate: "2026-07-21",
  plannedStart: "10:00",
  plannedEnd: "18:30",
  plannedBreakMinutes: 60,
  isDayOff: false
};

function event(
  type: StaffPunchEvent["type"],
  occurredAt: string
): StaffPunchEvent {
  return { type, occurredAt };
}

describe("reconcileStaffAttendanceDay", () => {
  it("calculates multiple actual breaks from precise timestamps", () => {
    const result = reconcileStaffAttendanceDay({
      workDate: "2026-07-21",
      shift,
      events: [
        event("clock_in", "2026-07-21T10:00:00+09:00"),
        event("break_start", "2026-07-21T12:00:00+09:00"),
        event("break_end", "2026-07-21T12:30:00+09:00"),
        event("break_start", "2026-07-21T15:00:00+09:00"),
        event("break_end", "2026-07-21T15:15:00+09:00"),
        event("clock_out", "2026-07-21T18:30:00+09:00")
      ],
      now: "2026-07-21T18:31:00+09:00",
      lateToleranceMinutes: 5,
      earlyToleranceMinutes: 5
    });

    expect(result.calculationStatus).toBe("ready");
    expect(result.actualBreakSeconds).toBe(45 * 60);
    expect(result.actualWorkMinutes).toBe(465);
    expect(result.anomalies).toEqual(["insufficient_break"]);
    expect(result.workSegments).toHaveLength(3);
  });

  it("keeps precise seconds and floors only the final daily total", () => {
    const result = reconcileStaffAttendanceDay({
      workDate: "2026-07-21",
      shift: null,
      events: [
        event("clock_in", "2026-07-21T10:00:30+09:00"),
        event("clock_out", "2026-07-21T18:02:50+09:00")
      ],
      now: "2026-07-21T18:03:00+09:00",
      lateToleranceMinutes: 5,
      earlyToleranceMinutes: 5
    });

    expect(result.actualWorkSeconds).toBe(8 * 3600 + 2 * 60 + 20);
    expect(result.actualWorkMinutes).toBe(482);
    expect(result.anomalies).toEqual(["unscheduled_work"]);
  });

  it("stores a clock out during break but keeps the day uncalculable", () => {
    const result = reconcileStaffAttendanceDay({
      workDate: "2026-07-21",
      shift,
      events: [
        event("clock_in", "2026-07-21T10:00:00+09:00"),
        event("break_start", "2026-07-21T15:00:00+09:00"),
        event("clock_out", "2026-07-21T18:30:00+09:00")
      ],
      now: "2026-07-21T18:31:00+09:00",
      lateToleranceMinutes: 5,
      earlyToleranceMinutes: 5
    });

    expect(result.punchState).toBe("finished");
    expect(result.calculationStatus).toBe("needs_review");
    expect(result.actualWorkMinutes).toBeNull();
    expect(result.anomalies).toContain("missing_break_end");
  });

  it("does not finalize missing punches until 04:00 the next day", () => {
    const beforeCutoff = reconcileStaffAttendanceDay({
      workDate: "2026-07-21",
      shift,
      events: [],
      now: "2026-07-22T03:59:59+09:00",
      lateToleranceMinutes: 5,
      earlyToleranceMinutes: 5
    });
    const atCutoff = reconcileStaffAttendanceDay({
      workDate: "2026-07-21",
      shift,
      events: [],
      now: "2026-07-22T04:00:00+09:00",
      lateToleranceMinutes: 5,
      earlyToleranceMinutes: 5
    });

    expect(beforeCutoff.calculationStatus).toBe("not_started");
    expect(beforeCutoff.anomalies).toEqual([]);
    expect(atCutoff.calculationStatus).toBe("needs_review");
    expect(atCutoff.anomalies).toEqual([
      "missing_clock_in",
      "scheduled_no_attendance"
    ]);
  });

  it("marks an unfinished shift as missing clock out after the cutoff", () => {
    const result = reconcileStaffAttendanceDay({
      workDate: "2026-07-21",
      shift,
      events: [event("clock_in", "2026-07-21T10:00:00+09:00")],
      now: "2026-07-22T04:00:00+09:00",
      lateToleranceMinutes: 5,
      earlyToleranceMinutes: 5
    });

    expect(result.calculationStatus).toBe("needs_review");
    expect(result.anomalies).toContain("missing_clock_out");
    expect(result.actualWorkMinutes).toBeNull();
  });
});
