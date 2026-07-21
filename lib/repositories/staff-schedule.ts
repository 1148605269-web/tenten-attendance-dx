import { getAuthenticatedContext } from "@/lib/repositories/auth";
import { mondayOfWeek, timeToMinutes } from "@/lib/scheduling/time-axis";
import { getTokyoBusinessDate } from "@/lib/staff-attendance/time";
import type { Database } from "@/types/database";
import type { ScheduleShiftDraft, ScheduleWeekVersion } from "@/types/schedule";

type StaffAccountRow =
  Database["public"]["Tables"]["staff_accounts"]["Row"];
type ScheduleWeekRow =
  Database["public"]["Tables"]["schedule_weeks"]["Row"];
type ScheduleShiftRow =
  Database["public"]["Tables"]["schedule_shifts"]["Row"];

export type StaffScheduleData = {
  employeeName: string;
  employeeLoginId: string;
  staffAccount: Pick<StaffAccountRow, "id" | "user_id" | "employee_id">;
  week: ScheduleWeekVersion | null;
  shifts: ScheduleShiftDraft[];
  unread: boolean;
};

function mapWeek(row: ScheduleWeekRow): ScheduleWeekVersion {
  return {
    id: row.id,
    weekStart: row.week_start,
    revision: row.revision,
    status: row.status,
    publishedAt: row.published_at
  };
}

function mapShift(row: ScheduleShiftRow): ScheduleShiftDraft {
  return {
    id: row.id,
    employeeId: row.employee_id,
    workDate: row.work_date,
    startMinutes: timeToMinutes(row.planned_start),
    endMinutes: timeToMinutes(row.planned_end),
    plannedBreakMinutes: row.planned_break_minutes,
    isDayOff: row.is_day_off
  };
}

export async function fetchStaffSchedule(): Promise<StaffScheduleData> {
  const { supabase, user } = await getAuthenticatedContext();
  if (user.app_metadata.account_type !== "staff") {
    throw new Error("这不是员工账号 / スタッフアカウントではありません");
  }

  const { data: account, error: accountError } = await supabase
    .from("staff_accounts")
    .select("*")
    .eq("auth_user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();
  if (accountError) throw new Error(accountError.message);
  if (!account) throw new Error("员工端已停用，请联系老板。");

  const typedAccount = account as StaffAccountRow;
  const weekStart = mondayOfWeek(getTokyoBusinessDate(new Date()));
  const [employeeResult, weekResult] = await Promise.all([
    supabase
      .from("employees")
      .select("employee_id, name")
      .eq("id", typedAccount.employee_id)
      .eq("is_active", true)
      .maybeSingle(),
    supabase
      .from("schedule_weeks")
      .select("*")
      .eq("user_id", typedAccount.user_id)
      .eq("week_start", weekStart)
      .eq("status", "published")
      .maybeSingle()
  ]);

  if (employeeResult.error) throw new Error(employeeResult.error.message);
  if (!employeeResult.data) throw new Error("员工资料不可用，请联系老板。");
  if (weekResult.error) throw new Error(weekResult.error.message);

  const week = weekResult.data as ScheduleWeekRow | null;
  if (!week) {
    return {
      employeeName: employeeResult.data.name,
      employeeLoginId: employeeResult.data.employee_id,
      staffAccount: {
        id: typedAccount.id,
        user_id: typedAccount.user_id,
        employee_id: typedAccount.employee_id
      },
      week: null,
      shifts: [],
      unread: false
    };
  }

  const [shiftsResult, readResult] = await Promise.all([
    supabase
      .from("schedule_shifts")
      .select("*")
      .eq("schedule_week_id", week.id)
      .eq("employee_id", typedAccount.employee_id)
      .order("work_date"),
    supabase
      .from("employee_schedule_reads")
      .select("id, read_at")
      .eq("staff_account_id", typedAccount.id)
      .eq("schedule_week_id", week.id)
      .maybeSingle()
  ]);

  if (shiftsResult.error) throw new Error(shiftsResult.error.message);
  if (readResult.error) throw new Error(readResult.error.message);

  return {
    employeeName: employeeResult.data.name,
    employeeLoginId: employeeResult.data.employee_id,
    staffAccount: {
      id: typedAccount.id,
      user_id: typedAccount.user_id,
      employee_id: typedAccount.employee_id
    },
    week: mapWeek(week),
    shifts: ((shiftsResult.data ?? []) as ScheduleShiftRow[]).map(mapShift),
    unread: !readResult.data
  };
}

export async function markStaffScheduleRead(data: StaffScheduleData) {
  if (!data.week) return;
  const { supabase } = await getAuthenticatedContext();
  const { error } = await supabase.from("employee_schedule_reads").upsert(
    {
      user_id: data.staffAccount.user_id,
      employee_id: data.staffAccount.employee_id,
      staff_account_id: data.staffAccount.id,
      schedule_week_id: data.week.id,
      read_at: new Date().toISOString()
    },
    { onConflict: "staff_account_id,schedule_week_id" }
  );

  if (error) throw new Error(error.message);
}
