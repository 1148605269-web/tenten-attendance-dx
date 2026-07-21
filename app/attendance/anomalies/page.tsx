import { AttendanceAnomaliesPanel } from "@/components/attendance-anomalies/attendance-anomalies-panel";
import { AppShell } from "@/components/layout/app-shell";

export default function AttendanceAnomaliesPage() {
  return (
    <AppShell
      title="异常复核 / 異常確認"
      description="对照排班、原始打卡和系统工时，老板确认后再进入工资计算"
      fixedCanvasWidth
    >
      <AttendanceAnomaliesPanel />
    </AppShell>
  );
}
