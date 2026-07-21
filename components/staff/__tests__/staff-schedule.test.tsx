import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StaffScheduleView } from "@/components/staff/staff-schedule-view";

describe("StaffScheduleView", () => {
  it("shows only the supplied employee schedule and keeps the Japanese helper labels", () => {
    render(
      <StaffScheduleView
        employeeName="小薇"
        weekStart="2026-07-20"
        today="2026-07-21"
        shifts={[
          {
            employeeId: "employee-1",
            workDate: "2026-07-21",
            startMinutes: 600,
            endMinutes: 1095,
            plannedBreakMinutes: 45,
            isDayOff: false
          },
          {
            employeeId: "employee-1",
            workDate: "2026-07-22",
            startMinutes: null,
            endMinutes: null,
            plannedBreakMinutes: 0,
            isDayOff: true
          }
        ]}
      />
    );

    expect(screen.getByRole("heading", { name: "小薇，今天的排班" })).toBeTruthy();
    expect(screen.getAllByText("10:00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("18:15").length).toBeGreaterThan(0);
    expect(screen.getAllByText("休息 45 分钟")).toHaveLength(2);
    expect(screen.getByText("休息日 / 休日")).toBeTruthy();
    expect(screen.getAllByTestId("schedule-day")).toHaveLength(7);
  });
});
