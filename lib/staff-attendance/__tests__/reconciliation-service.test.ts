import { describe, expect, it } from "vitest";

import { planAttendanceReconciliation } from "@/lib/staff-attendance/reconciliation-service";

const shift = {
  id: "shift-1",
  workDate: "2026-07-20",
  plannedStart: "10:00",
  plannedEnd: "18:00",
  plannedBreakMinutes: 60,
  isDayOff: false
};

describe("attendance reconciliation planning", () => {
  it("keeps the exact tolerance boundary on time and flags one second later", () => {
    const result = planAttendanceReconciliation({
      lockedMonths: new Set(),
      contexts: [
        {
          authUserId: "staff-1",
          employeeId: "employee-1",
          workDate: "2026-07-20",
          now: "2026-07-20T10:00:00.000Z",
          settings: { lateToleranceMinutes: 5, earlyToleranceMinutes: 5 },
          shift,
          events: [
            { id: "p1", type: "clock_in", occurredAt: "2026-07-20T01:05:00.000Z" }
          ]
        },
        {
          authUserId: "staff-2",
          employeeId: "employee-2",
          workDate: "2026-07-20",
          now: "2026-07-20T10:00:00.000Z",
          settings: { lateToleranceMinutes: 5, earlyToleranceMinutes: 5 },
          shift: { ...shift, id: "shift-2" },
          events: [
            { id: "p2", type: "clock_in", occurredAt: "2026-07-20T01:05:01.000Z" }
          ]
        }
      ]
    });

    expect(result.writes[0].anomalies).not.toContain("late");
    expect(result.writes[1].anomalies).toContain("late");
  });

  it("plans a missing-attendance review only after the next-day cutoff", () => {
    const result = planAttendanceReconciliation({
      lockedMonths: new Set(),
      contexts: [
        {
          authUserId: "staff-1",
          employeeId: "employee-1",
          workDate: "2026-07-20",
          now: "2026-07-21T04:00:00+09:00",
          settings: { lateToleranceMinutes: 5, earlyToleranceMinutes: 5 },
          shift,
          events: []
        }
      ]
    });

    expect(result.writes[0]).toMatchObject({
      kind: "missing",
      calculationStatus: "needs_review",
      anomalies: ["missing_clock_in", "scheduled_no_attendance"]
    });
  });

  it("never rewrites a confirmed payroll month", () => {
    const result = planAttendanceReconciliation({
      lockedMonths: new Set(["2026-07"]),
      contexts: [
        {
          authUserId: "staff-1",
          employeeId: "employee-1",
          workDate: "2026-07-20",
          now: "2026-07-21T04:00:00+09:00",
          settings: { lateToleranceMinutes: 0, earlyToleranceMinutes: 0 },
          shift,
          events: []
        }
      ]
    });

    expect(result.writes).toHaveLength(0);
    expect(result.skippedLocked).toEqual(["employee-1:2026-07-20"]);
  });
});
