import { describe, expect, it } from "vitest";

import {
  derivePunchState,
  getAllowedPunchActions,
  validateNextPunch
} from "@/lib/staff-attendance/punch-state";
import type { StaffPunchEvent } from "@/types/staff-attendance";

function event(
  type: StaffPunchEvent["type"],
  occurredAt: string
): StaffPunchEvent {
  return { type, occurredAt };
}

describe("staff punch state", () => {
  it("follows clock in, repeated breaks, and clock out", () => {
    const events = [
      event("clock_in", "2026-07-21T01:00:00.000Z"),
      event("break_start", "2026-07-21T03:00:00.000Z"),
      event("break_end", "2026-07-21T03:30:00.000Z"),
      event("break_start", "2026-07-21T06:00:00.000Z"),
      event("break_end", "2026-07-21T06:15:00.000Z")
    ];

    expect(derivePunchState(events)).toBe("working");
    expect(getAllowedPunchActions(events)).toEqual(["break_start", "clock_out"]);
    expect(validateNextPunch(events, "clock_out")).toMatchObject({
      allowed: true,
      nextState: "finished"
    });
  });

  it("rejects meaningless action order", () => {
    expect(validateNextPunch([], "break_start")).toMatchObject({
      allowed: false,
      currentState: "not_started"
    });

    const working = [event("clock_in", "2026-07-21T01:00:00.000Z")];
    expect(validateNextPunch(working, "clock_in").allowed).toBe(false);
    expect(validateNextPunch(working, "break_end").allowed).toBe(false);
  });

  it("allows clock out during a break and flags the missing break end", () => {
    const onBreak = [
      event("clock_in", "2026-07-21T01:00:00.000Z"),
      event("break_start", "2026-07-21T03:00:00.000Z")
    ];

    expect(getAllowedPunchActions(onBreak)).toEqual(["break_end", "clock_out"]);
    expect(validateNextPunch(onBreak, "clock_out")).toEqual({
      allowed: true,
      currentState: "on_break",
      nextState: "finished",
      anomaly: "missing_break_end"
    });
  });
});
