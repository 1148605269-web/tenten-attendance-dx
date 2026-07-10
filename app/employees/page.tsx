import { EmployeesPanel } from "@/components/employees/employees-panel";
import { AppShell } from "@/components/layout/app-shell";

export default function EmployeesPage() {
  return (
    <AppShell
      title="従業員"
      description="店舗スタッフの一覧 / 门店员工列表"
    >
      <EmployeesPanel />
    </AppShell>
  );
}
