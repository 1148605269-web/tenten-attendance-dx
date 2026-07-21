import { calculatePayroll } from "@/lib/payroll/calculate-payroll";
import { getAuthenticatedContext } from "@/lib/repositories/auth";
import {
  fetchEffectiveRates,
  fetchEmployees
} from "@/lib/repositories/employees";
import { getMonthDates } from "@/lib/repositories/monthly-attendance";
import type { CompensationRate, Employee } from "@/types/employee";
import type { PayrollPeriodStatus } from "@/types/payroll";

export type PayrollViewEntry = {
  id: string;
  employee: Employee;
  rate: CompensationRate;
  actualWorkMinutes: number;
  payableWorkMinutes: number;
  overtimeMinutes: number;
  basePayYen: number;
  overtimePayYen: number;
  absenceDeductionYen: number;
  absenceDeductionMemo: string;
  grossPayYen: number;
  incompleteDays: number;
};

export type PayrollMonthData = {
  periodId: string;
  month: string;
  status: PayrollPeriodStatus;
  confirmedAt: string | null;
  entries: PayrollViewEntry[];
  issues: string[];
};

type PayrollEntryRow = {
  id: string;
  employee_id: string;
  absence_deduction_yen: number;
  absence_deduction_memo: string | null;
};

export async function buildPayrollDraft(month: string): Promise<PayrollMonthData> {
  const { supabase, user } = await getAuthenticatedContext();
  const employees = await fetchEmployees(false);
  const rates = await fetchEffectiveRates(month);
  const dates = getMonthDates(month);
  const { data: period, error: periodError } = await supabase
    .from("payroll_periods")
    .upsert(
      { user_id: user.id, payroll_month: `${month}-01` },
      { onConflict: "user_id,payroll_month" }
    )
    .select("*")
    .single();

  if (periodError || !period) throw new Error(periodError?.message || "工资月份创建失败 / 給与月を作成できませんでした");

  const { data: dayRows, error: dayError } = await supabase
    .from("attendance_days")
    .select("employee_id, work_date, day_status, actual_work_minutes, payable_work_minutes, calculation_status, review_status, anomaly_codes, payable_review_status")
    .gte("work_date", dates[0])
    .lte("work_date", dates.at(-1)!);
  if (dayError) throw new Error(dayError.message);

  const { data: existingRows, error: existingError } = await supabase
    .from("payroll_entries")
    .select("id, employee_id, absence_deduction_yen, absence_deduction_memo")
    .eq("payroll_period_id", period.id);
  if (existingError) throw new Error(existingError.message);
  const existing = new Map(
    ((existingRows ?? []) as PayrollEntryRow[]).map((row) => [row.employee_id, row])
  );

  const issues: string[] = [];
  const prepared = employees.flatMap((employee) => {
    const rate = rates.get(employee.id);
    if (!rate) {
      issues.push(`${employee.name}：没有${month}有效工资标准 / 有効な給与条件がありません`);
      return [];
    }

    const employeeDays = (dayRows ?? []).filter((row) => row.employee_id === employee.id);
    const completedDates = new Set(
      employeeDays.filter((row) => row.day_status !== "pending").map((row) => row.work_date)
    );
    const incompleteDays = dates.length - completedDates.size;
    if (incompleteDays > 0) {
      issues.push(`${employee.name}：还有${incompleteDays}天未填写 / 未入力が${incompleteDays}日あります`);
    }
    const calculationPending = employeeDays.filter(
      (row) => row.day_status !== "pending" && row.calculation_status !== "ready"
    ).length;
    if (calculationPending > 0) {
      issues.push(`${employee.name}：还有${calculationPending}天打卡计算需要处理`);
    }
    const anomalyPending = employeeDays.filter(
      (row) => row.anomaly_codes.length > 0 && row.review_status !== "reviewed"
    ).length;
    if (anomalyPending > 0) {
      issues.push(`${employee.name}：还有${anomalyPending}天异常尚未确认`);
    }
    const payablePending = employeeDays.filter(
      (row) => row.day_status !== "pending" && row.payable_review_status !== "reviewed"
    ).length;
    if (payablePending > 0) {
      issues.push(`${employee.name}：还有${payablePending}天计薪工时尚未确认`);
    }
    const actualWorkMinutes = employeeDays.reduce((sum, row) => sum + row.actual_work_minutes, 0);
    const payableWorkMinutes = employeeDays.reduce((sum, row) => sum + row.payable_work_minutes, 0);
    const previous = existing.get(employee.id);
    const calculation = calculatePayroll({
      employmentType: rate.employmentType,
      payableWorkMinutes,
      hourlyRateYen: rate.hourlyRateYen,
      monthlySalaryYen: rate.monthlySalaryYen,
      requiredMonthlyMinutes: rate.requiredMonthlyMinutes,
      overtimeHourlyRateYen: rate.overtimeHourlyRateYen,
      absenceDeductionYen: previous?.absence_deduction_yen ?? 0
    });

    return [{
      employee,
      rate,
      incompleteDays,
      actualWorkMinutes,
      payableWorkMinutes,
      absenceDeductionMemo: previous?.absence_deduction_memo ?? "",
      ...calculation
    }];
  });

  if (period.status !== "confirmed" && prepared.length > 0) {
    const { error } = await supabase.from("payroll_entries").upsert(
      prepared.map((item) => ({
        user_id: user.id,
        payroll_period_id: period.id,
        employee_id: item.employee.id,
        employment_type_snapshot: item.rate.employmentType,
        hourly_rate_yen_snapshot: item.rate.hourlyRateYen,
        monthly_salary_yen_snapshot: item.rate.monthlySalaryYen,
        required_monthly_minutes_snapshot: item.rate.requiredMonthlyMinutes,
        overtime_hourly_rate_yen_snapshot: item.rate.overtimeHourlyRateYen,
        actual_work_minutes: item.actualWorkMinutes,
        payable_work_minutes: item.payableWorkMinutes,
        overtime_minutes: item.overtimeMinutes,
        base_pay_yen: item.basePayYen,
        overtime_pay_yen: item.overtimePayYen,
        absence_deduction_yen: item.absenceDeductionYen,
        absence_deduction_memo: item.absenceDeductionMemo || null,
        gross_pay_yen: item.grossPayYen,
        calculated_at: new Date().toISOString()
      })),
      { onConflict: "payroll_period_id,employee_id" }
    );
    if (error) throw new Error(error.message);
  }

  const { data: savedRows, error: savedError } = await supabase
    .from("payroll_entries")
    .select("*")
    .eq("payroll_period_id", period.id);
  if (savedError) throw new Error(savedError.message);
  const savedByEmployee = new Map((savedRows ?? []).map((row) => [row.employee_id, row]));

  return {
    periodId: period.id,
    month,
    status: period.status,
    confirmedAt: period.confirmed_at,
    issues,
    entries: prepared.map((item) => {
      const row = savedByEmployee.get(item.employee.id);
      return {
        id: row?.id ?? "",
        ...item,
        actualWorkMinutes: row?.actual_work_minutes ?? item.actualWorkMinutes,
        payableWorkMinutes: row?.payable_work_minutes ?? item.payableWorkMinutes,
        overtimeMinutes: row?.overtime_minutes ?? item.overtimeMinutes,
        basePayYen: row?.base_pay_yen ?? item.basePayYen,
        overtimePayYen: row?.overtime_pay_yen ?? item.overtimePayYen,
        absenceDeductionYen: row?.absence_deduction_yen ?? item.absenceDeductionYen,
        absenceDeductionMemo: row?.absence_deduction_memo ?? item.absenceDeductionMemo,
        grossPayYen: row?.gross_pay_yen ?? item.grossPayYen
      };
    })
  };
}

export async function saveAbsenceDeduction(entryId: string, amount: number, memo: string) {
  const { supabase } = await getAuthenticatedContext();
  const { data: row, error: readError } = await supabase
    .from("payroll_entries")
    .select("base_pay_yen, overtime_pay_yen")
    .eq("id", entryId)
    .single();
  if (readError || !row) throw new Error(readError?.message || "工资条不存在 / 給与明細がありません");
  const deduction = Math.max(0, Math.trunc(amount));
  const grossPay = Math.max(row.base_pay_yen + row.overtime_pay_yen - deduction, 0);
  const { error } = await supabase
    .from("payroll_entries")
    .update({
      absence_deduction_yen: deduction,
      absence_deduction_memo: memo || null,
      gross_pay_yen: grossPay,
      calculated_at: new Date().toISOString()
    })
    .eq("id", entryId);
  if (error) throw new Error(error.message);
}

export async function confirmPayrollPeriod(periodId: string) {
  const { supabase } = await getAuthenticatedContext();
  const { error } = await supabase.rpc("confirm_payroll_period", { p_period_id: periodId });
  if (error) throw new Error(error.message);
}

export async function unlockPayrollPeriod(periodId: string) {
  const { supabase } = await getAuthenticatedContext();
  const { error } = await supabase.rpc("unlock_payroll_period", { p_period_id: periodId });
  if (error) throw new Error(error.message);
}
