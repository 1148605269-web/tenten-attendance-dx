import { NextRequest, NextResponse } from "next/server";

import { createStoreLoginCode } from "@/lib/staff-auth/identity";
import { requireOwnerUser, StaffAuthError } from "@/lib/staff-auth/server-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

function ruleError(error: unknown) {
  if (error instanceof StaffAuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  return NextResponse.json(
    { error: "考勤规则服务暂时不可用，请稍后重试。" },
    { status: 500 }
  );
}

async function readRules(ownerUserId: string) {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("attendance_settings")
    .select("late_tolerance_minutes, early_tolerance_minutes, updated_at")
    .eq("user_id", ownerUserId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function GET() {
  try {
    const owner = await requireOwnerUser();
    const rules = await readRules(owner.id);
    return NextResponse.json({
      lateToleranceMinutes: rules?.late_tolerance_minutes ?? 5,
      earlyToleranceMinutes: rules?.early_tolerance_minutes ?? 5,
      updatedAt: rules?.updated_at ?? null
    });
  } catch (error) {
    return ruleError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    lateToleranceMinutes?: unknown;
    earlyToleranceMinutes?: unknown;
  } | null;
  const late = body?.lateToleranceMinutes;
  const early = body?.earlyToleranceMinutes;
  if (
    !Number.isInteger(late) ||
    !Number.isInteger(early) ||
    Number(late) < 0 ||
    Number(late) > 120 ||
    Number(early) < 0 ||
    Number(early) > 120
  ) {
    return NextResponse.json(
      { error: "迟到和早退容许时间必须是 0 到 120 分钟的整数。" },
      { status: 400 }
    );
  }

  try {
    const owner = await requireOwnerUser();
    const admin = getSupabaseAdmin();
    const current = await readRules(owner.id);
    if (current) {
      const { error } = await admin
        .from("attendance_settings")
        .update({
          late_tolerance_minutes: Number(late),
          early_tolerance_minutes: Number(early)
        })
        .eq("user_id", owner.id);
      if (error) throw new Error(error.message);
    } else {
      let saved = false;
      for (let attempt = 0; attempt < 5 && !saved; attempt += 1) {
        const { error } = await admin.from("attendance_settings").insert({
          user_id: owner.id,
          store_login_code: createStoreLoginCode(),
          late_tolerance_minutes: Number(late),
          early_tolerance_minutes: Number(early)
        });
        if (!error) saved = true;
        else if (error.code !== "23505") throw new Error(error.message);
        else if (await readRules(owner.id)) {
          const { error: retryError } = await admin
            .from("attendance_settings")
            .update({
              late_tolerance_minutes: Number(late),
              early_tolerance_minutes: Number(early)
            })
            .eq("user_id", owner.id);
          if (retryError) throw new Error(retryError.message);
          saved = true;
        }
      }
      if (!saved) throw new Error("Attendance settings retry limit reached");
    }

    return NextResponse.json({
      lateToleranceMinutes: Number(late),
      earlyToleranceMinutes: Number(early),
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    return ruleError(error);
  }
}
