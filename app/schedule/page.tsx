import { AppShell } from "@/components/layout/app-shell";
import { WeeklySchedulePanel } from "@/components/schedule/weekly-schedule-panel";

export default function SchedulePage() {
  return (
    <AppShell
      title="每周排班 / 週間シフト"
      description="按天拖动彩色时间条安排每位员工的上下班时间；保存草稿后再发布给员工。"
      fixedCanvasWidth
    >
      <WeeklySchedulePanel />
    </AppShell>
  );
}
