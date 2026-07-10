import { DashboardContent } from "@/components/dashboard/dashboard-content";
import { AppShell } from "@/components/layout/app-shell";

export default function DashboardPage() {
  return (
    <AppShell
      title="ダッシュボード"
      description="店舗全体の勤怠状況を確認 / 查看门店整体考勤状态"
    >
      <DashboardContent />
    </AppShell>
  );
}
