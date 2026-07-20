import { describe, expect, it } from "vitest";

import { calculatePayroll } from "@/lib/payroll/calculate-payroll";

describe("calculatePayroll", () => {
  it("calculates hourly pay from payable minutes", () => {
    expect(
      calculatePayroll({
        employmentType: "hourly",
        payableWorkMinutes: 488,
        hourlyRateYen: 1200
      }).grossPayYen
    ).toBe(9760);
  });

  it("uses manually adjusted payable minutes", () => {
    expect(
      calculatePayroll({
        employmentType: "hourly",
        payableWorkMinutes: 495,
        hourlyRateYen: 1200
      }).grossPayYen
    ).toBe(9900);
  });

  it("adds salaried overtime above monthly required minutes", () => {
    expect(
      calculatePayroll({
        employmentType: "salaried",
        payableWorkMinutes: 320 * 60,
        monthlySalaryYen: 300000,
        requiredMonthlyMinutes: 300 * 60,
        overtimeHourlyRateYen: 1300,
        absenceDeductionYen: 0
      })
    ).toEqual({
      basePayYen: 300000,
      overtimeMinutes: 1200,
      overtimePayYen: 26000,
      absenceDeductionYen: 0,
      grossPayYen: 326000
    });
  });

  it("subtracts a manual absence deduction without going negative", () => {
    expect(
      calculatePayroll({
        employmentType: "salaried",
        payableWorkMinutes: 100,
        monthlySalaryYen: 10000,
        requiredMonthlyMinutes: 300 * 60,
        overtimeHourlyRateYen: 1300,
        absenceDeductionYen: 12000
      }).grossPayYen
    ).toBe(0);
  });
});
