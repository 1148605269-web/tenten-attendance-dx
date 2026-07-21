import { describe, expect, it, vi } from "vitest";

import {
  buildStaffPunchSnapshot,
  executeStaffPunch,
  type StaffPunchPersistence
} from "@/lib/staff-attendance/punch-service";

describe("staff punch service", () => {
  it("builds a ready snapshot from server-stamped events", () => {
    const snapshot = buildStaffPunchSnapshot({
      workDate: "2026-07-21",
      now: "2026-07-21T09:01:00.000Z",
      settings: { lateToleranceMinutes: 5, earlyToleranceMinutes: 5 },
      shift: {
        id: "shift-1",
        workDate: "2026-07-21",
        plannedStart: "10:00",
        plannedEnd: "18:00",
        plannedBreakMinutes: 60,
        isDayOff: false
      },
      events: [
        { id: "p1", type: "clock_in", occurredAt: "2026-07-21T01:00:00.000Z" },
        { id: "p2", type: "break_start", occurredAt: "2026-07-21T04:00:00.000Z" },
        { id: "p3", type: "break_end", occurredAt: "2026-07-21T05:00:00.000Z" },
        { id: "p4", type: "clock_out", occurredAt: "2026-07-21T09:00:00.000Z" }
      ]
    });

    expect(snapshot.calculationStatus).toBe("ready");
    expect(snapshot.actualWorkMinutes).toBe(420);
    expect(snapshot.actualBreakMinutes).toBe(60);
    expect(snapshot.workSegments).toHaveLength(2);
    expect(snapshot.latestPunchEventId).toBe("p4");
  });

  it("persists only after the server record has been reloaded and reconciled", async () => {
    const persistence: StaffPunchPersistence = {
      record: vi.fn().mockResolvedValue({
        id: "p1",
        type: "clock_in",
        occurredAt: "2026-07-21T01:00:00.000Z",
        workDate: "2026-07-21"
      }),
      loadContext: vi.fn().mockResolvedValue({
        workDate: "2026-07-21",
        now: "2026-07-21T01:00:01.000Z",
        settings: { lateToleranceMinutes: 5, earlyToleranceMinutes: 5 },
        shift: null,
        events: [
          { id: "p1", type: "clock_in", occurredAt: "2026-07-21T01:00:00.000Z" }
        ]
      }),
      saveSnapshot: vi.fn().mockResolvedValue(undefined)
    };

    const result = await executeStaffPunch(
      {
        authUserId: "staff-auth",
        action: "clock_in",
        requestId: "request-1",
        sourceIp: "203.0.113.18"
      },
      persistence
    );

    expect(persistence.record).toHaveBeenCalledWith({
      authUserId: "staff-auth",
      action: "clock_in",
      requestId: "request-1",
      sourceIp: "203.0.113.18"
    });
    expect(persistence.saveSnapshot).toHaveBeenCalledWith(
      expect.objectContaining({
        latestPunchEventId: "p1",
        anomalies: ["unscheduled_work"],
        calculationStatus: "in_progress"
      })
    );
    expect(result.event.occurredAt).toBe("2026-07-21T01:00:00.000Z");
  });
});
