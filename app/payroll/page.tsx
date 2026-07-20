import { AppShell } from "@/components/layout/app-shell";
import { MonthlyPayrollPanel } from "@/components/payroll/monthly-payroll-panel";

export default function PayrollPage() {
  return (
    <AppShell
      title="月度工资 / 月次給与"
      description="计算应发工资、填写缺勤扣款并确认锁定 / 給与を計算して確定"
    >
      <MonthlyPayrollPanel />
    </AppShell>
  );
}
