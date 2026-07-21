import { NextRequest, NextResponse } from "next/server";

import { getStaffAuthConfig } from "@/lib/staff-auth/config";
import {
  createInternalLoginAlias,
  normalizeStoreCode,
  validateSixDigitPin
} from "@/lib/staff-auth/identity";
import { hashInviteToken, isInviteUsable } from "@/lib/staff-auth/invites";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const INVALID_INVITE_MESSAGE = "启用链接无效、已使用或已过期，请让老板重新生成。";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    token?: unknown;
    pin?: unknown;
    storeCode?: unknown;
  } | null;
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  const pin = typeof body?.pin === "string" ? body.pin : "";
  const storeCode =
    typeof body?.storeCode === "string" ? normalizeStoreCode(body.storeCode) : "";

  if (!token || !storeCode || !validateSixDigitPin(pin)) {
    return NextResponse.json(
      { error: "请输入有效启用链接和 6 位数字 PIN。" },
      { status: 400 }
    );
  }

  try {
    const admin = getSupabaseAdmin();
    const now = new Date();
    const { data: invite, error: inviteError } = await admin
      .from("staff_invites")
      .select(
        "id, user_id, employee_id, staff_account_id, expires_at, used_at"
      )
      .eq("token_hash", hashInviteToken(token))
      .maybeSingle();

    if (inviteError) throw new Error(inviteError.message);
    if (
      !invite ||
      !isInviteUsable(
        { expiresAt: invite.expires_at, usedAt: invite.used_at },
        now
      )
    ) {
      return NextResponse.json({ error: INVALID_INVITE_MESSAGE }, { status: 410 });
    }

    const [settingsResult, employeeResult, accountResult] = await Promise.all([
      admin
        .from("attendance_settings")
        .select("store_login_code")
        .eq("user_id", invite.user_id)
        .maybeSingle(),
      admin
        .from("employees")
        .select("id, employee_id, name, is_active")
        .eq("id", invite.employee_id)
        .eq("user_id", invite.user_id)
        .maybeSingle(),
      admin
        .from("staff_accounts")
        .select("id, auth_user_id")
        .eq("id", invite.staff_account_id)
        .eq("user_id", invite.user_id)
        .eq("employee_id", invite.employee_id)
        .maybeSingle()
    ]);

    if (settingsResult.error) throw new Error(settingsResult.error.message);
    if (employeeResult.error) throw new Error(employeeResult.error.message);
    if (accountResult.error) throw new Error(accountResult.error.message);
    if (
      settingsResult.data?.store_login_code !== storeCode ||
      !employeeResult.data?.is_active ||
      !accountResult.data
    ) {
      return NextResponse.json({ error: INVALID_INVITE_MESSAGE }, { status: 410 });
    }

    const claimedAt = now.toISOString();
    const { data: claimedInvite, error: claimError } = await admin
      .from("staff_invites")
      .update({ used_at: claimedAt })
      .eq("id", invite.id)
      .is("used_at", null)
      .gt("expires_at", claimedAt)
      .select("id")
      .maybeSingle();

    if (claimError) throw new Error(claimError.message);
    if (!claimedInvite) {
      return NextResponse.json({ error: INVALID_INVITE_MESSAGE }, { status: 410 });
    }

    const { loginPepper } = getStaffAuthConfig();
    const loginAlias = createInternalLoginAlias({
      pepper: loginPepper,
      ownerUserId: invite.user_id,
      staffAccountId: invite.staff_account_id
    });
    let authUserId = accountResult.data.auth_user_id;
    let createdNewAuthUser = false;

    try {
      if (authUserId) {
        const updated = await admin.auth.admin.updateUserById(authUserId, {
          app_metadata: {
            account_type: "staff",
            owner_user_id: invite.user_id,
            staff_account_id: invite.staff_account_id,
            store_code: storeCode
          },
          email: loginAlias,
          email_confirm: true,
          password: pin,
          user_metadata: { display_name: employeeResult.data.name }
        });
        if (updated.error) throw updated.error;
      } else {
        const created = await admin.auth.admin.createUser({
          app_metadata: {
            account_type: "staff",
            owner_user_id: invite.user_id,
            staff_account_id: invite.staff_account_id,
            store_code: storeCode
          },
          email: loginAlias,
          email_confirm: true,
          password: pin,
          user_metadata: { display_name: employeeResult.data.name }
        });
        if (created.error || !created.data.user) {
          throw created.error ?? new Error("Staff auth user creation failed.");
        }
        authUserId = created.data.user.id;
        createdNewAuthUser = true;
      }

      const { data: updatedAccount, error: accountUpdateError } = await admin
        .from("staff_accounts")
        .update({
          activated_at: claimedAt,
          auth_user_id: authUserId,
          failed_login_attempts: 0,
          is_active: true,
          locked_until: null,
          login_alias: loginAlias
        })
        .eq("id", invite.staff_account_id)
        .eq("user_id", invite.user_id)
        .eq("employee_id", invite.employee_id)
        .select("id")
        .maybeSingle();

      if (accountUpdateError || !updatedAccount) {
        throw new Error(accountUpdateError?.message ?? "Staff account update failed.");
      }
    } catch (error) {
      if (createdNewAuthUser && authUserId) {
        await admin.auth.admin.deleteUser(authUserId);
      }
      await admin
        .from("staff_invites")
        .update({ used_at: null })
        .eq("id", invite.id)
        .eq("used_at", claimedAt);
      throw error;
    }

    return NextResponse.json({
      employeeId: employeeResult.data.employee_id,
      employeeName: employeeResult.data.name,
      storeCode
    });
  } catch {
    return NextResponse.json(
      { error: "员工账号启用失败，请让老板重新生成二维码后再试。" },
      { status: 500 }
    );
  }
}
