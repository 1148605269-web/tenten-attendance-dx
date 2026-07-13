"use client";

import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { SeverityBadge } from "@/components/ui/status-badge";
import { Table, Td, Th } from "@/components/ui/table";
import { anomalyLabels } from "@/lib/attendance-rules";
import { createAnomalyResultCsv } from "@/lib/csv-parser";
import { useAttendanceRecords } from "@/hooks/use-attendance-records";
import type {
  AttendanceAnomalyType,
  AttendanceCheckResult
} from "@/types/attendance";

const anomalyOptions = Object.entries(anomalyLabels) as Array<
  [AttendanceAnomalyType, string]
>;

function downloadCsv(records: AttendanceCheckResult[]) {
  const anomalyCount = records.filter(
    (record) => record.anomaly_types.length > 0
  ).length;

  if (anomalyCount === 0) {
    return false;
  }

  const csv = createAnomalyResultCsv(records);
  const blob = new Blob(["\uFEFF", csv], {
    type: "text/csv;charset=utf-8"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "attendance-anomalies.csv";
  link.click();
  URL.revokeObjectURL(url);
  return true;
}

export function AttendanceListPanel() {
  const { records, source, error, isLoading } = useAttendanceRecords();
  const isEmptyDb = source === "empty-db";
  const [date, setDate] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [anomaly, setAnomaly] = useState("");
  const [message, setMessage] = useState("");

  const employeeOptions = useMemo(() => {
    const map = new Map<string, string>();
    records.forEach((record) => map.set(record.employee_id, record.name));
    return Array.from(map.entries());
  }, [records]);

  const filteredRecords = records.filter((record) => {
    const dateMatched = !date || record.date === date;
    const employeeMatched = !employeeId || record.employee_id === employeeId;
    const anomalyMatched =
      !anomaly ||
      (anomaly === "normal"
        ? record.anomaly_types.length === 0
        : record.anomaly_types.includes(anomaly as AttendanceAnomalyType));

    return dateMatched && employeeMatched && anomalyMatched;
  });

  const anomalyCount = records.filter(
    (record) => record.anomaly_types.length > 0
  ).length;

  function handleExport() {
    setMessage(
      downloadCsv(records)
        ? "異常結果CSVを出力しました / 已导出异常结果CSV"
        : "出力できる異常データがありません / 没有可导出的异常数据"
    );
  }

  return (
    <>
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800 shadow-sm shadow-emerald-100/60">
        {source === "database"
          ? "Supabase DBの勤怠データを表示しています / 正在显示数据库中的考勤数据"
          : isEmptyDb
            ? "勤怠データがありません。CSVアップロードから登録してください。 / 暂无勤怠数据，请先上传CSV。"
            : source === "localStorage"
              ? "未ログインまたはdemo modeのため、未保存CSVプレビューを表示しています / 未登录或demo模式，显示未保存CSV预览"
              : "demo modeとしてサンプル判定結果を表示しています / demo模式显示样本判定结果"}
      </div>

      {error && source !== "database" ? (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800 shadow-sm shadow-amber-100/60">
          {error}
        </div>
      ) : null}

      <div className="mt-6 rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-200/70">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-950">
            フィルター / 筛选
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            CSV判定結果から絞り込みます。
          </p>
        </div>
        <div className="p-5">
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto]">
            <label>
              <span className="mb-2 block text-xs font-medium text-slate-500">
                日付 / 日期
              </span>
              <Input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </label>
            <label>
              <span className="mb-2 block text-xs font-medium text-slate-500">
                従業員 / 员工
              </span>
              <Select
                value={employeeId}
                onChange={(event) => setEmployeeId(event.target.value)}
              >
                <option value="">すべて</option>
                {employeeOptions.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Select>
            </label>
            <label>
              <span className="mb-2 block text-xs font-medium text-slate-500">
                状態 / 状态
              </span>
              <Select
                value={anomaly}
                onChange={(event) => setAnomaly(event.target.value)}
              >
                <option value="">すべて</option>
                <option value="normal">正常</option>
                {anomalyOptions.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </label>
            <div className="flex items-end">
              <Button type="button" className="w-full md:w-auto">
                <Search className="h-4 w-4" aria-hidden="true" />
                表示
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-200/70">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-950">
              勤怠データ / 考勤数据
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {isLoading
                ? "読込中..."
                : `${records.length}件中 ${filteredRecords.length}件表示、異常${anomalyCount}件`}
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleExport}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            異常結果CSV出力
          </Button>
        </div>
        {message ? (
          <div className="border-b border-slate-100 bg-slate-50 px-5 py-2 text-sm text-slate-600">
            {message}
          </div>
        ) : null}
        <div className="p-0">
          <Table>
            <thead>
              <tr>
                <Th>日付</Th>
                <Th>従業員</Th>
                <Th>予定</Th>
                <Th>出勤</Th>
                <Th>退勤</Th>
                <Th>休憩</Th>
                <Th>勤務時間</Th>
                <Th>判定</Th>
                <Th>severity</Th>
                <Th>メモ</Th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.length === 0 ? (
                <tr>
                  <Td colSpan={10} className="py-8 text-center text-slate-500">
                    勤怠データがありません。CSVアップロードから登録してください。 / 暂无勤怠数据，请先上传CSV。
                  </Td>
                </tr>
              ) : (
                filteredRecords.map((record) => (
                  <tr key={record.id}>
                    <Td>{record.date}</Td>
                    <Td>
                      <span className="block font-medium text-slate-900">
                        {record.name}
                      </span>
                      <span className="text-xs text-slate-400">
                        {record.employee_id}
                      </span>
                    </Td>
                    <Td>
                      {record.shift_start}-{record.shift_end}
                    </Td>
                    <Td>{record.clock_in || "-"}</Td>
                    <Td>{record.clock_out || "-"}</Td>
                    <Td>{record.break_minutes}分</Td>
                    <Td>{record.work_hours}h</Td>
                    <Td>
                      <SeverityBadge
                        severity={record.severity}
                        label={record.anomaly_label}
                      />
                    </Td>
                    <Td>{record.severity}</Td>
                    <Td>{record.memo}</Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </div>
      </div>
    </>
  );
}
