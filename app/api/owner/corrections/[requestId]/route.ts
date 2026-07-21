import { NextRequest, NextResponse } from "next/server";

import { reviewOwnerCorrection } from "@/lib/staff-attendance/correction-runner";
import { requireOwnerUser, StaffAuthError } from "@/lib/staff-auth/server-auth";

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function responseError(error: unknown) {
  if (error instanceof StaffAuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  const message = error instanceof Error ? error.message : "";
  if (message.includes("confirmed and locked")) {
    return NextResponse.json({ error: "这个月份的工资已经确认，不能审核补卡。" }, { status: 409 });
  }
  if (message.includes("Invalid punch sequence")) {
    return NextResponse.json({ error: "采用这个时间后打卡顺序不成立，请调整时间或先处理其他漏卡。" }, { status: 409 });
  }
  if (message.includes("Pending correction request not found")) {
    return NextResponse.json({ error: "申请已被处理或不存在。" }, { status: 409 });
  }
  if (message.includes("Correction request is not pending")) {
    return NextResponse.json({ error: "申请已经处理，请刷新列表。" }, { status: 409 });
  }
  return NextResponse.json({ error: "补卡审核失败，请稍后重试。" }, { status: 500 });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ requestId: string }> }
) {
  const { requestId } = await params;
  const body = (await request.json().catch(() => null)) as {
    decision?: unknown;
    effectiveTime?: unknown;
    reviewNote?: unknown;
  } | null;
  const decision = body?.decision;
  const reviewNote = typeof body?.reviewNote === "string" ? body.reviewNote.trim() : "";
  const effectiveTime =
    typeof body?.effectiveTime === "string" ? body.effectiveTime : null;
  if (
    (decision !== "approved" && decision !== "rejected") ||
    (decision === "approved" &&
      (!effectiveTime || !TIME_PATTERN.test(effectiveTime))) ||
    reviewNote.length > 300 ||
    (decision === "rejected" && reviewNote.length < 2)
  ) {
    return NextResponse.json({ error: "请填写有效的审核决定、采用时间和备注。" }, { status: 400 });
  }

  try {
    const owner = await requireOwnerUser();
    return NextResponse.json(await reviewOwnerCorrection({
      ownerUserId: owner.id,
      requestId,
      decision,
      effectiveTime: decision === "approved" ? effectiveTime : null,
      reviewNote
    }));
  } catch (error) {
    return responseError(error);
  }
}
