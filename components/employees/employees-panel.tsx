"use client";

import { useMemo } from "react";
import { Eye, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";
import { useAttendanceRecords } from "@/hooks/use-attendance-records";

export function EmployeesPanel() {
  const { records, source, error } = useAttendanceRecords();
  const isEmptyDb = source === "empty-db";
  const employees = useMemo(() => {
    const map = new Map<
      string,
      { employee_id: string; name: string; recordCount: number; latestDate: string }
    >();

    records.forEach((record) => {
      const current = map.get(record.employee_id);

      if (!current) {
        map.set(record.employee_id, {
          employee_id: record.employee_id,
          name: record.name,
          recordCount: 1,
          latestDate: record.date
        });
        return;
      }

      current.recordCount += 1;
      current.latestDate =
        record.date > current.latestDate ? record.date : current.latestDate;
    });

    return Array.from(map.values()).sort((a, b) =>
      a.employee_id.localeCompare(b.employee_id)
    );
  }, [records]);

  return (
    <>
      <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        {source === "database"
          ? "Supabase DBの勤怠データから従業員を集計しています / 正在从数据库考勤数据聚合员工"
          : isEmptyDb
            ? "従業員データがありません。CSVアップロードから登録してください。 / 暂无员工数据，请先上传CSV。"
            : source === "localStorage"
              ? "未ログインまたはdemo modeのため、未保存CSVプレビューから集計しています / 未登录或demo模式，从未保存CSV预览聚合"
              : "demo modeとしてサンプル従業員を表示しています / demo模式显示样本员工"}
      </div>

      {error && source !== "database" ? (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {error}
        </div>
      ) : null}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>従業員一覧 / 员工列表</CardTitle>
            <CardDescription>attendance_records から自動集計</CardDescription>
          </div>
          <Button type="button" disabled>
            <Plus className="h-4 w-4" aria-hidden="true" />
            追加
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <thead>
              <tr>
                <Th>従業員ID</Th>
                <Th>氏名</Th>
                <Th>勤怠件数</Th>
                <Th>最新勤務日</Th>
                <Th>状態</Th>
                <Th>詳細</Th>
              </tr>
            </thead>
            <tbody>
              {employees.length === 0 ? (
                <tr>
                  <Td colSpan={6} className="py-8 text-center text-slate-500">
                    従業員データがありません。CSVアップロードから登録してください。 / 暂无员工数据，请先上传CSV。
                  </Td>
                </tr>
              ) : (
                employees.map((employee) => (
                  <tr key={employee.employee_id}>
                    <Td className="font-mono text-xs">{employee.employee_id}</Td>
                    <Td className="font-medium text-slate-900">{employee.name}</Td>
                    <Td>{employee.recordCount}件</Td>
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
