"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { formatDuration } from "@/lib/attendance/time";
import {
  fetchAnnualReport,
  type AnnualReport
} from "@/lib/payroll/annual-report";
import { downloadAnnualWorkbook } from "@/lib/payroll/export-annual-xlsx";

export function AnnualReportPanel() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [report, setReport] = useState<AnnualReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setReport(await fetchAnnualReport(year));
      setMessage("");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "报表读取失败 / レポートを読み込めませんでした");
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const totals = useMemo(() => report?.employees.reduce((total, employee) => ({ minutes: total.minutes + employee.totalMinutes, pay: total.pay + employee.totalGrossPayYen }), { minutes: 0, pay: 0 }) ?? { minutes: 0, pay: 0 }, [report]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
        <label className="w-40"><span className="mb-1 block text-xs font-medium text-slate-600">年份 / 年</span><Input type="number" min="2020" max="2100" value={year} onChange={(event) => setYear(Number(event.target.value))} /></label>
        <div className="flex gap-2"><Button type="button" variant="secondary" onClick={() => void refresh()} disabled={loading}><RefreshCw className="h-4 w-4" />刷新</Button><Button type="button" onClick={() => report && downloadAnnualWorkbook(report)} disabled={!report || report.employees.length === 0}><Download className="h-4 w-4" />下载 Excel</Button></div>
      </div>
      {message && <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{message}</div>}
      <div className="grid gap-4 sm:grid-cols-2"><div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5"><span className="text-sm text-emerald-800">全年计薪工时 / 年間勤務時間</span><strong className="mt-1 block text-2xl text-emerald-950">{formatDuration(totals.minutes)}</strong></div><div className="rounded-lg border border-orange-200 bg-orange-50 p-5"><span className="text-sm text-orange-800">全年应发工资 / 年間支給予定額</span><strong className="mt-1 block text-2xl text-orange-950">¥{totals.pay.toLocaleString("ja-JP")}</strong></div></div>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"><div className="overflow-x-auto"><Table className="min-w-[1700px]"><thead><tr><Th>员工</Th>{Array.from({ length: 12 }, (_, index) => <Th key={index}>{index + 1}月工时</Th>)}<Th>全年工时</Th><Th>全年工资</Th></tr></thead><tbody>{loading ? <tr><Td colSpan={15} className="py-10 text-center">读取中...</Td></tr> : report?.employees.map((employee) => <tr key={employee.employeeId}><Td><span className="block font-medium">{employee.name}</span><span className="text-xs text-slate-500">{employee.employeeCode}</span></Td>{employee.months.map((month) => <Td key={month.month}>{month.status === "confirmed" ? <><span className="block font-mono">{formatDuration(month.payableWorkMinutes)}</span><span className="text-xs text-slate-500">¥{month.grossPayYen.toLocaleString("ja-JP")}</span></> : <span className="text-xs text-amber-700">未确认</span>}</Td>)}<Td className="font-mono font-semibold">{formatDuration(employee.totalMinutes)}</Td><Td className="font-semibold text-emerald-800">¥{employee.totalGrossPayYen.toLocaleString("ja-JP")}</Td></tr>)}</tbody></Table></div></div>
    </div>
  );
}
