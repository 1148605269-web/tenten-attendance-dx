import { describe, expect, it } from "vitest";

import { validateAttendanceDay } from "@/lib/attendance/validate-day";
import type { MonthlyAttendanceDay } from "@/types/monthly-attendance";

function workedDay(overrides: Partial<MonthlyAttendanceDay> = {}): MonthlyAttendanceDay {
  return {
    date: "2026-07-01",
    status: "worked",
    breakMinutes: 0,
    actualWorkMinutes: 480,
    payableWorkMinutes: 480,
    manualAdjusted: false,
    handwrittenCorrection: false,
    memo: "",
    segments: [{ position: 0, clockIn: "09:00", clockOut: "17:00" }],
    ...overrides
  };
}

describe("validateAttendanceDay", () => {
  it("accepts a valid worked day", () => {
    expect(validateAttendanceDay(workedDay())).toEqual([]);
  });

  it("rejects reversed time", () => {
    const errors = validateAttendanceDay(
      workedDay({ segments: [{ position: 0, clockIn: "18:00", clockOut: "09:00" }] })
    );
    expect(errors.some((error) => error.field === "segments.0")).toBe(true);
  });

  it("rejects overlapping segments", () => {
    const errors = validateAttendanceDay(
      workedDay({
        segments: [
          { position: 0, clockIn: "08:00", clockOut: "12:30" },
          { position: 1, clockIn: "12:00", clockOut: "17:00" }
        ]
      })
    );
    expect(errors.some((error) => error.message.includes("重叠"))).toBe(true);
  });

  it("rejects a break longer than gross work", () => {
    const errors = validateAttendanceDay(workedDay({ breakMinutes: 481 }));
    expect(errors.some((error) => error.field === "breakMinutes")).toBe(true);
  });
});
