import { AppShell } from "@/components/layout/app-shell";
import { AttendanceRuleSettingsPanel } from "@/components/settings/attendance-rule-settings-panel";
import { AttendanceSettingsPanel } from "@/components/settings/attendance-settings-panel";

export default function SettingsPage() {
  return (
    <AppShell
      title="规则设置 / ルール設定"
      description="设置员工打卡网络与迟到、早退判断标准"
    >
      <AttendanceSettingsPanel />
      <AttendanceRuleSettingsPanel />
    </AppShell>
  );
}
