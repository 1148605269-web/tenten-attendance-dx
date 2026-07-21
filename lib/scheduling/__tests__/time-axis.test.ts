import { describe, expect, it } from "vitest";

import {
  AXIS_END_MINUTES,
  AXIS_START_MINUTES,
  moveShift,
  minutesToPixels,
  mondayOfWeek,
  pixelsToSnappedMinutes,
  resizeShiftEnd,
  resizeShiftStart,
  weekDates
} from "@/lib/scheduling/time-axis";

describe("weekly schedule time axis", () => {
  it("converts minutes and pixels using a 64px hour", () => {
    expect(minutesToPixels(AXIS_START_MINUTES)).toBe(0);
    expect(minutesToPixels(AXIS_START_MINUTES + 90)).toBe(96);
    expect(pixelsToSnappedMinutes(17)).toBe(AXIS_START_MINUTES + 15);
    expect(pixelsToSnappedMinutes(31)).toBe(AXIS_START_MINUTES + 30);
  });

  it("moves a shift in 15 minute steps without crossing the axis", () => {
    expect(moveShift({ startMinutes: 600, endMinutes: 1080 }, 17)).toEqual({
      startMinutes: 615,
      endMinutes: 1095
    });
    expect(moveShift({ startMinutes: 360, endMinutes: 840 }, -120)).toEqual({
      startMinutes: AXIS_START_MINUTES,
      endMinutes: 840
    });
    expect(moveShift({ startMinutes: 960, endMinutes: 1440 }, 120)).toEqual({
      startMinutes: 960,
      endMinutes: AXIS_END_MINUTES
    });
  });

  it("resizes each edge with a 30 minute minimum shift", () => {
    expect(resizeShiftStart({ startMinutes: 600, endMinutes: 1080 }, 77)).toEqual({
      startMinutes: 675,
      endMinutes: 1080
    });
    expect(resizeShiftStart({ startMinutes: 600, endMinutes: 630 }, 60)).toEqual({
      startMinutes: 600,
      endMinutes: 630
    });
    expect(resizeShiftEnd({ startMinutes: 600, endMinutes: 1080 }, -77)).toEqual({
      startMinutes: 600,
      endMinutes: 1005
    });
    expect(resizeShiftEnd({ startMinutes: 600, endMinutes: 630 }, -60)).toEqual({
      startMinutes: 600,
      endMinutes: 630
    });
  });

  it("builds Monday through Sunday dates", () => {
    expect(mondayOfWeek("2026-07-21")).toBe("2026-07-20");
    expect(weekDates("2026-07-21")).toEqual([
      "2026-07-20",
      "2026-07-21",
      "2026-07-22",
      "2026-07-23",
      "2026-07-24",
      "2026-07-25",
      "2026-07-26"
    ]);
  });
});
