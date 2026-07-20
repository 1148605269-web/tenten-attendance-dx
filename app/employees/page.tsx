import { EmployeesPanel } from "@/components/employees/employees-panel";
import { AppShell } from "@/components/layout/app-shell";

export default function EmployeesPage() {
  return (
    <AppShell
      title="员工管理 / 従業員管理"
      description="添加员工、设置工资类型和保存调薪历史 / 従業員と給与条件を管理"
    >
      <EmployeesPanel />
    </AppShell>
  );
}
