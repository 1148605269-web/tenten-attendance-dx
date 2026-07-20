import { describe, expect, it } from "vitest";

import { calculateActualWorkMinutes } from "@/lib/attendance/calculate-day";

describe("calculateActualWorkMinutes", () => {
  it("calculates one segment and subtracts the actual break", () => {
    expect(
      calculateActualWorkMinutes(
        [{ position: 0, clockIn: "09:00", clockOut: "18:00" }],
        60
      )
    ).toBe(480);
  });

  it("adds multiple work segments", () => {
    expect(
      calculateActualWorkMinutes(
        [
          { position: 0, clockIn: "08:00", clockOut: "12:00" },
          { position: 1, clockIn: "13:00", clockOut: "17:30" }
        ],
        0
      )
    ).toBe(510);
  });

  it("keeps the exact minute result", () => {
    expect(
      calculateActualWorkMinutes(
        [{ position: 0, clockIn: "09:00", clockOut: "18:08" }],
        60
      )
    ).toBe(488);
  });
});
