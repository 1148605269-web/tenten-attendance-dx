import { AttendanceListPanel } from "@/components/attendance/attendance-list-panel";
import { AppShell } from "@/components/layout/app-shell";

export default function AttendancePage() {
  return (
    <AppShell
      title="勤怠一覧"
      description="CSVから取り込んだ勤怠データを確認 / 查看导入后的考勤数据"
    >
      <AttendanceListPanel />
    </AppShell>
  );
}
