import "server-only";

import { mondayOfWeek } from "@/lib/scheduling/time-axis";
import {
  planAttendanceReconciliation,
  type AttendanceReconciliationContext
} from "@/lib/staff-attendance/reconciliation-service";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { Database, Json } from "@/types/database";
import type { StaffPunchEvent, StaffScheduleShift } from "@/types/staff-attendance";

type AccountRow = Database["public"]["Tables"]["staff_accounts"]["Row"];
type PunchRow = Database["public"]["Tables"]["punch_events"]["Row"];
type ShiftRow = Database["public"]["Tables"]["schedule_shifts"]["Row"];

function dateDistance(from: string, to: string) {
  return Math.round(
    (Date.parse(`${to}T12:00:00.000Z`) - Date.parse(`${from}T12:00:00.000Z`)) /
      86_400_000
  );
}

function contextKey(accountId: string, workDate: string) {
  return `${accountId}:${workDate}`;
}

export async function runOwnerAttendanceReconciliation(input: {
  ownerUserId: string;
  dateFrom: string;
  dateTo: string;
}) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.dateFrom) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(input.dateTo) ||
    !Number.isFinite(dateDistance(input.dateFrom, input.dateTo)) ||
    dateDistance(input.dateFrom, input.dateTo) < 0 ||
    dateDistance(input.dateFrom, input.dateTo) > 62
  ) {
    throw new Error("Invalid reconciliation date range");
  }

  const admin = getSupabaseAdmin();
  const [accountsResult, settingsResult, punchesResult, weeksResult, locksResult, daysResult] =
    await Promise.all([
      admin
        .from("staff_accounts")
        .select("*")
        .eq("user_id", input.ownerUserId)
        .eq("is_active", true)
        .not("auth_user_id", "is", null),
      admin
        .from("attendance_settings")
        .select("late_tolerance_minutes, early_tolerance_minutes")
        .eq("user_id", input.ownerUserId)
        .maybeSingle(),
      admin
        .from("punch_events")
        .select("*")
        .eq("user_id", input.ownerUserId)
        .gte("work_date", input.dateFrom)
        .lte("work_date", input.dateTo)
        .order("occurred_at"),
      admin
        .from("schedule_weeks")
        .select("id")
        .eq("user_id", input.ownerUserId)
        .eq("status", "published")
        .gte("week_start", mondayOfWeek(input.dateFrom))
        .lte("week_start", input.dateTo),
      admin
        .from("payroll_periods")
        .select("payroll_month")
        .eq("user_id", input.ownerUserId)
        .eq("status", "confirmed")
        .gte("payroll_month", `${input.dateFrom.slice(0, 7)}-01`)
        .lte("payroll_month", `${input.dateTo.slice(0, 7)}-01`),
      admin
        .from("attendance_days")
        .select("employee_id, work_date, attendance_source")
        .eq("user_id", input.ownerUserId)
        .gte("work_date", input.dateFrom)
        .lte("work_date", input.dateTo)
    ]);

  for (const result of [
    accountsResult,
    settingsResult,
    punchesResult,
    weeksResult,
    locksResult,
    daysResult
  ]) {
    if (result.error) throw new Error(result.error.message);
  }

  const weekIds = (weeksResult.data ?? []).map((week) => week.id);
  let shiftRows: ShiftRow[] = [];
  if (weekIds.length > 0) {
    const { data, error } = await admin
      .from("schedule_shifts")
      .select("*")
      .in("schedule_week_id", weekIds)
      .gte("work_date", input.dateFrom)
      .lte("work_date", input.dateTo);
    if (error) throw new Error(error.message);
    shiftRows = (data ?? []) as ShiftRow[];
  }

  const accounts = (accountsResult.data ?? []) as AccountRow[];
  const accountById = new Map(accounts.map((account) => [account.id, account]));
  const accountByEmployee = new Map(
    accounts.map((account) => [account.employee_id, account])
  );
  const eventsByContext = new Map<string, Array<StaffPunchEvent & { id: string }>>();
  for (const row of (punchesResult.data ?? []) as PunchRow[]) {
    const account = accountById.get(row.staff_account_id);
    if (!account) continue;
    const key = contextKey(account.id, row.work_date);
    const events = eventsByContext.get(key) ?? [];
    events.push({ id: row.id, type: row.event_type, occurredAt: row.occurred_at });
    eventsByContext.set(key, events);
  }

  const shiftsByEmployeeDate = new Map<string, StaffScheduleShift>();
  for (const row of shiftRows) {
    shiftsByEmployeeDate.set(`${row.employee_id}:${row.work_date}`, {
      id: row.id,
      workDate: row.work_date,
      plannedStart: row.planned_start?.slice(0, 5) ?? null,
      plannedEnd: row.planned_end?.slice(0, 5) ?? null,
      plannedBreakMinutes: row.planned_break_minutes,
      isDayOff: row.is_day_off
    });
  }

  const ownerAdjusted = new Set(
    (daysResult.data ?? [])
      .filter((day) => day.attendance_source === "manual" || day.attendance_source === "mixed")
      .map((day) => `${day.employee_id}:${day.work_date}`)
  );
  const contextKeys = new Set(eventsByContext.keys());
  for (const row of shiftRows) {
    if (row.is_day_off || ownerAdjusted.has(`${row.employee_id}:${row.work_date}`)) {
      continue;
    }
    const account = accountByEmployee.get(row.employee_id);
    if (account) contextKeys.add(contextKey(account.id, row.work_date));
  }

  const contexts: AttendanceReconciliationContext[] = [];
  for (const key of contextKeys) {
    const separator = key.lastIndexOf(":");
    const account = accountById.get(key.slice(0, separator));
    const workDate = key.slice(separator + 1);
    if (!account?.auth_user_id) continue;
    if (ownerAdjusted.has(`${account.employee_id}:${workDate}`)) continue;
    contexts.push({
      authUserId: account.auth_user_id,
      employeeId: account.employee_id,
      workDate,
      now: new Date(),
      settings: {
        lateToleranceMinutes: settingsResult.data?.late_tolerance_minutes ?? 5,
        earlyToleranceMinutes: settingsResult.data?.early_tolerance_minutes ?? 5
      },
      shift:
        shiftsByEmployeeDate.get(`${account.employee_id}:${workDate}`) ?? null,
      events: eventsByContext.get(key) ?? []
    });
  }

  const lockedMonths = new Set(
    (locksResult.data ?? []).map((period) => period.payroll_month.slice(0, 7))
  );
  const plan = planAttendanceReconciliation({ contexts, lockedMonths });
  const entries: Json = plan.writes.map((write) =>
    write.kind === "punch"
      ? {
          kind: "punch",
          staff_auth_user_id: write.authUserId,
          work_date: write.workDate,
          latest_punch_event_id: write.latestPunchEventId,
          calculation_status: write.calculationStatus,
          anomaly_codes: write.anomalies,
          actual_break_minutes: write.actualBreakMinutes,
          actual_work_minutes: write.actualWorkMinutes,
          segments: write.workSegments.map((segment) => ({
            clock_in: segment.start,
            clock_out: segment.end
          }))
        }
      : {
          kind: "missing",
          staff_auth_user_id: write.authUserId,
          work_date: write.workDate,
          schedule_shift_id: write.scheduleShiftId,
          anomaly_codes: write.anomalies
        }
  );

  if (plan.writes.length > 0) {
    const { error } = await admin.rpc("apply_attendance_reconciliation_batch", {
      p_entries: entries
    });
    if (error) throw new Error(error.message);
  }

  return {
    considered: contexts.length,
    applied: plan.writes.length,
    skippedLocked: plan.skippedLocked.length
  };
}
