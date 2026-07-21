import { Clock3, Coffee, TimerReset } from "lucide-react";

import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AttendanceSettingsPanel } from "@/components/settings/attendance-settings-panel";

const rules = [
  {
    titleJa: "遅刻判定",
    titleZh: "迟到判定",
    value: "5",
    unit: "分以上",
    detail: "始業時刻から5分以上遅れた場合に異常として表示",
    icon: TimerReset
  },
  {
    titleJa: "長時間勤務",
    titleZh: "长时间劳动",
    value: "10",
    unit: "時間以上",
    detail: "1日の勤務時間が10時間以上の場合に注意表示",
    icon: Clock3
  },
  {
    titleJa: "休憩不足",
    titleZh: "休息不足",
    value: "45",
    unit: "分未満",
    detail: "6時間以上勤務かつ休憩45分未満の場合に検出",
    icon: Coffee
  }
];

export default function SettingsPage() {
  return (
    <AppShell
      title="ルール設定"
      description="勤怠チェック基準のUI / 考勤检查规则界面"
    >
      <AttendanceSettingsPanel />

      <div className="grid gap-6 lg:grid-cols-3">
        {rules.map((rule) => {
          const Icon = rule.icon;
          return (
            <Card key={rule.titleJa} className="overflow-hidden">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 place-items-center rounded-lg bg-emerald-50 text-brand-leaf ring-1 ring-emerald-100">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <CardTitle>{rule.titleJa}</CardTitle>
                    <CardDescription>{rule.titleZh}</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <label>
                  <span className="mb-2 block text-xs font-medium text-slate-500">
                    判定値 / 判定值
                  </span>
                  <div className="flex items-center gap-2">
                    <Input defaultValue={rule.value} inputMode="numeric" />
                    <span className="w-24 text-sm text-slate-500">{rule.unit}</span>
                  </div>
                </label>
                <p className="rounded-md bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-600">
                  {rule.detail}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>保存設定 / 保存设置</CardTitle>
          <CardDescription>
            店内网络设置已经保存到数据库；迟到、早退等判定值将在下一阶段接通。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">
            当前下方三个判定值仍是展示输入框，暂不影响打卡计算。
          </p>
          <Button type="button" disabled>
            保存
          </Button>
        </CardContent>
      </Card>
    </AppShell>
  );
}
