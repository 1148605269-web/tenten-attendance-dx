import type { EmploymentType } from "@/types/employee";

export type PayrollCalculationInput = {
  employmentType: EmploymentType;
  payableWorkMinutes: number;
  hourlyRateYen?: number | null;
  monthlySalaryYen?: number | null;
  requiredMonthlyMinutes?: number | null;
  overtimeHourlyRateYen?: number | null;
  absenceDeductionYen?: number;
};

export type PayrollCalculation = {
  basePayYen: number;
  overtimeMinutes: number;
  overtimePayYen: number;
  absenceDeductionYen: number;
  grossPayYen: number;
};

export type PayrollPeriodStatus = "draft" | "confirmed";
