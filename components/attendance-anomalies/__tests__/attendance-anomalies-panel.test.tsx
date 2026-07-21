import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AttendanceAnomaliesPanel } from "@/components/attendance-anomalies/attendance-anomalies-panel";
import {
  fetchAttendanceAnomalyMonth,
  markAttendanceReviewed
} from "@/lib/repositories/attendance-anomalies";

vi.mock("@/lib/repositories/attendance-anomalies", () => ({
  fetchAttendanceAnomalyMonth: vi.fn(),
  markAttendanceReviewed: vi.fn()
}));

const mockedFetch = vi.mocked(fetchAttendanceAnomalyMonth);
const mockedReview = vi.mocked(markAttendanceReviewed);

describe("AttendanceAnomaliesPanel", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows raw punches and lets the owner confirm an anomaly", async () => {
    mockedFetch.mockResolvedValue({
      month: "2026-07",
      locked: false,
      reconciliation: { considered: 1, applied: 1, skippedLocked: 0 },
      rows: [
        {
          id: "day-1",
          employeeId: "employee-1",
          employeeCode: "E001",
          employeeName: "小薇",
          workDate: "2026-07-21",
          dayStatus: "worked",
          attendanceSource: "staff",
          calculationStatus: "ready",
          reviewStatus: "unreviewed",
          anomalyCodes: ["late"],
          scheduledStart: "09:00",
          scheduledEnd: "18:00",
          plannedBreakMinutes: 60,
          actualBreakMinutes: 60,
          actualWorkMinutes: 480,
          payableWorkMinutes: 480,
          manualAdjusted: false,
          memo: "",
          punches: [
            {
              id: "punch-1",
              type: "clock_in",
              occurredAt: "2026-07-21T00:06:00.000Z"
            },
            {
              id: "punch-2",
              type: "clock_out",
              occurredAt: "2026-07-21T09:06:00.000Z"
            }
          ]
        }
      ]
    });
    mockedReview.mockResolvedValue(1);

    render(<AttendanceAnomaliesPanel />);

    expect(await screen.findByText("小薇")).toBeTruthy();
    expect(screen.getAllByText("迟到 / 遅刻")).toHaveLength(2);
    expect(screen.getByText("上班 09:06")).toBeTruthy();

    await userEvent.click(
      screen.getByRole("button", { name: "确认此记录：小薇 2026-07-21" })
    );

    await waitFor(() => expect(mockedReview).toHaveBeenCalledWith(["day-1"]));
    await waitFor(() => expect(screen.getAllByText("已确认").length).toBeGreaterThan(1));
  });
});
