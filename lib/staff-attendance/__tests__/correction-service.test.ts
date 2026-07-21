import { describe, expect, it } from "vitest";

import {
  buildEffectivePunchEvents,
  planCorrectionReview,
  type CorrectionRawPunch,
  type CorrectionRequestForReview
} from "@/lib/staff-attendance/correction-service";

const raw: CorrectionRawPunch[] = [
  {
    id: "clock-in",
    workDate: "2026-07-21",
    type: "clock_in",
    occurredAt: "2026-07-21T00:10:00.000Z"
  },
  {
    id: "clock-out",
    workDate: "2026-07-21",
    type: "clock_out",
    occurredAt: "2026-07-21T09:00:00.000Z"
  }
];

function request(
  overrides: Partial<CorrectionRequestForReview> = {}
): CorrectionRequestForReview {
  return {
    id: "request-1",
    status: "pending",
    workDate: "2026-07-21",
    requestedEventType: "clock_in",
    requestedAt: "2026-07-21T00:00:00.000Z",
    targetPunchEventId: "clock-in",
    reason: "打卡时间按错了",
    ...overrides
  };
}

const shared = {
  rawPunches: raw,
  adjustments: [],
  shift: {
    id: "shift-1",
    workDate: "2026-07-21",
    plannedStart: "09:00",
    plannedEnd: "18:00",
    plannedBreakMinutes: 0,
    isDayOff: false
  },
  settings: { lateToleranceMinutes: 5, earlyToleranceMinutes: 5 },
  now: "2026-07-22T00:00:00.000Z"
};

describe("correction review service", () => {
  it("replaces an immutable raw punch and recalculates the work time", () => {
    const plan = planCorrectionReview({
      ...shared,
      request: request(),
      decision: "approved",
      ownerEffectiveAt: "2026-07-21T00:00:00.000Z"
    });

    expect(plan.snapshot?.actualWorkMinutes).toBe(540);
    expect(plan.snapshot?.anomalies).not.toContain("late");
    expect(plan.effectiveEvents?.[0]).toMatchObject({
      source: "adjustment",
      originalPunchEventId: "clock-in"
    });
  });

  it("adds a missing event and requires a valid effective sequence", () => {
    const events = raw.slice(0, 1);
    const plan = planCorrectionReview({
      ...shared,
      rawPunches: events,
      request: request({
        requestedEventType: "clock_out",
        requestedAt: "2026-07-21T09:00:00.000Z",
        targetPunchEventId: null
      }),
      decision: "approved",
      ownerEffectiveAt: "2026-07-21T09:00:00.000Z"
    });

    expect(plan.snapshot).toMatchObject({ calculationStatus: "ready", actualWorkMinutes: 530 });

    expect(() =>
      planCorrectionReview({
        ...shared,
        request: request({ requestedEventType: "break_end", targetPunchEventId: null }),
        decision: "approved",
        ownerEffectiveAt: "2026-07-21T03:00:00.000Z"
      })
    ).toThrow(/Invalid punch sequence/);
  });

  it("rejects without changing the effective timeline", () => {
    expect(
      planCorrectionReview({
        ...shared,
        request: request(),
        decision: "rejected",
        ownerEffectiveAt: null
      })
    ).toEqual({ decision: "rejected", snapshot: null, supersedesAdjustmentId: null });
    expect(buildEffectivePunchEvents(raw, [])).toHaveLength(2);
  });
});
