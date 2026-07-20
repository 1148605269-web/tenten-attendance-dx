import { getAuthenticatedContext } from "@/lib/repositories/auth";
import { fetchEmployees } from "@/lib/repositories/employees";

export type AnnualMonthValue = {
  month: number;
  payableWorkMinutes: number;
  grossPayYen: number;
  status: "confirmed" | "missing";
};

export type AnnualEmployeeRow = {
  employeeId: string;
  employeeCode: string;
  name: string;
  months: AnnualMonthValue[];
  totalMinutes: number;
  totalGrossPayYen: number;
};

export type AnnualDetailRow = {
  month: string;
  employeeCode: string;
  name: string;
  employmentType: "hourly" | "salaried";
  actualWorkMinutes: number;
  payableWorkMinutes: number;
  basePayYen: number;
  overtimeMinutes: number;
  overtimePayYen: number;
  absenceDeductionYen: number;
  grossPayYen: number;
  confirmedAt: string;
};

export type AnnualReport = {
  year: number;
  employees: AnnualEmployeeRow[];
  details: AnnualDetailRow[];
};

export async function fetchAnnualReport(year: number): Promise<AnnualReport> {
  const { supabase } = await getAuthenticatedContext();
  const employees = await fetchEmployees(true);
  const { data: periods, error: periodsError } = await supabase
    .from("payroll_periods")
    .select("id, payroll_month, status, confirmed_at")
    .gte("payroll_month", `${year}-01-01`)
    .lte("payroll_month", `${year}-12-01`)
    .eq("status", "confirmed");
  if (periodsError) throw new Error(periodsError.message);

  const periodIds = (periods ?? []).map((period) => period.id);
  let entries: Array<{
    employee_id: string;
    payroll_period_id: string;
    employment_type_snapshot: "hourly" | "salaried";
    actual_work_minutes: number;
    payable_work_minutes: number;
    base_pay_yen: number;
    overtime_minutes: number;
    overtime_pay_yen: number;
    absence_deduction_yen: number;
    gross_pay_yen: number;
  }> = [];

  if (periodIds.length > 0) {
    const { data, error } = await supabase
      .from("payroll_entries")
      .select("*")
      .in("payroll_period_id", periodIds);
    if (error) throw new Error(error.message);
    entries = data ?? [];
  }

  const periodMap = new Map((periods ?? []).map((period) => [period.id, period]));
  const entryByEmployeeMonth = new Map<string, (typeof entries)[number]>();
  for (const entry of entries) {
    const period = periodMap.get(entry.payroll_period_id);
    if (period) entryByEmployeeMonth.set(`${entry.employee_id}-${period.payroll_month.slice(5, 7)}`, entry);
  }

  const employeeRows = employees.map((employee) => {
    const months = Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      const entry = entryByEmployeeMonth.get(`${employee.id}-${String(month).padStart(2, "0")}`);
      return {
        month,
        payableWorkMinutes: entry?.payable_work_minutes ?? 0,
        grossPayYen: entry?.gross_pay_yen ?? 0,
        status: entry ? "confirmed" as const : "missing" as const
      };
    });
    return {
      employeeId: employee.id,
      employeeCode: employee.employeeId,
      name: employee.name,
      months,
      totalMinutes: months.reduce((sum, month) => sum + month.payableWorkMinutes, 0),
      totalGrossPayYen: months.reduce((sum, month) => sum + month.grossPayYen, 0)
    };
  });

  const employeeMap = new Map(employees.map((employee) => [employee.id, employee]));
  const details = entries.flatMap((entry) => {
    const period = periodMap.get(entry.payroll_period_id);
    const employee = employeeMap.get(entry.employee_id);
    if (!period || !employee) return [];
    return [{
      month: period.payroll_month.slice(0, 7),
      employeeCode: employee.employeeId,
      name: employee.name,
      employmentType: entry.employment_type_snapshot,
      actualWorkMinutes: entry.actual_work_minutes,
      payableWorkMinutes: entry.payable_work_minutes,
      basePayYen: entry.base_pay_yen,
      overtimeMinutes: entry.overtime_minutes,
      overtimePayYen: entry.overtime_pay_yen,
      absenceDeductionYen: entry.absence_deduction_yen,
      grossPayYen: entry.gross_pay_yen,
      confirmedAt: period.confirmed_at ?? ""
    }];
  }).sort((a, b) => a.month.localeCompare(b.month) || a.employeeCode.localeCompare(b.employeeCode));

  return { year, employees: employeeRows, details };
}
