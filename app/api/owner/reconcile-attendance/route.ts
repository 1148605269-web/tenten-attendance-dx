import { NextRequest, NextResponse } from "next/server";

import { runOwnerAttendanceReconciliation } from "@/lib/staff-attendance/reconciliation-runner";
import { requireOwnerUser, StaffAuthError } from "@/lib/staff-auth/server-auth";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    dateFrom?: unknown;
    dateTo?: unknown;
  } | null;
  if (typeof body?.dateFrom !== "string" || typeof body.dateTo !== "string") {
    return NextResponse.json({ error: "日期范围不完整。" }, { status: 400 });
  }

  try {
    const owner = await requireOwnerUser();
    const result = await runOwnerAttendanceReconciliation({
      ownerUserId: owner.id,
      dateFrom: body.dateFrom,
      dateTo: body.dateTo
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof StaffAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (
      error instanceof Error &&
      error.message === "Invalid reconciliation date range"
    ) {
      return NextResponse.json({ error: "日期范围无效或超过 62 天。" }, { status: 400 });
    }
    return NextResponse.json(
      { error: "考勤异常重新计算失败，请稍后重试。" },
      { status: 500 }
    );
  }
}
