import { describe, expect, it } from "vitest";

import {
  canReviewPayableWork,
  payableQuarterHourSuggestions
} from "@/lib/staff-attendance/payable-review";

describe("payable work review", () => {
  it("keeps actual 8:08 untouched and suggests 8:00 or 8:15", () => {
    expect(payableQuarterHourSuggestions(8 * 60 + 8)).toEqual({
      down: 8 * 60,
      up: 8 * 60 + 15
    });
  });

  it("allows reviewed anomalies but blocks incomplete calculation", () => {
    expect(
      canReviewPayableWork({
        calculationStatus: "ready",
        anomalyCount: 1,
        anomalyReviewStatus: "reviewed"
      })
    ).toBe(true);
    expect(
      canReviewPayableWork({
        calculationStatus: "needs_review",
        anomalyCount: 1,
        anomalyReviewStatus: "reviewed"
      })
    ).toBe(false);
  });
});
