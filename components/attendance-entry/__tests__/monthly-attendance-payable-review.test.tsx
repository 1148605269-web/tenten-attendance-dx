import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MonthlyAttendancePanel } from "@/components/attendance-entry/monthly-attendance-panel";
import { useEmployees } from "@/hooks/use-employees";
import {
  fetchAttendanceMonthMeta,
  fetchMonthlyAttendance
} from "@/lib/repositories/monthly-attendance";
import { reviewPayableWorkDay } from "@/lib/repositories/payable-adjustments";

vi.mock("@/hooks/use-employees", () => ({ useEmployees: vi.fn() }));
vi.mock("@/lib/repositories/monthly-attendance", () => ({
  fetchAttendanceMonthMeta: vi.fn(),
  fetchMonthlyAttendance: vi.fn(),
  saveAttendanceDay: vi.fn()
}));
vi.mock("@/lib/repositories/payable-adjustments", () => ({
  confirmNormalPayableWork: vi.fn(),
  fetchPayableAdjustmentHistory: vi.fn(),
  reviewPayableWorkDay: vi.fn()
}));

describe("MonthlyAttendancePanel payable review", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("keeps staff actual time read-only and confirms the owner's 15-minute choice", async () => {
    vi.mocked(useEmployees).mockReturnValue({
      employees: [{ id: "employee-1", employeeId: "E001", name: "小薇", isActive: true }],
      isLoading: false,
      error: "",
      refresh: vi.fn()
    });
    vi.mocked(fetchAttendanceMonthMeta).mockResolvedValue({
      progress: { "employee-1": 1 },
      daysInMonth: 31,
      locked: false
    });
    vi.mocked(fetchMonthlyAttendance).mockResolvedValue([{
      id: "day-1",
      date: "2026-07-21",
      status: "worked",
      breakMinutes: 60,
      actualWorkMinutes: 488,
      payableWorkMinutes: 488,
      manualAdjusted: false,
      handwrittenCorrection: false,
      memo: "",
      segments: [{ id: "segment-1", position: 0, clockIn: "09:00", clockOut: "18:08" }],
      attendanceSource: "staff",
      calculationStatus: "ready",
      reviewStatus: "reviewed",
      anomalyCodes: [],
      actualBreakMinutes: 60,
      payableReviewStatus: "unreviewed",
      payableReviewedAt: null,
      scheduledStart: "09:00",
      scheduledEnd: "18:00",
      plannedBreakMinutes: 60
    }]);
    vi.mocked(reviewPayableWorkDay).mockResolvedValue({
      payableWorkMinutes: 495,
      manualAdjusted: true,
      payableReviewStatus: "reviewed",
      payableReviewedAt: "2026-07-21T10:00:00.000Z"
    });

    render(<MonthlyAttendancePanel />);
    expect(await screen.findByText("实际 09:00–18:08")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /向上8:15/ }));
    await userEvent.type(screen.getByPlaceholderText("调整原因（必填）"), "按15分钟向上确认");
    await userEvent.click(screen.getByRole("button", { name: "确认" }));

    await waitFor(() => expect(reviewPayableWorkDay).toHaveBeenCalledWith({
      attendanceDayId: "day-1",
      newMinutes: 495,
      reason: "按15分钟向上确认"
    }));
    expect(await screen.findByText("计薪已确认")).toBeTruthy();
  });
});
