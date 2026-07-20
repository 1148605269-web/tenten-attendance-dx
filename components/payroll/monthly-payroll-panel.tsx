"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Calculator, Lock, LockOpen, RefreshCw, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { formatDuration } from "@/lib/attendance/time";
import {
  buildPayrollDraft,
  confirmPayrollPeriod,
  saveAbsenceDeduction,
  unlockPayrollPeriod,
  type PayrollMonthData
} from "@/lib/repositories/payroll";

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function yen(value: number) {
  return `¥${value.toLocaleString("ja-JP")}`;
}

export function MonthlyPayrollPanel() {
  const [month, setMonth] = useState(currentMonth());
  const [data, setData] = useState<PayrollMonthData | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [deductions, setDeductions] = useState<Record<string, { amount: number; memo: string }>>({});

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const result = await buildPayrollDraft(month);
      setData(result);
      setDeductions(Object.fromEntries(result.entries.map((entry) => [entry.id, { amount: entry.absenceDeductionYen, memo: entry.absenceDeductionMemo }])));
      setMessage("");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "工资读取失败 / 給与を読み込めませんでした");
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const total = useMemo(() => data?.entries.reduce((sum, entry) => sum + entry.grossPayYen, 0) ?? 0, [data]);

  async function saveDeduction(entryId: string) {
    const value = deductions[entryId];
    if (!value) return;
    try {
      await saveAbsenceDeduction(entryId, value.amount, value.memo);
      setMessage("缺勤扣款已保存 / 欠勤控除を保存しました");
      await refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "保存失败 / 保存できませんでした");
    }
  }

  async function handleConfirm() {
    if (!data || data.issues.length > 0) return;
    if (!window.confirm("确认后将锁定本月考勤和工资。继续吗？ / 確定後は勤怠と給与がロックされます。続行しますか？")) return;
    try {
      await confirmPayrollPeriod(data.periodId);
      setMessage("本月工资已确认并锁定 / 月次給与を確定しました");
      await refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "确认失败 / 確定できませんでした");
    }
  }

  async function handleUnlock() {
    if (!data || !window.confirm("解除确认后可以修改历史数据。继续吗？ / ロックを解除しますか？")) return;
    try {
      await unlockPayrollPeriod(data.periodId);
      setMessage("已解除确认 / ロックを解除しました");
      await refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "解除失败 / 解除できませんでした");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
        <label className="w-full sm:w-56"><span className="mb-1 block text-xs font-medium text-slate-600">月份 / 対象月</span><Input type="month" value={month} onChange={(event) => setMonth(event.target.value)} /></label>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" onClick={() => void refresh()} disabled={loading}><RefreshCw className="h-4 w-4" />重新计算</Button>
          {data?.status === "confirmed" ? (
            <Button type="button" variant="secondary" onClick={() => void handleUnlock()}><LockOpen className="h-4 w-4" />解除确认</Button>
          ) : (
            <Button type="button" onClick={() => void handleConfirm()} disabled={!data || data.issues.length > 0 || loading}><Lock className="h-4 w-4" />确认并锁定</Button>
          )}
        </div>
      </div>

      {message && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>}
      {data?.issues.length ? <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"><strong>确认前需要处理 / 確定前に対応してください</strong><ul className="mt-2 list-disc pl-5">{data.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul></div> : null}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div className="flex items-center gap-2"><Calculator className="h-5 w-5 text-emerald-700" /><strong>工资明细 / 給与明細</strong></div><div className="text-right"><span className="block text-xs text-slate-500">应发合计 / 支給予定合計</span><strong className="text-xl">{yen(total)}</strong></div></div>
        <div className="overflow-x-auto">
          <Table className="min-w-[1300px]">
            <thead><tr><Th>员工</Th><Th>类型</Th><Th>计薪工时</Th><Th>工资标准</Th><Th>规定工时</Th><Th>加班工时</Th><Th>基本工资</Th><Th>加班费</Th><Th>缺勤扣款</Th><Th>扣款备注</Th><Th>应发工资</Th><Th></Th></tr></thead>
            <tbody>
              {loading ? <tr><Td colSpan={12} className="py-10 text-center text-slate-500">计算中 / 計算中...</Td></tr> : data?.entries.map((entry) => {
                const editable = data.status !== "confirmed" && entry.rate.employmentType === "salaried";
                const deduction = deductions[entry.id] ?? { amount: entry.absenceDeductionYen, memo: entry.absenceDeductionMemo };
                return <tr key={entry.id}><Td><span className="block font-medium">{entry.employee.name}</span><span className="text-xs text-slate-500">{entry.employee.employeeId}</span></Td><Td>{entry.rate.employmentType === "hourly" ? "小时工 / 時給" : "正式员工 / 正社員"}</Td><Td className="font-mono">{formatDuration(entry.payableWorkMinutes)}</Td><Td>{entry.rate.employmentType === "hourly" ? `${yen(entry.rate.hourlyRateYen ?? 0)}/h` : yen(entry.rate.monthlySalaryYen ?? 0)}</Td><Td>{entry.rate.employmentType === "salaried" ? formatDuration(entry.rate.requiredMonthlyMinutes ?? 0) : "—"}</Td><Td>{formatDuration(entry.overtimeMinutes)}</Td><Td>{yen(entry.basePayYen)}</Td><Td>{yen(entry.overtimePayYen)}</Td><Td>{editable ? <Input className="w-28" type="number" min="0" value={deduction.amount} onChange={(event) => setDeductions((current) => ({ ...current, [entry.id]: { ...deduction, amount: Number(event.target.value) } }))} /> : yen(entry.absenceDeductionYen)}</Td><Td>{editable ? <Input className="w-44" value={deduction.memo} onChange={(event) => setDeductions((current) => ({ ...current, [entry.id]: { ...deduction, memo: event.target.value } }))} /> : entry.absenceDeductionMemo || "—"}</Td><Td className="font-semibold text-emerald-800">{yen(entry.grossPayYen)}</Td><Td>{editable ? <Button type="button" size="sm" variant="secondary" onClick={() => void saveDeduction(entry.id)}><Save className="h-4 w-4" />保存</Button> : null}</Td></tr>;
              })}
            </tbody>
          </Table>
        </div>
      </div>
      {data?.status === "confirmed" && <p className="text-sm text-slate-500">确认时间 / 確定日時：{data.confirmedAt ? new Date(data.confirmedAt).toLocaleString("ja-JP") : "—"}</p>}
    </div>
  );
}
