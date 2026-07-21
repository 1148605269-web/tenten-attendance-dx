import "server-only";

import {
  buildEffectivePunchEvents,
  planCorrectionReview,
  type CorrectionAdjustment,
  type CorrectionRawPunch,
  type CorrectionRequestForReview
} from "@/lib/staff-attendance/correction-service";
import { mondayOfWeek } from "@/lib/scheduling/time-axis";
import { tokyoScheduleInstant } from "@/lib/staff-attendance/time";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";
import type { OwnerCorrectionRow, StaffCorrectionRequest } from "@/types/correction";
import type { StaffScheduleShift } from "@/types/staff-attendance";

function correctionRequest(row: {
  id: string;
  work_date: string;
  requested_event_type: CorrectionRequestForReview["requestedEventType"];
  requested_at: string;
  target_punch_event_id: string | null;
  reason: string;
  status: CorrectionRequestForReview["status"];
}) {
  return {
    id: row.id,
    status: row.status,
    workDate: row.work_date,
    requestedEventType: row.requested_event_type,
    requestedAt: row.requested_at,
    targetPunchEventId: row.target_punch_event_id,
    reason: row.reason
  } satisfies CorrectionRequestForReview;
}

function rawPunch(row: {
  id: string;
  work_date: string;
  event_type: CorrectionRawPunch["type"];
  occurred_at: string;
}) {
  return {
    id: row.id,
    workDate: row.work_date,
    type: row.event_type,
    occurredAt: row.occurred_at
  } satisfies CorrectionRawPunch;
}

function adjustment(row: {
  id: string;
  original_punch_event_id: string | null;
  supersedes_adjustment_id: string | null;
  event_type: CorrectionAdjustment["eventType"];
  effective_at: string;
  created_at: string;
}) {
  return {
    id: row.id,
    originalPunchEventId: row.original_punch_event_id,
    supersedesAdjustmentId: row.supersedes_adjustment_id,
    eventType: row.event_type,
    effectiveAt: row.effective_at,
    createdAt: row.created_at
  } satisfies CorrectionAdjustment;
}

function mapStaffRequest(row: {
  id: string;
  work_date: string;
  requested_event_type: StaffCorrectionRequest["requestedEventType"];
  requested_at: string;
  target_punch_event_id: string | null;
  reason: string;
  status: StaffCorrectionRequest["status"];
  owner_effective_at: string | null;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
}): StaffCorrectionRequest {
  return {
    id: row.id,
    workDate: row.work_date,
    requestedEventType: row.requested_event_type,
    requestedAt: row.requested_at,
    targetPunchEventId: row.target_punch_event_id,
    reason: row.reason,
    status: row.status,
    ownerEffectiveAt: row.owner_effective_at,
    reviewNote: row.review_note ?? "",
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at
  };
}

function monthRange(month: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("Invalid correction month");
  const [year, monthNumber] = month.split("-").map(Number);
  if (monthNumber < 1 || monthNumber > 12) throw new Error("Invalid correction month");
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(days).padStart(2, "0")}` };
}

export async function loadOwnerCorrectionMonth(ownerUserId: string, month: string) {
  const range = monthRange(month);
  const admin = getSupabaseAdmin();
  const requestsResult = await admin
    .from("correction_requests")
    .select("*")
    .eq("user_id", ownerUserId)
    .gte("work_date", range.from)
    .lte("work_date", range.to)
    .order("created_at", { ascending: false });
  if (requestsResult.error) throw new Error(requestsResult.error.message);
  const requests = requestsResult.data ?? [];
  if (requests.length === 0) return { month, rows: [] };

  const employeeIds = [...new Set(requests.map((request) => request.employee_id))];
  const [employeesResult, punchesResult, adjustmentsResult, weeksResult] = await Promise.all([
    admin.from("employees").select("id, employee_id, name").in("id", employeeIds),
    admin
      .from("punch_events")
      .select("id, employee_id, work_date, event_type, occurred_at")
      .eq("user_id", ownerUserId)
      .gte("work_date", range.from)
      .lte("work_date", range.to)
      .order("occurred_at"),
    admin
      .from("punch_event_adjustments")
      .select("*")
      .eq("user_id", ownerUserId)
      .gte("work_date", range.from)
      .lte("work_date", range.to)
      .order("created_at"),
    admin
      .from("schedule_weeks")
      .select("id")
      .eq("user_id", ownerUserId)
      .eq("status", "published")
      .gte("week_start", mondayOfWeek(range.from))
      .lte("week_start", range.to)
  ]);
  for (const result of [employeesResult, punchesResult, adjustmentsResult, weeksResult]) {
    if (result.error) throw new Error(result.error.message);
  }

  const weekIds = (weeksResult.data ?? []).map((week) => week.id);
  let shifts: Array<{
    employee_id: string;
    work_date: string;
    planned_start: string | null;
    planned_end: string | null;
  }> = [];
  if (weekIds.length > 0) {
    const { data, error } = await admin
      .from("schedule_shifts")
      .select("employee_id, work_date, planned_start, planned_end")
      .in("schedule_week_id", weekIds)
      .gte("work_date", range.from)
      .lte("work_date", range.to);
    if (error) throw new Error(error.message);
    shifts = data ?? [];
  }

  const employees = new Map((employeesResult.data ?? []).map((row) => [row.id, row]));
  const contextKey = (employeeId: string, workDate: string) => `${employeeId}:${workDate}`;
  const rawByContext = new Map<string, CorrectionRawPunch[]>();
  for (const row of punchesResult.data ?? []) {
    const key = contextKey(row.employee_id, row.work_date);
    rawByContext.set(key, [...(rawByContext.get(key) ?? []), rawPunch(row)]);
  }
  const adjustmentsByContext = new Map<string, CorrectionAdjustment[]>();
  for (const row of adjustmentsResult.data ?? []) {
    const key = contextKey(row.employee_id, row.work_date);
    adjustmentsByContext.set(key, [
      ...(adjustmentsByContext.get(key) ?? []),
      adjustment(row)
    ]);
  }
  const shiftsByContext = new Map(
    shifts.map((shift) => [contextKey(shift.employee_id, shift.work_date), shift])
  );

  const rows: OwnerCorrectionRow[] = requests.map((row) => {
    const key = contextKey(row.employee_id, row.work_date);
    const raw = rawByContext.get(key) ?? [];
    const effective = buildEffectivePunchEvents(raw, adjustmentsByContext.get(key) ?? []);
    const employee = employees.get(row.employee_id);
    const shift = shiftsByContext.get(key);
    return {
      ...mapStaffRequest(row),
      employeeId: row.employee_id,
      employeeCode: employee?.employee_id ?? "—",
      employeeName: employee?.name ?? "已停用员工",
      scheduledStart: shift?.planned_start?.slice(0, 5) ?? null,
      scheduledEnd: shift?.planned_end?.slice(0, 5) ?? null,
      rawPunches: raw.map((event) => ({ ...event, source: "raw" as const })),
      effectiveEvents: effective.map((event) => ({
        id: event.id,
        type: event.type,
        occurredAt: event.occurredAt,
        source: event.source
      }))
    };
  });
  return { month, rows };
}

export async function reviewOwnerCorrection(input: {
  ownerUserId: string;
  requestId: string;
  decision: "approved" | "rejected";
  effectiveTime: string | null;
  reviewNote: string;
}) {
  const admin = getSupabaseAdmin();
  const requestResult = await admin
    .from("correction_requests")
    .select("*")
    .eq("id", input.requestId)
    .eq("user_id", input.ownerUserId)
    .maybeSingle();
  if (requestResult.error) throw new Error(requestResult.error.message);
  if (!requestResult.data) throw new Error("Pending correction request not found");
  const requestRow = requestResult.data;
  const [punchesResult, adjustmentsResult, settingsResult, weekResult] = await Promise.all([
    admin
      .from("punch_events")
      .select("id, work_date, event_type, occurred_at")
      .eq("user_id", input.ownerUserId)
      .eq("employee_id", requestRow.employee_id)
      .eq("work_date", requestRow.work_date)
      .order("occurred_at"),
    admin
      .from("punch_event_adjustments")
      .select("*")
      .eq("user_id", input.ownerUserId)
      .eq("employee_id", requestRow.employee_id)
      .eq("work_date", requestRow.work_date)
      .order("created_at"),
    admin
      .from("attendance_settings")
      .select("late_tolerance_minutes, early_tolerance_minutes")
      .eq("user_id", input.ownerUserId)
      .maybeSingle(),
    admin
      .from("schedule_weeks")
      .select("id")
      .eq("user_id", input.ownerUserId)
      .eq("week_start", mondayOfWeek(requestRow.work_date))
      .eq("status", "published")
      .maybeSingle()
  ]);
  for (const result of [punchesResult, adjustmentsResult, settingsResult, weekResult]) {
    if (result.error) throw new Error(result.error.message);
  }

  let shift: StaffScheduleShift | null = null;
  if (weekResult.data) {
    const { data, error } = await admin
      .from("schedule_shifts")
      .select("id, work_date, planned_start, planned_end, planned_break_minutes, is_day_off")
      .eq("schedule_week_id", weekResult.data.id)
      .eq("employee_id", requestRow.employee_id)
      .eq("work_date", requestRow.work_date)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (data) {
      shift = {
        id: data.id,
        workDate: data.work_date,
        plannedStart: data.planned_start?.slice(0, 5) ?? null,
        plannedEnd: data.planned_end?.slice(0, 5) ?? null,
        plannedBreakMinutes: data.planned_break_minutes,
        isDayOff: data.is_day_off
      };
    }
  }

  const ownerEffectiveAt = input.decision === "approved" && input.effectiveTime
    ? new Date(tokyoScheduleInstant(requestRow.work_date, input.effectiveTime)).toISOString()
    : null;
  const plan = planCorrectionReview({
    request: correctionRequest(requestRow),
    decision: input.decision,
    ownerEffectiveAt,
    rawPunches: (punchesResult.data ?? []).map(rawPunch),
    adjustments: (adjustmentsResult.data ?? []).map(adjustment),
    shift,
    settings: {
      lateToleranceMinutes: settingsResult.data?.late_tolerance_minutes ?? 5,
      earlyToleranceMinutes: settingsResult.data?.early_tolerance_minutes ?? 5
    },
    now: new Date()
  });

  const segments: Json | null = plan.snapshot
    ? plan.snapshot.workSegments.map((segment) => ({
        clock_in: segment.start,
        clock_out: segment.end
      }))
    : null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "review_correction_request_and_apply_snapshot",
    {
      p_request_id: input.requestId,
      p_decision: input.decision,
      p_owner_effective_at: ownerEffectiveAt,
      p_review_note: input.reviewNote || null,
      p_supersedes_adjustment_id: plan.supersedesAdjustmentId,
      p_calculation_status: plan.snapshot?.calculationStatus ?? null,
      p_anomaly_codes: plan.snapshot?.anomalies ?? null,
      p_actual_break_minutes: plan.snapshot?.actualBreakMinutes ?? null,
      p_actual_work_minutes: plan.snapshot?.actualWorkMinutes ?? null,
      p_segments: segments
    }
  );
  if (error || !data) throw new Error(error?.message || "Correction review failed");
  return { request: mapStaffRequest(data), snapshot: plan.snapshot };
}
