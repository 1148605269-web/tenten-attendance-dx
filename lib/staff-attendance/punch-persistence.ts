import "server-only";

import { getAllowedPunchActions, derivePunchState } from "@/lib/staff-attendance/punch-state";
import {
  buildStaffPunchSnapshot,
  type RecordedStaffPunch,
  type StaffPunchContext,
  type StaffPunchPersistence,
  type StaffPunchSnapshot
} from "@/lib/staff-attendance/punch-service";
import { getTokyoBusinessDate } from "@/lib/staff-attendance/time";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { Database, Json } from "@/types/database";
import type { StaffPunchAction, StaffPunchEvent, StaffScheduleShift } from "@/types/staff-attendance";

type PunchRow = Database["public"]["Tables"]["punch_events"]["Row"];
type StaffAccountRow = Database["public"]["Tables"]["staff_accounts"]["Row"];

function mapPunch(row: PunchRow): RecordedStaffPunch {
  return {
    id: row.id,
    type: row.event_type,
    occurredAt: row.occurred_at,
    requestId: row.request_id,
    workDate: row.work_date
  };
}

async function loadAccount(authUserId: string) {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("staff_accounts")
    .select("*")
    .eq("auth_user_id", authUserId)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Active staff account not found");
  return data as StaffAccountRow;
}

export async function loadStaffPunchContext(
  authUserId: string,
  workDate = getTokyoBusinessDate(new Date())
): Promise<StaffPunchContext & { allowedPublicIp: string | null }> {
  const admin = getSupabaseAdmin();
  const account = await loadAccount(authUserId);
  const monday = new Date(`${workDate}T12:00:00.000Z`);
  const weekday = monday.getUTCDay() || 7;
  monday.setUTCDate(monday.getUTCDate() - weekday + 1);
  const weekStart = monday.toISOString().slice(0, 10);

  const [settingsResult, eventsResult, weekResult] = await Promise.all([
    admin
      .from("attendance_settings")
      .select("allowed_public_ip, late_tolerance_minutes, early_tolerance_minutes")
      .eq("user_id", account.user_id)
      .maybeSingle(),
    admin
      .from("punch_events")
      .select("*")
      .eq("user_id", account.user_id)
      .eq("employee_id", account.employee_id)
      .eq("staff_account_id", account.id)
      .eq("work_date", workDate)
      .order("occurred_at")
      .order("created_at"),
    admin
      .from("schedule_weeks")
      .select("id")
      .eq("user_id", account.user_id)
      .eq("week_start", weekStart)
      .eq("status", "published")
      .maybeSingle()
  ]);

  if (settingsResult.error) throw new Error(settingsResult.error.message);
  if (eventsResult.error) throw new Error(eventsResult.error.message);
  if (weekResult.error) throw new Error(weekResult.error.message);

  let shift: StaffScheduleShift | null = null;
  if (weekResult.data) {
    const { data: shiftRow, error: shiftError } = await admin
      .from("schedule_shifts")
      .select("id, work_date, planned_start, planned_end, planned_break_minutes, is_day_off")
      .eq("schedule_week_id", weekResult.data.id)
      .eq("employee_id", account.employee_id)
      .eq("work_date", workDate)
      .maybeSingle();
    if (shiftError) throw new Error(shiftError.message);
    if (shiftRow) {
      shift = {
        id: shiftRow.id,
        workDate: shiftRow.work_date,
        plannedStart: shiftRow.planned_start?.slice(0, 5) ?? null,
        plannedEnd: shiftRow.planned_end?.slice(0, 5) ?? null,
        plannedBreakMinutes: shiftRow.planned_break_minutes,
        isDayOff: shiftRow.is_day_off
      };
    }
  }

  return {
    workDate,
    now: new Date(),
    settings: {
      lateToleranceMinutes: settingsResult.data?.late_tolerance_minutes ?? 5,
      earlyToleranceMinutes: settingsResult.data?.early_tolerance_minutes ?? 5
    },
    allowedPublicIp: settingsResult.data?.allowed_public_ip ?? null,
    shift,
    events: ((eventsResult.data ?? []) as PunchRow[]).map(mapPunch)
  };
}

export async function saveStaffPunchSnapshot(authUserId: string, snapshot: StaffPunchSnapshot) {
  const admin = getSupabaseAdmin();
  const segments: Json = snapshot.workSegments.map((segment) => ({
    clock_in: segment.start,
    clock_out: segment.end
  }));
  const { error } = await admin.rpc("apply_staff_attendance_snapshot", {
    p_staff_auth_user_id: authUserId,
    p_work_date: snapshot.workDate,
    p_latest_punch_event_id: snapshot.latestPunchEventId,
    p_calculation_status: snapshot.calculationStatus,
    p_anomaly_codes: snapshot.anomalies,
    p_actual_break_minutes: snapshot.actualBreakMinutes,
    p_actual_work_minutes: snapshot.actualWorkMinutes,
    p_segments: segments
  });
  if (error) throw new Error(error.message);
}

export function createStaffPunchPersistence(
  authUserId: string
): StaffPunchPersistence {
  return {
    async record(command) {
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.rpc("record_staff_punch", {
        p_staff_auth_user_id: command.authUserId,
        p_event_type: command.action,
        p_request_id: command.requestId,
        p_source_ip: command.sourceIp
      });
      if (error || !data) throw new Error(error?.message || "Punch could not be recorded");
      return mapPunch(data as PunchRow);
    },
    loadContext(event) {
      return loadStaffPunchContext(authUserId, event.workDate);
    },
    saveSnapshot(snapshot) {
      return saveStaffPunchSnapshot(authUserId, snapshot);
    }
  };
}

export async function getStaffPunchStatus(authUserId: string, sourceIp: string | null) {
  const context = await loadStaffPunchContext(authUserId);
  const events = context.events as Array<StaffPunchEvent & { id: string }>;
  const state = derivePunchState(events);
  return {
    serverNow: new Date().toISOString(),
    workDate: context.workDate,
    state,
    allowedActions: getAllowedPunchActions(events),
    network: {
      configured: Boolean(context.allowedPublicIp),
      matches: Boolean(sourceIp && context.allowedPublicIp === sourceIp)
    },
    events: events.map((event) => ({
      id: event.id,
      type: event.type,
      occurredAt: event.occurredAt
    }))
  };
}

export async function recalculateCurrentPunchSnapshot(authUserId: string) {
  const context = await loadStaffPunchContext(authUserId);
  if (context.events.length === 0) return null;
  const snapshot = buildStaffPunchSnapshot(context);
  await saveStaffPunchSnapshot(authUserId, snapshot);
  return snapshot;
}

export function isStaffPunchAction(value: unknown): value is StaffPunchAction {
  return ["clock_in", "break_start", "break_end", "clock_out"].includes(
    String(value)
  );
}
