import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AttendanceRuleSettingsPanel } from "@/components/settings/attendance-rule-settings-panel";
import {
  fetchAttendanceRuleSettings,
  reconcileAttendanceRange,
  saveAttendanceRuleSettings
} from "@/lib/repositories/attendance-settings";

vi.mock("@/lib/repositories/attendance-settings", () => ({
  fetchAttendanceRuleSettings: vi.fn(),
  reconcileAttendanceRange: vi.fn(),
  saveAttendanceRuleSettings: vi.fn()
}));

describe("AttendanceRuleSettingsPanel", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("saves independent tolerances and recalculates the current month", async () => {
    vi.mocked(fetchAttendanceRuleSettings).mockResolvedValue({
      lateToleranceMinutes: 5,
      earlyToleranceMinutes: 8,
      updatedAt: null
    });
    vi.mocked(saveAttendanceRuleSettings).mockResolvedValue({
      lateToleranceMinutes: 6,
      earlyToleranceMinutes: 8,
      updatedAt: "2026-07-21T00:00:00.000Z"
    });
    vi.mocked(reconcileAttendanceRange).mockResolvedValue({
      considered: 2,
      applied: 2,
      skippedLocked: 0
    });

    render(<AttendanceRuleSettingsPanel />);

    const lateInput = await screen.findByRole("spinbutton", {
      name: /迟到容许时间/
    });
    const earlyInput = screen.getByRole("spinbutton", { name: /早退容许时间/ });
    expect((lateInput as HTMLInputElement).value).toBe("5");
    expect((earlyInput as HTMLInputElement).value).toBe("8");

    await userEvent.clear(lateInput);
    await userEvent.type(lateInput, "6");
    await userEvent.click(screen.getByRole("button", { name: /保存规则/ }));

    await waitFor(() =>
      expect(saveAttendanceRuleSettings).toHaveBeenCalledWith({
        lateToleranceMinutes: 6,
        earlyToleranceMinutes: 8
      })
    );
    expect(reconcileAttendanceRange).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/本月已重新计算 2 天/)).toBeTruthy();
  });
});
