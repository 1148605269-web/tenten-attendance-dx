import { getAuthenticatedContext } from "@/lib/repositories/auth";
import { reconcileAttendanceRange } from "@/lib/repositories/attendance-settings";
import type { Database } from "@/types/database";
import type {
  AttendanceAnomalyMonth,
  AttendanceAnomalyPunch,
  AttendanceAnomalyRow
} from "@/types/attendance-anomaly";
import type { StaffAttendanceAnomalyCode } from "@/types/staff-attendance";

type AttendanceDayRow = Database["public"]["Tables"]["attendance_days"]["Row"];
type EmployeeRow = Database["public"]["Tables"]["employees"]["Row"];
type PunchRow = Database["public"]["Tables"]["punch_events"]["Row"];
type ShiftRow = Database["public"]["Tables"]["schedule_shifts"]["Row"];

export function attendanceMonthRange(month: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("月份格式无效");
  const [year, monthNumber] = month.split("-").map(Number);
  if (monthNumber < 1 || monthNumber > 12) throw new Error("月份格式无效");
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return {
    from: `${month}-01`,
    to: `${month}-${String(lastDay).padStart(2, "0")}`
  };
}

function timeText(value: string | null) {
  return value ? value.slice(0, 5) : null;
}

export async function fetchAttendanceAnomalyMonth(
  month: string
): Promise<AttendanceAnomalyMonth> {
  const range = attendanceMonthRange(month);
  const reconciliation = await reconcileAttendanceRange(range.from, range.to);
  const { supabase } = await getAuthenticatedContext();
  const [employeesResult, daysResult, punchesResult, periodResult] = await Promise.all([
    supabase
      .from("employees")
      .select("id, employee_id, name, is_active")
      .order("employee_id"),
    supabase
      .from("attendance_days")
      .select("*")
      .gte("work_date", range.from)
      .lte("work_date", range.to)
      .order("work_date")
      .order("employee_id"),
    supabase
      .from("punch_events")
      .select("*")
      .gte("work_date", range.from)
      .lte("work_date", range.to)
      .order("occurred_at"),
    supabase
      .from("payroll_periods")
      .select("status")
      .eq("payroll_month", `${month}-01`)
      .maybeSingle()
  ]);

  for (const result of [employeesResult, daysResult, punchesResult, periodResult]) {
    if (result.error) throw new Error(result.error.message);
  }

  const employees = (employeesResult.data ?? []) as EmployeeRow[];
  const days = (daysResult.data ?? []) as AttendanceDayRow[];
  const punches = (punchesResult.data ?? []) as PunchRow[];
  const shiftIds = days
    .map((day) => day.schedule_shift_id)
    .filter((id): id is string => Boolean(id));
  let shifts: ShiftRow[] = [];
  if (shiftIds.length > 0) {
    const { data, error } = await supabase
      .from("schedule_shifts")
      .select("*")
      .in("id", shiftIds);
    if (error) throw new Error(error.message);
    shifts = (data ?? []) as ShiftRow[];
  }

  const employeeById = new Map(employees.map((employee) => [employee.id, employee]));
  const shiftById = new Map(shifts.map((shift) => [shift.id, shift]));
  const punchesByDay = new Map<string, AttendanceAnomalyPunch[]>();
  for (const punch of punches) {
    const key = `${punch.employee_id}:${punch.work_date}`;
    const values = punchesByDay.get(key) ?? [];
    values.push({ id: punch.id, type: punch.event_type, occurredAt: punch.occurred_at });
    punchesByDay.set(key, values);
  }

  const rows: AttendanceAnomalyRow[] = days.map((day) => {
    const employee = employeeById.get(day.employee_id);
    const shift = day.schedule_shift_id ? shiftById.get(day.schedule_shift_id) : null;
    return {
      id: day.id,
      employeeId: day.employee_id,
      employeeCode: employee?.employee_id ?? "—",
      employeeName: employee?.name ?? "已停用员工",
      workDate: day.work_date,
      dayStatus: day.day_status,
      attendanceSource: day.attendance_source,
      calculationStatus: day.calculation_status,
      reviewStatus: day.review_status,
      anomalyCodes: day.anomaly_codes as StaffAttendanceAnomalyCode[],
      scheduledStart: timeText(shift?.planned_start ?? null),
      scheduledEnd: timeText(shift?.planned_end ?? null),
      plannedBreakMinutes: shift?.planned_break_minutes ?? 0,
      actualBreakMinutes: day.actual_break_minutes,
      actualWorkMinutes: day.actual_work_minutes,
      payableWorkMinutes: day.payable_work_minutes,
      manualAdjusted: day.manual_adjusted,
      memo: day.memo ?? "",
      punches: punchesByDay.get(`${day.employee_id}:${day.work_date}`) ?? []
    };
  });

  return {
    month,
    locked: periodResult.data?.status === "confirmed",
    rows,
    reconciliation
  };
}

export async function markAttendanceReviewed(ids: string[]) {
  if (ids.length === 0) return 0;
  const { supabase } = await getAuthenticatedContext();
  const { data, error } = await supabase
    .from("attendance_days")
    .update({ review_status: "reviewed" })
    .in("id", ids)
    .select("id");
  if (error) throw new Error(error.message);
  return data?.length ?? 0;
}
