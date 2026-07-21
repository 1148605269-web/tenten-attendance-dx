import { NextRequest, NextResponse } from "next/server";

import { loadOwnerCorrectionMonth } from "@/lib/staff-attendance/correction-runner";
import { requireOwnerUser, StaffAuthError } from "@/lib/staff-auth/server-auth";

export async function GET(request: NextRequest) {
  const month = request.nextUrl.searchParams.get("month") ?? "";
  try {
    const owner = await requireOwnerUser();
    return NextResponse.json(await loadOwnerCorrectionMonth(owner.id, month), {
      headers: { "cache-control": "no-store" }
    });
  } catch (error) {
    if (error instanceof StaffAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof Error && error.message === "Invalid correction month") {
      return NextResponse.json({ error: "月份格式无效。" }, { status: 400 });
    }
    return NextResponse.json({ error: "补卡申请读取失败，请稍后重试。" }, { status: 500 });
  }
}
