import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export async function getAuthenticatedContext() {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase环境变量未设置 / Supabase環境変数が未設定です");
  }

  const supabase = createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    throw new Error(error?.message || "请先登录 / ログインしてください");
  }

  return { supabase, user: data.user };
}
