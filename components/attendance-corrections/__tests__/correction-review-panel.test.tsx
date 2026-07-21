import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CorrectionReviewPanel } from "@/components/attendance-corrections/correction-review-panel";
import {
  fetchOwnerCorrections,
  reviewCorrectionRequest
} from "@/lib/repositories/corrections";

vi.mock("@/lib/repositories/corrections", () => ({
  fetchOwnerCorrections: vi.fn(),
  reviewCorrectionRequest: vi.fn()
}));

describe("CorrectionReviewPanel", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows immutable raw time and sends the owner's final time", async () => {
    vi.mocked(fetchOwnerCorrections).mockResolvedValue({
      month: "2026-07",
      rows: [{
        id: "request-1",
        employeeId: "employee-1",
        employeeCode: "E001",
        employeeName: "小薇",
        workDate: "2026-07-21",
        requestedEventType: "clock_in",
        requestedAt: "2026-07-21T00:02:00.000Z",
        targetPunchEventId: "punch-1",
        reason: "按晚了",
        status: "pending",
        ownerEffectiveAt: null,
        reviewNote: "",
        reviewedAt: null,
        createdAt: "2026-07-21T01:00:00.000Z",
        scheduledStart: "09:00",
        scheduledEnd: "18:00",
        rawPunches: [{ id: "punch-1", type: "clock_in", occurredAt: "2026-07-21T00:10:00.000Z", source: "raw" }],
        effectiveEvents: [{ id: "punch-1", type: "clock_in", occurredAt: "2026-07-21T00:10:00.000Z", source: "raw" }]
      }]
    });
    vi.mocked(reviewCorrectionRequest).mockResolvedValue({
      request: {
        id: "request-1",
        workDate: "2026-07-21",
        requestedEventType: "clock_in",
        requestedAt: "2026-07-21T00:02:00.000Z",
        targetPunchEventId: "punch-1",
        reason: "按晚了",
        status: "approved",
        ownerEffectiveAt: "2026-07-21T00:02:00.000Z",
        reviewNote: "",
        reviewedAt: "2026-07-21T02:00:00.000Z",
        createdAt: "2026-07-21T01:00:00.000Z"
      }
    });

    render(<CorrectionReviewPanel />);
    expect(await screen.findByText("小薇")).toBeTruthy();
    expect(screen.getAllByText(/上班 \/ 出勤/).length).toBeGreaterThan(1);
    await userEvent.click(screen.getByRole("button", { name: /批准并重算/ }));

    await waitFor(() => expect(reviewCorrectionRequest).toHaveBeenCalledWith({
      requestId: "request-1",
      decision: "approved",
      effectiveTime: "09:02",
      reviewNote: ""
    }));
  });
});
