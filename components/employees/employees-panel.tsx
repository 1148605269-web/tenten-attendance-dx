"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Eye, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { useAttendanceRecords } from "@/hooks/use-attendance-records";

type EmployeeMonthlySummary = {
  employee_id: string;
  name: string;
  month: string;
  total_records: number;
  anomaly_count: number;
  absence_count: number;
  total_work_hours: number;
  latestDate: string;
};

function getRecordMonth(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.slice(0, 7) : "";
}

function formatWorkHours(hours: number) {
  const rounded = Math.round(hours * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}h` : `${rounded.toFixed(1)}h`;
}

export function EmployeesPanel() {
  const { records, source, error } = useAttendanceRecords();
  const isEmptyDb = source === "empty-db";
  const [selectedMonth, setSelectedMonth] = useState("");

  const monthOptions = useMemo(() => {
    const months = new Set<string>();

    records.forEach((record) => {
      const month = getRecordMonth(record.date);
      if (month) {
        months.add(month);
      }
    });

    return Array.from(months).sort((a, b) => b.localeCompare(a));
  }, [records]);

  const latestMonth = monthOptions[0] ?? "";

  useEffect(() => {
    if (!latestMonth) {
      setSelectedMonth("");
      return;
    }

    if (!selectedMonth || !monthOptions.includes(selectedMonth)) {
      setSelectedMonth(latestMonth);
    }
  }, [latestMonth, monthOptions, selectedMonth]);

  const activeMonth = selectedMonth || latestMonth;

  const employees = useMemo(() => {
    const map = new Map<string, EmployeeMonthlySummary>();

    records.forEach((record) => {
      const month = getRecordMonth(record.date);

      if (!month || month !== activeMonth) {
        return;
      }

      const current = map.get(record.employee_id);
      const workHours = Number.isFinite(record.work_hours)
        ? record.work_hours
        : 0;
      const hasAnomaly = record.anomaly_types.length > 0;
      const isAbsent = record.status === "absent";

      if (!current) {
        map.set(record.employee_id, {
          employee_id: record.employee_id,
          name: record.name,
          month,
          total_records: 1,
          anomaly_count: hasAnomaly ? 1 : 0,
          absence_count: isAbsent ? 1 : 0,
          total_work_hours: workHours,
          latestDate: record.date
        });
        return;
      }

      current.total_records += 1;
      current.anomaly_count += hasAnomaly ? 1 : 0;
      current.absence_count += isAbsent ? 1 : 0;
      current.total_work_hours += workHours;

      if (record.date > current.latestDate) {
        current.latestDate = record.date;
        current.name = record.name;
      }
    });

    return Array.from(map.values()).sort((a, b) =>
      a.employee_id.localeCompare(b.employee_id)
    );
  }, [activeMonth, records]);

  return (
    <>
      <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800 shadow-sm shadow-emerald-100/60">
        {source === "database"
          ? "Supabase DBの勤怠データから従業員を集計しています / 正在从数据库考勤数据聚合员工"
          : isEmptyDb
            ? "従業員データがありません。CSVアップロードから登録してください。 / 暂无员工数据，请先上传CSV。"
            : source === "localStorage"
              ? "未ログインまたはdemo modeのため、未保存CSVプレビューから集計しています / 未登录或demo模式，从未保存CSV预览聚合"
              : "demo modeとしてサンプル従業員を表示しています / demo模式显示样本员工"}
      </div>

      {error && source !== "database" ? (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800 shadow-sm shadow-amber-100/60">
          {error}
        </div>
      ) : null}

      <div className="mb-6 rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-200/70">
        <div className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-950">
              <CalendarDays className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              月別集計 / 月份统计
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              最新月を初期選択し、従業員ごとの勤務時間を集計します。
            </p>
          </div>
          <label className="w-full sm:w-64">
            <span className="mb-2 block text-xs font-medium text-slate-500">
              月 / 月份
            </span>
            <Select
              value={activeMonth}
              onChange={(event) => setSelectedMonth(event.target.value)}
              disabled={monthOptions.length === 0}
            >
              {monthOptions.length === 0 ? (
                <option value="">データなし / 无数据</option>
              ) : (
                monthOptions.map((month) => (
                  <option key={month} value={month}>
                    {month}
                  </option>
                ))
              )}
            </Select>
          </label>
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>従業員一覧 / 员工列表</CardTitle>
            <CardDescription>
              attendance_records から{activeMonth ? ` ${activeMonth} ` : " "}
              の月次データを自動集計
            </CardDescription>
          </div>
          <Button type="button" disabled>
            <Plus className="h-4 w-4" aria-hidden="true" />
            追加
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <Table className="min-w-[980px]">
            <thead>
              <tr>
                <Th>従業員ID</Th>
                <Th>氏名</Th>
                <Th>勤怠件数</Th>
                <Th>異常件数</Th>
                <Th>欠勤数</Th>
                <Th>月間総勤務時間 / 每月总工时</Th>
                <Th>最新勤務日</Th>
                <Th>状態</Th>
                <Th>詳細</Th>
              </tr>
            </thead>
            <tbody>
              {employees.length === 0 ? (
                <tr>
                  <Td colSpan={9} className="py-8 text-center text-slate-500">
                    従業員データがありません。CSVアップロードから登録してください。 / 暂无员工数据，请先上传CSV。
                  </Td>
                </tr>
              ) : (
                employees.map((employee) => (
                  <tr key={employee.employee_id}>
                    <Td className="font-mono text-xs">{employee.employee_id}</Td>
                    <Td className="font-medium text-slate-900">{employee.name}</Td>
                    <Td>{employee.total_records}件</Td>
                    <Td>
                      <span className="font-semibold text-amber-700">
                        {employee.anomaly_count}
                      </span>
                      件
                    </Td>
                    <Td>
                      <span className="font-semibold text-rose-700">
                        {employee.absence_count}
                      </span>
                      件
                    </Td>
                    <Td>
                      <span className="block text-xs text-slate-500">
                        月間総勤務時間
                      </span>
                      <span className="text-base font-semibold text-slate-950">
                        {formatWorkHours(employee.total_work_hours)}
                      </span>
                    </Td>
                    <Td>{employee.latestDate}</Td>
                    <Td>
                      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
                        在籍
                      </span>
                    </Td>
                    <Td>
                      <Button type="button" variant="secondary" size="sm" disabled>
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        詳細
                      </Button>
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
