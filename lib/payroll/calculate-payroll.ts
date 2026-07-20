import type {
  PayrollCalculation,
  PayrollCalculationInput
} from "@/types/payroll";

export function roundYen(value: number) {
  return Math.round(value);
}

export function calculatePayroll(input: PayrollCalculationInput): PayrollCalculation {
  const payableMinutes = Math.max(0, Math.trunc(input.payableWorkMinutes));
  const absenceDeductionYen = Math.max(0, Math.trunc(input.absenceDeductionYen ?? 0));

  if (input.employmentType === "hourly") {
    const hourlyRate = Math.max(0, input.hourlyRateYen ?? 0);
    const basePayYen = roundYen((payableMinutes / 60) * hourlyRate);

    return {
      basePayYen,
      overtimeMinutes: 0,
      overtimePayYen: 0,
      absenceDeductionYen: 0,
      grossPayYen: basePayYen
    };
  }

  const basePayYen = Math.max(0, Math.trunc(input.monthlySalaryYen ?? 0));
  const requiredMinutes = Math.max(0, Math.trunc(input.requiredMonthlyMinutes ?? 0));
  const overtimeRate = Math.max(0, input.overtimeHourlyRateYen ?? 0);
  const overtimeMinutes = Math.max(payableMinutes - requiredMinutes, 0);
  const overtimePayYen = roundYen((overtimeMinutes / 60) * overtimeRate);
  const grossPayYen = Math.max(
    basePayYen + overtimePayYen - absenceDeductionYen,
    0
  );

  return {
    basePayYen,
    overtimeMinutes,
    overtimePayYen,
    absenceDeductionYen,
    grossPayYen
  };
}
