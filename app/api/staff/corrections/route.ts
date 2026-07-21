import { NextRequest, NextResponse } from "next/server";

import { addDays } from "@/lib/scheduling/time-axis";
import { isStaffPunchAction } from "@/lib/staff-attendance/punch-persistence";
import { getTokyoBusinessDate, tokyoScheduleInstant } from "@/lib/staff-attendance/time";
import { requireActiveStaffUser, StaffAuthError } from "@/lib/staff-auth/server-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function correctionError(error: unknown) {
  if (error instanceof StaffAuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  const message = error instanceof Error ? error.message : "";
  if (message.includes("confirmed and locked")) {
    return NextResponse.json({ error: "这个月份的工资已经确认，不能申请补卡。" }, { status: 409 });
  }
  return NextResponse.json({ error: "补卡服务暂时不可用，请稍后重试。" }, { status: 500 });
}

function mapRequest(row: {
  id: string;
  work_date: string;
  requested_event_type: "clock_in" | "break_start" | "break_end" | "clock_out";
  requested_at: string;
  target_punch_event_id: string | null;
  reason: string;
  status: "pending" | "approved" | "rejected";
  owner_effective_at: string | null;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
}) {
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

export async function GET() {
  try {
    const { staffAccount } = await requireActiveStaffUser();
    const admin = getSupabaseAdmin();
    const today = getTokyoBusinessDate(new Date());
    const from = addDays(today, -90);
    const [employeeResult, punchesResult, requestsResult] = await Promise.all([
      admin
        .from("employees")
        .select("name")
        .eq("id", staffAccount.employeeId)
        .eq("user_id", staffAccount.userId)
        .single(),
      admin
        .from("punch_events")
        .select("id, work_date, event_type, occurred_at")
        .eq("staff_account_id", staffAccount.id)
        .gte("work_date", from)
        .lte("work_date", today)
        .order("occurred_at", { ascending: false }),
      admin
        .from("correction_requests")
        .select("*")
        .eq("staff_account_id", staffAccount.id)
        .order("created_at", { ascending: false })
        .limit(100)
    ]);
    for (const result of [employeeResult, punchesResult, requestsResult]) {
      if (result.error) throw new Error(result.error.message);
    }

    return NextResponse.json({
      employeeName: employeeResult.data?.name ?? "员工",
      today,
      punches: (punchesResult.data ?? []).map((row) => ({
        id: row.id,
        workDate: row.work_date,
        type: row.event_type,
        occurredAt: row.occurred_at
      })),
      requests: (requestsResult.data ?? []).map(mapRequest)
    }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return correctionError(error);
  }
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    workDate?: unknown;
    eventType?: unknown;
    requestedTime?: unknown;
    targetPunchEventId?: unknown;
    reason?: unknown;
  } | null;
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  const targetPunchEventId = body?.targetPunchEventId ?? null;
  if (
    typeof body?.workDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(body.workDate) ||
    !isStaffPunchAction(body.eventType) ||
    typeof body.requestedTime !== "string" ||
    !TIME_PATTERN.test(body.requestedTime) ||
    reason.length < 2 ||
    reason.length > 300 ||
    (targetPunchEventId !== null &&
      (typeof targetPunchEventId !== "string" || !UUID_PATTERN.test(targetPunchEventId)))
  ) {
    return NextResponse.json({ error: "请完整填写补卡日期、类型、时间和原因。" }, { status: 400 });
  }

  try {
    const { staffAccount } = await requireActiveStaffUser();
    const today = getTokyoBusinessDate(new Date());
    const earliest = addDays(today, -90);
    if (addDays(body.workDate, 0) !== body.workDate) {
      return NextResponse.json({ error: "补卡日期无效。" }, { status: 400 });
    }
    if (body.workDate < earliest || body.workDate > today) {
      return NextResponse.json({ error: "只能申请今天起 90 天内的补卡。" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (typeof targetPunchEventId === "string") {
      const { data: target, error } = await admin
        .from("punch_events")
        .select("id, event_type")
        .eq("id", targetPunchEventId)
        .eq("staff_account_id", staffAccount.id)
        .eq("employee_id", staffAccount.employeeId)
        .eq("work_date", body.workDate)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!target || target.event_type !== body.eventType) {
        return NextResponse.json({ error: "要修改的原始打卡与申请内容不一致。" }, { status: 400 });
      }
      const { data: duplicate, error: duplicateError } = await admin
        .from("correction_requests")
        .select("id")
        .eq("target_punch_event_id", targetPunchEventId)
        .eq("status", "pending")
        .maybeSingle();
      if (duplicateError) throw new Error(duplicateError.message);
      if (duplicate) {
        return NextResponse.json({ error: "这条打卡已经有待审核申请。" }, { status: 409 });
      }
    } else {
      const { data: duplicate, error: duplicateError } = await admin
        .from("correction_requests")
        .select("id")
        .eq("staff_account_id", staffAccount.id)
        .eq("work_date", body.workDate)
        .eq("requested_event_type", body.eventType)
        .eq("status", "pending")
        .is("target_punch_event_id", null)
        .maybeSingle();
      if (duplicateError) throw new Error(duplicateError.message);
      if (duplicate) {
        return NextResponse.json({ error: "这一天同类型的漏卡申请正在等待审核。" }, { status: 409 });
      }
    }

    const requestedAt = new Date(
      tokyoScheduleInstant(body.workDate, body.requestedTime)
    ).toISOString();
    const { data, error } = await admin
      .from("correction_requests")
      .insert({
        user_id: staffAccount.userId,
        employee_id: staffAccount.employeeId,
        staff_account_id: staffAccount.id,
        target_punch_event_id:
          typeof targetPunchEventId === "string" ? targetPunchEventId : null,
        work_date: body.workDate,
        requested_event_type: body.eventType,
        requested_at: requestedAt,
        reason,
        status: "pending"
      })
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Correction request insert failed");
    return NextResponse.json({ request: mapRequest(data) }, { status: 201 });
  } catch (error) {
    return correctionError(error);
  }
}
