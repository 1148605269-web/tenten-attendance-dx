import { NextResponse } from "next/server";

import { getPwnedPasswordCount } from "@/lib/auth/pwned-password";

export const dynamic = "force-dynamic";

function response(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return response({ error: "请求格式不正确 / リクエスト形式が正しくありません" }, 400);
  }

  const password = (body as { password?: unknown })?.password;
  if (typeof password !== "string" || password.length < 8 || password.length > 256) {
    return response({ error: "密码长度不正确 / パスワードの長さが正しくありません" }, 400);
  }

  try {
    const count = await getPwnedPasswordCount(password);
    return response({ compromised: count > 0 });
  } catch {
    return response({
      error: "暂时无法完成密码安全检查，请稍后重试 / パスワード安全確認を再試行してください"
    }, 503);
  }
}
