import { CheckCircle2, Sprout } from "lucide-react";

import { LoginForm } from "@/components/auth/login-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-8 lg:grid-cols-[1fr_420px]">
        <section className="space-y-7">
          <div className="inline-flex items-center gap-3 rounded-md border border-emerald-100 bg-white px-4 py-3 shadow-sm">
            <div className="grid h-10 w-10 place-items-center rounded-md bg-emerald-50 text-brand-leaf">
              <Sprout className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-950">天天鲜果</p>
              <p className="text-xs text-slate-500">水果店 + 果汁/甜品飲食店</p>
            </div>
          </div>

          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-brand-leaf">
              勤怠CSVチェックSaaS / 考勤CSV检查系统
            </p>
            <h1 className="mt-3 text-3xl font-semibold text-slate-950 md:text-5xl">
              天天鲜果 勤怠チェックDX
            </h1>
            <p className="mt-4 text-base leading-7 text-slate-600">
              小型飲食店の勤怠CSVを確認し、遅刻・欠勤・休憩不足・長時間勤務を
              見える化するための管理画面です。第一阶段ではログインUIと基本画面を用意します。
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              "CSV取り込み / CSV导入",
              "異常一覧 / 异常列表",
              "ルール設定 / 规则设置"
            ].map((label) => (
              <div
                key={label}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm"
              >
                <CheckCircle2 className="h-4 w-4 text-brand-leaf" aria-hidden="true" />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>

        <Card className="shadow-soft">
          <CardHeader>
            <CardTitle>ログイン / 登录</CardTitle>
            <p className="mt-1 text-sm text-slate-500">
              Supabase Auth のメール・パスワード認証を使用します。
            </p>
          </CardHeader>
          <CardContent>
            <LoginForm />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
