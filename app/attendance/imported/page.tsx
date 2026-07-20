import { AttendanceListPanel } from "@/components/attendance/attendance-list-panel";
import { AppShell } from "@/components/layout/app-shell";

export default function ImportedAttendancePage() {
  return (
    <AppShell
      title="导入记录 / 取込記録"
      description="查看CSV或Excel导入的考勤与异常 / CSV・Excelの勤怠と異常を確認"
    >
      <AttendanceListPanel />
    </AppShell>
  );
}
