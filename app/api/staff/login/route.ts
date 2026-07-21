import { NextRequest, NextResponse } from "next/server";

import {
  isValidStoreCode,
  normalizeEmployeeLoginId,
  normalizeStoreCode,
  validateSixDigitPin
} from "@/lib/staff-auth/identity";
import { isLoginLocked } from "@/lib/staff-auth/login-lock";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const INVALID_LOGIN_MESSAGE = "店铺码、员工编号或 PIN 不正确。";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    employeeId?: unknown;
    pin?: unknown;
    storeCode?: unknown;
  } | null;
  const storeCode =
    typeof body?.storeCode === "string" ? normalizeStoreCode(body.storeCode) : "";
  const employeeLoginId =
    typeof body?.employeeId === "string"
      ? normalizeEmployeeLoginId(body.employeeId)
      : "";
  const pin = typeof body?.pin === "string" ? body.pin : "";

  if (
    !isValidStoreCode(storeCode) ||
    !employeeLoginId ||
    !validateSixDigitPin(pin)
  ) {
    return NextResponse.json({ error: INVALID_LOGIN_MESSAGE }, { status: 401 });
  }

  try {
    const admin = getSupabaseAdmin();
    const { data: settings, error: settingsError } = await admin
      .from("attendance_settings")
      .select("user_id")
      .eq("store_login_code", storeCode)
      .maybeSingle();

    if (settingsError) throw new Error(settingsError.message);
    if (!settings) {
      return NextResponse.json({ error: INVALID_LOGIN_MESSAGE }, { status: 401 });
    }

    const { data: employee, error: employeeError } = await admin
      .from("employees")
      .select("id, employee_id, name, is_active")
      .eq("user_id", settings.user_id)
      .ilike("employee_id", employeeLoginId)
      .maybeSingle();

    if (employeeError) throw new Error(employeeError.message);
    if (!employee) {
      return NextResponse.json({ error: INVALID_LOGIN_MESSAGE }, { status: 401 });
    }

    const { data: account, error: accountError } = await admin
      .from("staff_accounts")
      .select(
        "id, auth_user_id, login_alias, is_active, failed_login_attempts, locked_until"
      )
      .eq("user_id", settings.user_id)
      .eq("employee_id", employee.id)
      .maybeSingle();

    if (accountError) throw new Error(accountError.message);
    if (
      !employee.is_active ||
      !account?.is_active ||
      !account.auth_user_id ||
      !account.login_alias
    ) {
      return NextResponse.json({ error: INVALID_LOGIN_MESSAGE }, { status: 401 });
    }

    const now = new Date();
    const currentState = {
      failedLoginAttempts: account.failed_login_attempts,
      lockedUntil: account.locked_until
    };
    if (isLoginLocked(currentState, now)) {
      return NextResponse.json(
        {
          error: "PIN 错误次数过多，账号暂时锁定。",
          retryAt: account.locked_until
        },
        { status: 423 }
      );
    }

    const supabase = await createClient();
    const authResult = await supabase.auth.signInWithPassword({
      email: account.login_alias,
      password: pin
    });

    if (
      authResult.error ||
      !authResult.data.user ||
      authResult.data.user.id !== account.auth_user_id ||
      authResult.data.user.app_metadata.account_type !== "staff"
    ) {
      if (authResult.data.session) await supabase.auth.signOut();

      const { data: failure, error: failureError } = await admin.rpc(
        "record_staff_login_failure",
        { p_staff_account_id: account.id }
      );
      if (failureError || !failure) {
        throw new Error(failureError?.message ?? "Login failure update failed.");
      }

      if (failure.locked_until) {
        return NextResponse.json(
          {
            error: "PIN 错误次数过多，账号已锁定 15 分钟。",
            retryAt: failure.locked_until
          },
          { status: 423 }
        );
      }

      return NextResponse.json({ error: INVALID_LOGIN_MESSAGE }, { status: 401 });
    }

    if (currentState.failedLoginAttempts > 0 || currentState.lockedUntil) {
      const { error: resetError } = await admin.rpc(
        "clear_staff_login_failures",
        {
          p_staff_account_id: account.id,
          p_auth_user_id: authResult.data.user.id
        }
      );
      if (resetError) throw new Error(resetError.message);
    }

    return NextResponse.json({
      employeeId: employee.employee_id,
      employeeName: employee.name,
      storeCode
    });
  } catch {
    return NextResponse.json(
      { error: "登录服务暂时不可用，请稍后再试。" },
      { status: 500 }
    );
  }
}
