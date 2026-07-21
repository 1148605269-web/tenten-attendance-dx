import { NextRequest, NextResponse } from "next/server";

import { extractClientIp } from "@/lib/network/client-ip";
import { createStoreLoginCode } from "@/lib/staff-auth/identity";
import { requireOwnerUser, StaffAuthError } from "@/lib/staff-auth/server-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

function networkError(error: unknown) {
  if (error instanceof StaffAuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  return NextResponse.json(
    { error: "店内网络设置暂时不可用，请稍后重试。" },
    { status: 500 }
  );
}

async function getSettings(ownerUserId: string) {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("attendance_settings")
    .select("store_login_code, allowed_public_ip, updated_at")
    .eq("user_id", ownerUserId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function GET(request: NextRequest) {
  try {
    const owner = await requireOwnerUser();
    const currentIp = extractClientIp(request.headers);
    const settings = await getSettings(owner.id);
    return NextResponse.json(
      {
        currentIp,
        configuredIp: settings?.allowed_public_ip ?? null,
        configured: Boolean(settings?.allowed_public_ip),
        matches: Boolean(
          currentIp && settings?.allowed_public_ip === currentIp
        ),
        updatedAt: settings?.updated_at ?? null
      },
      { headers: { "cache-control": "no-store" } }
    );
  } catch (error) {
    return networkError(error);
  }
}

export async function POST(request: NextRequest) {
  const currentIp = extractClientIp(request.headers);
  if (!currentIp) {
    return NextResponse.json(
      { error: "服务器无法识别当前网络，请在 Vercel 正式网址中重试。" },
      { status: 400 }
    );
  }

  try {
    const owner = await requireOwnerUser();
    const admin = getSupabaseAdmin();
    const settings = await getSettings(owner.id);

    if (settings) {
      const { error } = await admin
        .from("attendance_settings")
        .update({ allowed_public_ip: currentIp })
        .eq("user_id", owner.id);
      if (error) throw new Error(error.message);
    } else {
      let saved = false;
      for (let attempt = 0; attempt < 5 && !saved; attempt += 1) {
        const { error } = await admin.from("attendance_settings").insert({
          user_id: owner.id,
          store_login_code: createStoreLoginCode(),
          allowed_public_ip: currentIp
        });
        if (!error) {
          saved = true;
        } else if (error.code !== "23505") {
          throw new Error(error.message);
        } else {
          const concurrent = await getSettings(owner.id);
          if (concurrent) {
            const { error: updateError } = await admin
              .from("attendance_settings")
              .update({ allowed_public_ip: currentIp })
              .eq("user_id", owner.id);
            if (updateError) throw new Error(updateError.message);
            saved = true;
          }
        }
      }
      if (!saved) throw new Error("Network settings retry limit reached");
    }

    return NextResponse.json({
      currentIp,
      configuredIp: currentIp,
      configured: true,
      matches: true,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    return networkError(error);
  }
}
