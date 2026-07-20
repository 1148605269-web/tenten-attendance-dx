import { AppShell } from "@/components/layout/app-shell";
import { AnnualReportPanel } from "@/components/reports/annual-report-panel";

export default function AnnualReportPage() {
  return (
    <AppShell
      title="年度报表 / 年間レポート"
      description="查看全年工时与应发工资并下载Excel / 年間勤務時間と給与をExcel出力"
    >
      <AnnualReportPanel />
    </AppShell>
  );
}
