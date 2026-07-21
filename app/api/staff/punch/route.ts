import { NextRequest, NextResponse } from "next/server";

import { extractClientIp } from "@/lib/network/client-ip";
import {
  createStaffPunchPersistence,
  getStaffPunchStatus,
  isStaffPunchAction
} from "@/lib/staff-attendance/punch-persistence";
import { executeStaffPunch } from "@/lib/staff-attendance/punch-service";
import { requireActiveStaffUser, StaffAuthError } from "@/lib/staff-auth/server-auth";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function punchError(error: unknown) {
  if (error instanceof StaffAuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  const message = error instanceof Error ? error.message : "";
  if (message.includes("Store network does not match")) {
    return NextResponse.json(
      { error: "请连接店内 WiFi 后再打卡。", code: "NETWORK_MISMATCH" },
      { status: 403 }
    );
  }
  if (message.includes("Invalid punch sequence")) {
    return NextResponse.json(
      { error: "当前打卡顺序不正确，请刷新后重试。", code: "INVALID_SEQUENCE" },
      { status: 409 }
    );
  }
  if (message.includes("confirmed and locked")) {
    return NextResponse.json(
      { error: "这个月份已经确认，不能再新增打卡。", code: "MONTH_LOCKED" },
      { status: 409 }
    );
  }
  if (message.includes("Punch snapshot conflict")) {
    return NextResponse.json(
      {
        error: "打卡已经记录，但考勤正在同步，请使用同一个按钮安全重试。",
        code: "SNAPSHOT_CONFLICT"
      },
      { status: 409 }
    );
  }

  return NextResponse.json(
    { error: "打卡服务暂时不可用，请稍后重试。", code: "PUNCH_FAILED" },
    { status: 500 }
  );
}

export async function GET(request: NextRequest) {
  try {
    const { authUser } = await requireActiveStaffUser();
    const status = await getStaffPunchStatus(
      authUser.id,
      extractClientIp(request.headers)
    );
    return NextResponse.json(status, {
      headers: { "cache-control": "no-store" }
    });
  } catch (error) {
    return punchError(error);
  }
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    action?: unknown;
    requestId?: unknown;
  } | null;
  if (
    !isStaffPunchAction(body?.action) ||
    typeof body?.requestId !== "string" ||
    !UUID_PATTERN.test(body.requestId)
  ) {
    return NextResponse.json({ error: "打卡请求内容无效。" }, { status: 400 });
  }

  const sourceIp = extractClientIp(request.headers);
  if (!sourceIp) {
    return NextResponse.json(
      { error: "无法确认当前网络，请刷新后重试。", code: "IP_UNAVAILABLE" },
      { status: 400 }
    );
  }

  try {
    const { authUser } = await requireActiveStaffUser();
    const result = await executeStaffPunch(
      {
        authUserId: authUser.id,
        action: body.action,
        requestId: body.requestId,
        sourceIp
      },
      createStaffPunchPersistence(authUser.id)
    );
    const status = await getStaffPunchStatus(authUser.id, sourceIp);

    return NextResponse.json({
      event: {
        id: result.event.id,
        type: result.event.type,
        occurredAt: result.event.occurredAt
      },
      status
    });
  } catch (error) {
    return punchError(error);
  }
}
