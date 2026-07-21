import { describe, expect, it } from "vitest";

import { detectAttendanceAnomalies } from "@/lib/staff-attendance/anomalies";
import type { StaffScheduleShift } from "@/types/staff-attendance";

const shift: StaffScheduleShift = {
  workDate: "2026-07-21",
  plannedStart: "10:00",
  plannedEnd: "18:00",
  plannedBreakMinutes: 60,
  isDayOff: false
};

describe("attendance anomaly boundaries", () => {
  it("does not mark the exact tolerance boundary", () => {
    expect(
      detectAttendanceAnomalies({
        shift,
        firstClockIn: "2026-07-21T10:05:00+09:00",
        lastClockOut: "2026-07-21T17:55:00+09:00",
        actualBreakSeconds: 60 * 60,
        lateToleranceMinutes: 5,
        earlyToleranceMinutes: 5
      })
    ).toEqual([]);
  });

  it("marks late and early when the boundary is exceeded by one second", () => {
    expect(
      detectAttendanceAnomalies({
        shift,
        firstClockIn: "2026-07-21T10:05:01+09:00",
        lastClockOut: "2026-07-21T17:54:59+09:00",
        actualBreakSeconds: 60 * 60,
        lateToleranceMinutes: 5,
        earlyToleranceMinutes: 5
      })
    ).toEqual(["late", "early_leave"]);
  });

  it("marks an insufficient break without changing worked time", () => {
    expect(
      detectAttendanceAnomalies({
        shift,
        firstClockIn: "2026-07-21T10:00:00+09:00",
        lastClockOut: "2026-07-21T18:00:00+09:00",
        actualBreakSeconds: 45 * 60,
        lateToleranceMinutes: 5,
        earlyToleranceMinutes: 5
      })
    ).toContain("insufficient_break");
  });

  it("allows attendance without a schedule and marks it for review", () => {
    expect(
      detectAttendanceAnomalies({
        shift: null,
        firstClockIn: "2026-07-21T10:00:00+09:00",
        lastClockOut: "2026-07-21T18:00:00+09:00",
        actualBreakSeconds: 0,
        lateToleranceMinutes: 5,
        earlyToleranceMinutes: 5
      })
    ).toEqual(["unscheduled_work"]);
  });
});
