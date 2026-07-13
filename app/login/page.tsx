import {
  CheckCircle2,
  Citrus,
  Database,
  FileSpreadsheet,
  ShieldCheck,
  UsersRound
} from "lucide-react";

import { LoginForm } from "@/components/auth/login-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  const featureItems = [
    {
      label: "CSV / Excel対応",
      detail: "CSV、xlsx、xls形式",
      icon: FileSpreadsheet
    },
    {
      label: "自動異常判定",
      detail: "遅刻・欠勤・休憩不足",
      icon: CheckCircle2
    },
    {
      label: "Supabase DB保存",
      detail: "データを安全に保存・管理",
      icon: Database
    },
    {
      label: "ユーザー別データ管理",
      detail: "RLSでデータを分離",
      icon: ShieldCheck
    }
  ];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6">
      <div className="mx-auto grid min-h-[calc(100vh-3rem)] max-w-7xl overflow-hidden rounded-lg border border-slate-200 bg-white shadow-panel lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative flex min-h-[560px] flex-col justify-between overflow-hidden bg-brand-forest px-7 py-8 text-white md:px-12">
          <div className="relative z-10">
            <div className="inline-flex items-center gap-3 rounded-lg border border-white/15 bg-white/10 px-4 py-3">
              <div className="grid h-11 w-11 place-items-center rounded-lg bg-brand-citrus text-white">
                <Citrus className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">天天鲜果</p>
                <p className="text-xs text-emerald-50/75">
                  水果店 + 果汁/甜品飲食店
                </p>
              </div>
            </div>

            <div className="mt-16 max-w-2xl">
              <p className="text-sm font-semibold text-emerald-100">
                勤怠CSVチェックSaaS / 考勤CSV检查系统
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-normal text-white md:text-5xl">
                天天鲜果 勤怠チェックDX
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-emerald-50/80">
                小型飲食店の勤怠CSV / Excelを確認し、遅刻・欠勤・休憩不足・
                長時間勤務を見える化するための管理画面です。
              </p>
            </div>

            <div className="mt-10 grid gap-3 sm:grid-cols-2">
              {featureItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="rounded-lg border border-white/10 bg-white/[0.08] px-4 py-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-white/10 text-brand-citrus">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {item.label}
                        </p>
                        <p className="mt-1 text-xs text-emerald-50/70">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-3 text-xs text-emerald-50/65">
            <UsersRound className="h-4 w-4" aria-hidden="true" />
            <span>個人学習・ポートフォリオ用途 / 面接展示用</span>
          </div>
        </section>

        <section className="flex items-center justify-center bg-slate-50 px-5 py-10 md:px-10">
          <div className="w-full max-w-md">
            <div className="mb-6 flex justify-end">
              <div className="grid h-12 w-12 place-items-center rounded-lg bg-emerald-50 text-brand-leaf ring-1 ring-emerald-100">
                <Citrus className="h-6 w-6" aria-hidden="true" />
              </div>
            </div>

            <Card className="shadow-panel">
              <CardHeader className="px-6 py-5">
                <CardTitle className="text-lg">ログイン / 登录</CardTitle>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  Supabase Auth のメール・パスワード認証を使用します。
                </p>
              </CardHeader>
              <CardContent className="p-6">
                <LoginForm />
              </CardContent>
            </Card>
          </div>
        </section>
      </div>
    </main>
  );
}
