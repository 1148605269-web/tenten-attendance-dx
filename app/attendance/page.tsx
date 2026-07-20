import { MonthlyAttendancePanel } from "@/components/attendance-entry/monthly-attendance-panel";
import { AppShell } from "@/components/layout/app-shell";

export default function AttendancePage() {
  return (
    <AppShell
      title="考勤录入 / 勤怠入力"
      description="按员工逐日录入纸质打卡时间 / 従業員ごとにタイムカードを入力"
      fixedCanvasWidth
    >
      <MonthlyAttendancePanel />
    </AppShell>
  );
}
