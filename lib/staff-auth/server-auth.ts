import "server-only";

import type { User } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export class StaffAuthError extends Error {
  constructor(
    message: string,
    public readonly status: 401 | 403 | 404 = 401
  ) {
    super(message);
    this.name = "StaffAuthError";
  }
}

export async function requireOwnerUser(): Promise<User> {
  const supabase = await createClient();
  const {
    data: { user },
    error
  } = await supabase.auth.getUser();

  if (error || !user) throw new StaffAuthError("老板尚未登录。", 401);
  if (user.app_metadata.account_type === "staff") {
    throw new StaffAuthError("员工账号不能使用老板管理接口。", 403);
  }

  return user;
}

export async function requireActiveStaffUser(): Promise<{
  authUser: User;
  staffAccount: {
    id: string;
    userId: string;
    employeeId: string;
  };
}> {
  const supabase = await createClient();
  const {
    data: { user },
    error
  } = await supabase.auth.getUser();

  if (error || !user || user.app_metadata.account_type !== "staff") {
    throw new StaffAuthError("员工尚未登录。", 401);
  }

  const admin = getSupabaseAdmin();
  const { data: account, error: accountError } = await admin
    .from("staff_accounts")
    .select("id, user_id, employee_id, is_active")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (accountError) throw new Error(accountError.message);
  if (!account || !account.is_active) {
    throw new StaffAuthError("员工端已停用，请联系老板。", 403);
  }

  const { data: employee, error: employeeError } = await admin
    .from("employees")
    .select("is_active")
    .eq("id", account.employee_id)
    .eq("user_id", account.user_id)
    .maybeSingle();
  if (employeeError) throw new Error(employeeError.message);
  if (!employee?.is_active) {
    throw new StaffAuthError("员工已停用，请联系老板。", 403);
  }

  return {
    authUser: user,
    staffAccount: {
      id: account.id,
      userId: account.user_id,
      employeeId: account.employee_id
    }
  };
}
