"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, UserRoundCheck, UserRoundX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { StaffAccessPanel } from "@/components/employees/staff-access-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { useEmployees } from "@/hooks/use-employees";
import {
  addCompensationRate,
  createEmployeeWithRate,
  fetchCompensationHistory,
  setEmployeeActive
} from "@/lib/repositories/employees";
import type {
  CompensationRate,
  CompensationRateInput,
  EmploymentType
} from "@/types/employee";

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function emptyRate(): CompensationRateInput {
  return {
    employmentType: "hourly",
    hourlyRateYen: 1200,
    monthlySalaryYen: null,
    requiredMonthlyMinutes: null,
    overtimeHourlyRateYen: null,
    effectiveMonth: currentMonth()
  };
}

function RateFields({
  value,
  onChange
}: {
  value: CompensationRateInput;
  onChange: (value: CompensationRateInput) => void;
}) {
  function setNumber(field: keyof CompensationRateInput, raw: string) {
    onChange({ ...value, [field]: raw === "" ? null : Number(raw) });
  }

  return (
    <>
      <label>
        <span className="mb-1 block text-xs font-medium text-slate-600">工资类型 / 雇用区分</span>
        <Select
          value={value.employmentType}
          onChange={(event) =>
            onChange({
              ...emptyRate(),
              effectiveMonth: value.effectiveMonth,
              employmentType: event.target.value as EmploymentType,
              hourlyRateYen: event.target.value === "hourly" ? 1200 : null,
              monthlySalaryYen: event.target.value === "salaried" ? 300000 : null,
              requiredMonthlyMinutes: event.target.value === "salaried" ? 18000 : null,
              overtimeHourlyRateYen: event.target.value === "salaried" ? 1300 : null
            })
          }
        >
          <option value="hourly">小时工 / 時給</option>
          <option value="salaried">正式员工 / 正社員</option>
        </Select>
      </label>
      <label>
        <span className="mb-1 block text-xs font-medium text-slate-600">生效月份 / 適用月</span>
        <Input
          type="month"
          value={value.effectiveMonth}
          onChange={(event) => onChange({ ...value, effectiveMonth: event.target.value })}
        />
      </label>
      {value.employmentType === "hourly" ? (
        <label>
          <span className="mb-1 block text-xs font-medium text-slate-600">时薪（日元）/ 時給</span>
          <Input
            type="number"
            min="0"
            value={value.hourlyRateYen ?? ""}
            onChange={(event) => setNumber("hourlyRateYen", event.target.value)}
          />
        </label>
      ) : (
        <>
          <label>
            <span className="mb-1 block text-xs font-medium text-slate-600">固定月薪（日元）/ 固定月給</span>
            <Input
              type="number"
              min="0"
              value={value.monthlySalaryYen ?? ""}
              onChange={(event) => setNumber("monthlySalaryYen", event.target.value)}
            />
          </label>
          <label>
            <span className="mb-1 block text-xs font-medium text-slate-600">每月规定工时 / 月間所定時間</span>
            <Input
              type="number"
              min="0"
              step="0.25"
              value={(value.requiredMonthlyMinutes ?? 0) / 60}
              onChange={(event) =>
                onChange({
                  ...value,
                  requiredMonthlyMinutes: Math.round(Number(event.target.value) * 60)
                })
              }
            />
          </label>
          <label>
            <span className="mb-1 block text-xs font-medium text-slate-600">加班时薪（日元）/ 残業時給</span>
            <Input
              type="number"
              min="0"
              value={value.overtimeHourlyRateYen ?? ""}
              onChange={(event) => setNumber("overtimeHourlyRateYen", event.target.value)}
            />
          </label>
        </>
      )}
    </>
  );
}

function formatRate(rate?: CompensationRate) {
  if (!rate) return "未设置 / 未設定";
  if (rate.employmentType === "hourly") return `小时工 / 時給　¥${rate.hourlyRateYen?.toLocaleString()}`;
  return `正式员工 / 正社員　月薪 ¥${rate.monthlySalaryYen?.toLocaleString()}　规定 ${((rate.requiredMonthlyMinutes ?? 0) / 60).toFixed(2)}h　加班 ¥${rate.overtimeHourlyRateYen?.toLocaleString()}/h`;
}

export function EmployeesPanel() {
  const { employees, isLoading, error, refresh } = useEmployees(true);
  const [rates, setRates] = useState<CompensationRate[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [employeeId, setEmployeeId] = useState("");
  const [name, setName] = useState("");
  const [rate, setRate] = useState<CompensationRateInput>(emptyRate);
  const [raiseEmployeeId, setRaiseEmployeeId] = useState("");
  const [raiseRate, setRaiseRate] = useState<CompensationRateInput>(emptyRate);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const loadRates = useCallback(async () => {
    try {
      setRates(await fetchCompensationHistory());
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "工资标准读取失败 / 給与条件を読み込めませんでした");
    }
  }, []);

  useEffect(() => {
    void loadRates();
  }, [loadRates]);

  const latestRates = useMemo(() => {
    const map = new Map<string, CompensationRate>();
    for (const item of rates) if (!map.has(item.employeeId)) map.set(item.employeeId, item);
    return map;
  }, [rates]);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!employeeId.trim() || !name.trim()) {
      setMessage("请填写员工编号和姓名 / 従業員IDと氏名を入力してください");
      return;
    }
    setSaving(true);
    try {
      await createEmployeeWithRate({ employeeId, name, rate });
      setEmployeeId("");
      setName("");
      setRate(emptyRate());
      setShowCreate(false);
      setMessage("员工已添加 / 従業員を追加しました");
      await Promise.all([refresh(), loadRates()]);
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "保存失败 / 保存できませんでした");
    } finally {
      setSaving(false);
    }
  }

  async function handleRaise(event: React.FormEvent) {
    event.preventDefault();
    if (!raiseEmployeeId) return;
    setSaving(true);
    try {
      await addCompensationRate(raiseEmployeeId, raiseRate);
      setRaiseEmployeeId("");
      setRaiseRate(emptyRate());
      setMessage("新工资标准已保存，历史标准保持不变 / 新しい給与条件を保存しました");
      await loadRates();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "保存失败 / 保存できませんでした");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(id: string, active: boolean) {
    try {
      await setEmployeeActive(id, active);
      setMessage(active ? "员工已重新启用 / 従業員を有効にしました" : "员工已停用，历史数据仍保留 / 従業員を停止しました");
      await refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "状态修改失败 / 状態を変更できませんでした");
    }
  }

  return (
    <div className="space-y-6">
      {(message || error) && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message || error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">员工管理 / 従業員管理</h2>
          <p className="text-sm text-slate-500">老板可以添加员工、选择工资类型，并保留调薪历史。</p>
        </div>
        <Button type="button" onClick={() => setShowCreate((value) => !value)}>
          <Plus className="h-4 w-4" /> 新增员工 / 従業員追加
        </Button>
      </div>

      {showCreate && (
        <Card>
          <CardHeader><CardTitle>新增员工 / 従業員追加</CardTitle></CardHeader>
          <CardContent>
            <form className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" onSubmit={handleCreate}>
              <label>
                <span className="mb-1 block text-xs font-medium text-slate-600">员工编号 / 従業員ID</span>
                <Input value={employeeId} onChange={(event) => setEmployeeId(event.target.value)} placeholder="E001" />
              </label>
              <label>
                <span className="mb-1 block text-xs font-medium text-slate-600">姓名 / 氏名</span>
                <Input value={name} onChange={(event) => setName(event.target.value)} />
              </label>
              <RateFields value={rate} onChange={setRate} />
              <div className="flex items-end gap-2">
                <Button type="submit" disabled={saving}>保存 / 保存</Button>
                <Button type="button" variant="secondary" onClick={() => setShowCreate(false)}>取消 / キャンセル</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <Table className="min-w-[900px]">
            <thead><tr><Th>员工编号</Th><Th>姓名 / 氏名</Th><Th>当前工资标准 / 現在の給与条件</Th><Th>状态 / 状態</Th><Th>操作 / 操作</Th></tr></thead>
            <tbody>
              {isLoading ? (
                <tr><Td colSpan={5} className="py-8 text-center text-slate-500">读取中 / 読み込み中...</Td></tr>
              ) : employees.length === 0 ? (
                <tr><Td colSpan={5} className="py-8 text-center text-slate-500">暂无员工，请点击“新增员工”。</Td></tr>
              ) : employees.map((employee) => (
                <tr key={employee.id}>
                  <Td className="font-mono text-xs">{employee.employeeId}</Td>
                  <Td className="font-medium text-slate-900">{employee.name}</Td>
                  <Td>{formatRate(latestRates.get(employee.id))}</Td>
                  <Td>{employee.isActive ? "在职 / 在籍" : "停用 / 停止"}</Td>
                  <Td>
                    <Button type="button" size="sm" variant="secondary" onClick={() => void toggleActive(employee.id, !employee.isActive)}>
                      {employee.isActive ? <UserRoundX className="h-4 w-4" /> : <UserRoundCheck className="h-4 w-4" />}
                      {employee.isActive ? "停用" : "启用"}
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </CardContent>
      </Card>

      <StaffAccessPanel employees={employees} />

      <Card>
        <CardHeader><CardTitle>添加调薪记录 / 給与条件の変更</CardTitle></CardHeader>
        <CardContent>
          <form className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" onSubmit={handleRaise}>
            <label>
              <span className="mb-1 block text-xs font-medium text-slate-600">员工 / 従業員</span>
              <Select value={raiseEmployeeId} onChange={(event) => setRaiseEmployeeId(event.target.value)}>
                <option value="">请选择 / 選択してください</option>
                {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.employeeId}　{employee.name}</option>)}
              </Select>
            </label>
            <RateFields value={raiseRate} onChange={setRaiseRate} />
            <div className="flex items-end">
              <Button type="submit" disabled={saving || !raiseEmployeeId}><RefreshCw className="h-4 w-4" /> 保存新标准</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
