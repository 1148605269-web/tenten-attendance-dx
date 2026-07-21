import {
  CheckCircle2,
  Citrus,
  FileSpreadsheet,
  ShieldCheck,
  UsersRound
} from "lucide-react";

import { LoginForm } from "@/components/auth/login-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  const featureItems = [
    {
      label: "每周排班 / 週間シフト",
      detail: "拖动时间块，发布后员工可查看",
      icon: UsersRound
    },
    {
      label: "员工手机打卡 / スマホ打刻",
      detail: "店内 WiFi、迟到早退和漏卡提醒",
      icon: CheckCircle2
    },
    {
      label: "工资与 Excel / 給与・Excel",
      detail: "实际工时、计薪确认和年度汇总",
      icon: FileSpreadsheet
    },
    {
      label: "安全保存 / 安全な保存",
      detail: "账号隔离、泄露密码检查和审计记录",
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
                小型门店排班・打卡・计薪 / シフト・打刻・給与
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-normal text-white md:text-5xl">
                天天鲜果 勤怠チェックDX
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-emerald-50/80">
                老板每周排班，员工在店内用手机打卡；系统自动整理实际工时、
                异常与工资数据，最终计薪工时仍由老板确认。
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
            <span>老板专用管理账号 / オーナー管理アカウント</span>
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
                  使用老板邮箱和密码；新注册密码会检查是否曾经泄露。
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
