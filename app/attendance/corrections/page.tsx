import { CorrectionReviewPanel } from "@/components/attendance-corrections/correction-review-panel";
import { AppShell } from "@/components/layout/app-shell";

export default function AttendanceCorrectionsPage() {
  return (
    <AppShell
      title="补卡审核 / 打刻修正"
      description="保留原始打卡，老板决定最终采用时间并重新计算当天工时"
      fixedCanvasWidth
    >
      <CorrectionReviewPanel />
    </AppShell>
  );
}
