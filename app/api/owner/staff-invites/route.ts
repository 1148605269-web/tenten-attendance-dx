import QRCode from "qrcode";
import { NextRequest, NextResponse } from "next/server";

import { getStaffAuthConfig } from "@/lib/staff-auth/config";
import { createStoreLoginCode } from "@/lib/staff-auth/identity";
import {
  createInviteExpiry,
  createInviteToken,
  hashInviteToken
} from "@/lib/staff-auth/invites";
import {
  requireOwnerUser,
  StaffAuthError
} from "@/lib/staff-auth/server-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

function routeError(error: unknown) {
  if (error instanceof StaffAuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  return NextResponse.json(
    { error: "员工端设置处理失败，请稍后重试。" },
    { status: 500 }
  );
}

async function getOrCreateStoreCode(ownerUserId: string) {
  const admin = getSupabaseAdmin();
  const { data: existing, error: readError } = await admin
    .from("attendance_settings")
    .select("store_login_code")
    .eq("user_id", ownerUserId)
    .maybeSingle();

  if (readError) throw new Error(readError.message);
  if (existing) return existing.store_login_code;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const storeLoginCode = createStoreLoginCode();
    const { data, error } = await admin
      .from("attendance_settings")
      .insert({ user_id: ownerUserId, store_login_code: storeLoginCode })
      .select("store_login_code")
      .maybeSingle();

    if (data) return data.store_login_code;

    if (error?.code === "23505") {
      const { data: concurrent } = await admin
        .from("attendance_settings")
        .select("store_login_code")
        .eq("user_id", ownerUserId)
        .maybeSingle();
      if (concurrent) return concurrent.store_login_code;
      continue;
    }

    throw new Error(error?.message ?? "Store code creation failed.");
  }

  throw new Error("Store code creation retry limit reached.");
}

export async function GET() {
  try {
    const owner = await requireOwnerUser();
    const admin = getSupabaseAdmin();

    const [settingsResult, accountsResult] = await Promise.all([
      admin
        .from("attendance_settings")
        .select("store_login_code")
        .eq("user_id", owner.id)
        .maybeSingle(),
      admin
        .from("staff_accounts")
        .select("id, employee_id, is_active, activated_at, auth_user_id")
        .eq("user_id", owner.id)
    ]);

    if (settingsResult.error) throw new Error(settingsResult.error.message);
    if (accountsResult.error) throw new Error(accountsResult.error.message);

    return NextResponse.json({
      storeCode: settingsResult.data?.store_login_code ?? null,
      accounts: (accountsResult.data ?? []).map((account) => ({
        id: account.id,
        employeeId: account.employee_id,
        isActive: account.is_active,
        isActivated: Boolean(account.auth_user_id && account.activated_at),
        activatedAt: account.activated_at
      }))
    });
  } catch (error) {
    return routeError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const owner = await requireOwnerUser();
    const body = (await request.json().catch(() => null)) as {
      employeeId?: unknown;
    } | null;
    const employeeId =
      typeof body?.employeeId === "string" ? body.employeeId.trim() : "";

    if (!employeeId) {
      return NextResponse.json({ error: "请选择员工。" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    const { data: employee, error: employeeError } = await admin
      .from("employees")
      .select("id, name, is_active")
      .eq("id", employeeId)
      .eq("user_id", owner.id)
      .maybeSingle();

    if (employeeError) throw new Error(employeeError.message);
    if (!employee) {
      return NextResponse.json({ error: "员工不存在。" }, { status: 404 });
    }
    if (!employee.is_active) {
      return NextResponse.json(
        { error: "已停用员工不能生成启用二维码。" },
        { status: 409 }
      );
    }

    const storeCode = await getOrCreateStoreCode(owner.id);
    const { data: initialStaffAccount, error: accountError } = await admin
      .from("staff_accounts")
      .select("id")
      .eq("user_id", owner.id)
      .eq("employee_id", employee.id)
      .maybeSingle();

    if (accountError) throw new Error(accountError.message);
    let staffAccount = initialStaffAccount;
    if (!staffAccount) {
      const created = await admin
        .from("staff_accounts")
        .insert({ user_id: owner.id, employee_id: employee.id })
        .select("id")
        .maybeSingle();
      if (created.data) {
        staffAccount = created.data;
      } else if (created.error?.code === "23505") {
        const concurrent = await admin
          .from("staff_accounts")
          .select("id")
          .eq("user_id", owner.id)
          .eq("employee_id", employee.id)
          .single();
        if (concurrent.error) throw new Error(concurrent.error.message);
        staffAccount = concurrent.data;
      } else {
        throw new Error(created.error?.message ?? "Staff account creation failed.");
      }
    }

    const { error: revokeError } = await admin
      .from("staff_invites")
      .update({ used_at: new Date().toISOString() })
      .eq("user_id", owner.id)
      .eq("employee_id", employee.id)
      .is("used_at", null);
    if (revokeError) throw new Error(revokeError.message);

    const token = createInviteToken();
    const expiresAt = createInviteExpiry();
    const { error: inviteError } = await admin.from("staff_invites").insert({
      user_id: owner.id,
      employee_id: employee.id,
      staff_account_id: staffAccount.id,
      token_hash: hashInviteToken(token),
      expires_at: expiresAt.toISOString(),
      created_by_auth_user_id: owner.id
    });

    if (inviteError) throw new Error(inviteError.message);

    const { appUrl } = getStaffAuthConfig();
    const activationUrl = new URL(
      `/staff/${encodeURIComponent(storeCode)}/activate`,
      appUrl
    );
    activationUrl.searchParams.set("token", token);

    const qrDataUrl = await QRCode.toDataURL(activationUrl.toString(), {
      color: { dark: "#07553f", light: "#fffaf0" },
      errorCorrectionLevel: "M",
      margin: 2,
      width: 320
    });

    return NextResponse.json({
      employeeName: employee.name,
      storeCode,
      activationUrl: activationUrl.toString(),
      qrDataUrl,
      expiresAt: expiresAt.toISOString()
    });
  } catch (error) {
    return routeError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const owner = await requireOwnerUser();
    const body = (await request.json().catch(() => null)) as {
      employeeId?: unknown;
      isActive?: unknown;
    } | null;

    const employeeId =
      typeof body?.employeeId === "string" ? body.employeeId.trim() : "";
    if (!employeeId || typeof body?.isActive !== "boolean") {
      return NextResponse.json({ error: "请求内容不完整。" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (body.isActive) {
      const { data: employee, error: employeeError } = await admin
        .from("employees")
        .select("is_active")
        .eq("id", employeeId)
        .eq("user_id", owner.id)
        .maybeSingle();
      if (employeeError) throw new Error(employeeError.message);
      if (!employee?.is_active) {
        return NextResponse.json(
          { error: "请先把员工状态改为在职，再启用员工端。" },
          { status: 409 }
        );
      }
    }

    const { data, error } = await admin
      .from("staff_accounts")
      .update({ is_active: body.isActive })
      .eq("user_id", owner.id)
      .eq("employee_id", employeeId)
      .select("id, is_active")
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) {
      return NextResponse.json({ error: "员工端账号尚未创建。" }, { status: 404 });
    }

    return NextResponse.json({ isActive: data.is_active });
  } catch (error) {
    return routeError(error);
  }
}
