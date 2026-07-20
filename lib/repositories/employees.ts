import { getAuthenticatedContext } from "@/lib/repositories/auth";
import type {
  CompensationRate,
  CompensationRateInput,
  Employee
} from "@/types/employee";

type EmployeeRow = {
  id: string;
  employee_id: string;
  name: string;
  is_active: boolean;
};

type RateRow = {
  id: string;
  employee_id: string;
  employment_type: "hourly" | "salaried";
  hourly_rate_yen: number | null;
  monthly_salary_yen: number | null;
  required_monthly_minutes: number | null;
  overtime_hourly_rate_yen: number | null;
  effective_month: string;
};

export function mapEmployee(row: EmployeeRow): Employee {
  return {
    id: row.id,
    employeeId: row.employee_id,
    name: row.name,
    isActive: row.is_active
  };
}

export function mapCompensationRate(row: RateRow): CompensationRate {
  return {
    id: row.id,
    employeeId: row.employee_id,
    employmentType: row.employment_type,
    hourlyRateYen: row.hourly_rate_yen,
    monthlySalaryYen: row.monthly_salary_yen,
    requiredMonthlyMinutes: row.required_monthly_minutes,
    overtimeHourlyRateYen: row.overtime_hourly_rate_yen,
    effectiveMonth: row.effective_month.slice(0, 7)
  };
}

export async function fetchEmployees(includeInactive = true) {
  const { supabase } = await getAuthenticatedContext();
  let query = supabase
    .from("employees")
    .select("id, employee_id, name, is_active")
    .order("employee_id");

  if (!includeInactive) {
    query = query.eq("is_active", true);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapEmployee(row as EmployeeRow));
}

export async function fetchCompensationHistory(employeeUuid?: string) {
  const { supabase } = await getAuthenticatedContext();
  let query = supabase
    .from("employee_compensation_rates")
    .select("*")
    .order("effective_month", { ascending: false });

  if (employeeUuid) query = query.eq("employee_id", employeeUuid);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapCompensationRate(row as RateRow));
}

export async function fetchEffectiveRates(month: string) {
  const rates = await fetchCompensationHistory();
  const byEmployee = new Map<string, CompensationRate>();

  for (const rate of rates) {
    if (rate.effectiveMonth <= month && !byEmployee.has(rate.employeeId)) {
      byEmployee.set(rate.employeeId, rate);
    }
  }

  return byEmployee;
}

function rateInsert(input: CompensationRateInput, employeeUuid: string, userId: string) {
  return {
    user_id: userId,
    employee_id: employeeUuid,
    employment_type: input.employmentType,
    hourly_rate_yen: input.employmentType === "hourly" ? input.hourlyRateYen : null,
    monthly_salary_yen: input.employmentType === "salaried" ? input.monthlySalaryYen : null,
    required_monthly_minutes:
      input.employmentType === "salaried" ? input.requiredMonthlyMinutes : null,
    overtime_hourly_rate_yen:
      input.employmentType === "salaried" ? input.overtimeHourlyRateYen : null,
    effective_month: `${input.effectiveMonth}-01`
  };
}

export async function createEmployeeWithRate(input: {
  employeeId: string;
  name: string;
  rate: CompensationRateInput;
}) {
  const { supabase, user } = await getAuthenticatedContext();
  const { data: employee, error: employeeError } = await supabase
    .from("employees")
    .insert({
      user_id: user.id,
      employee_id: input.employeeId.trim(),
      name: input.name.trim(),
      is_active: true
    })
    .select("id, employee_id, name, is_active")
    .single();

  if (employeeError || !employee) {
    throw new Error(employeeError?.message || "员工创建失败 / 従業員を登録できませんでした");
  }

  const { error: rateError } = await supabase
    .from("employee_compensation_rates")
    .insert(rateInsert(input.rate, employee.id, user.id));

  if (rateError) {
    await supabase.from("employees").delete().eq("id", employee.id);
    throw new Error(rateError.message);
  }

  return mapEmployee(employee as EmployeeRow);
}

export async function addCompensationRate(
  employeeUuid: string,
  input: CompensationRateInput
) {
  const { supabase, user } = await getAuthenticatedContext();
  const { data, error } = await supabase
    .from("employee_compensation_rates")
    .insert(rateInsert(input, employeeUuid, user.id))
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "工资标准保存失败 / 給与条件を保存できませんでした");
  return mapCompensationRate(data as RateRow);
}

export async function setEmployeeActive(employeeUuid: string, isActive: boolean) {
  const { supabase } = await getAuthenticatedContext();
  const { error } = await supabase
    .from("employees")
    .update({ is_active: isActive })
    .eq("id", employeeUuid);

  if (error) throw new Error(error.message);
}
