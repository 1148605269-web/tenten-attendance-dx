"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import { Database, Download, FileSpreadsheet, UploadCloud } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SeverityBadge } from "@/components/ui/status-badge";
import { saveAttendanceRecordsToDb } from "@/lib/attendance-db";
import { createAnomalyResultCsv } from "@/lib/csv-parser";
import { parseAttendanceFile } from "@/lib/file-parser";
import { loadAttendanceResults, saveAttendanceResults } from "@/lib/storage";
import type {
  AttendanceCheckResult,
  AttendanceParseError
} from "@/types/attendance";

export function CsvUploadPanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [records, setRecords] = useState<AttendanceCheckResult[]>([]);
  const [errors, setErrors] = useState<AttendanceParseError[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [dbMessage, setDbMessage] = useState("");

  useEffect(() => {
    setRecords(loadAttendanceResults());
  }, []);

  const anomalyCount = records.filter(
    (record) => record.anomaly_types.length > 0
  ).length;
  const highCount = records.filter((record) => record.severity === "high").length;

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setFileName(file?.name ?? "");

    if (!file) {
      return;
    }

    setIsParsing(true);
    setErrors([]);
    setDbMessage("");

    const result = await parseAttendanceFile(file);
    setIsParsing(false);

    if (result.errors.length > 0) {
      setErrors(result.errors);
      setRecords([]);
      return;
    }

    saveAttendanceResults(result.records);
    setRecords(result.records);
  }

  async function saveToDatabase() {
    setDbMessage("");

    if (records.length === 0) {
      setDbMessage("保存対象データがありません / 没有可保存的数据");
      return;
    }

    setIsSaving(true);
    const result = await saveAttendanceRecordsToDb(records);
    setIsSaving(false);
    setDbMessage(result.message);
  }

  function downloadAnomalyCsv() {
    if (anomalyCount === 0) {
      setErrors([
        {
          message:
            "出力できる異常データがありません / 没有可导出的异常数据"
        }
      ]);
      return;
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
  }

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-dashed border-emerald-300 bg-white px-5 py-8 text-center shadow-sm shadow-slate-200/70">
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          className="hidden"
          onChange={handleChange}
        />
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-lg bg-emerald-50 text-brand-leaf ring-1 ring-emerald-100">
          <UploadCloud className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-4 text-lg font-semibold text-slate-950">
          CSV / Excelファイルをアップロード
        </p>
        <p className="mt-1 text-sm text-slate-500">
          上传CSV / Excel文件
        </p>
        <p className="mt-2 text-xs text-slate-500">
          CSV、xlsx、xls形式に対応しています。1行目をヘッダーとして読み込みます。
          <br />
          支持CSV、xlsx、xls格式。第一行作为表头读取。
        </p>
        <div className="mt-5 flex justify-center">
          <Button type="button" onClick={() => inputRef.current?.click()}>
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            {isParsing ? "解析中..." : "ファイル選択"}
          </Button>
        </div>
        {fileName ? (
          <p className="mt-3 text-sm font-medium text-brand-leaf">{fileName}</p>
        ) : null}
      </div>

      {errors.length > 0 ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 shadow-sm shadow-rose-100/60">
          <p className="text-sm font-semibold text-rose-700">
            エラー / 错误
          </p>
          <ul className="mt-2 space-y-1 text-sm text-rose-700">
            {errors.map((error, index) => (
              <li key={`${error.message}-${index}`}>
                {error.row ? `行${error.row}: ` : ""}
                {error.message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {records.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm shadow-slate-200/60">
            <p className="text-xs text-slate-500">読込件数 / 导入条数</p>
            <p className="mt-1 text-2xl font-semibold text-slate-950">
              {records.length}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm shadow-slate-200/60">
            <p className="text-xs text-slate-500">異常件数 / 异常数</p>
            <p className="mt-1 text-2xl font-semibold text-amber-700">
              {anomalyCount}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm shadow-slate-200/60">
            <p className="text-xs text-slate-500">重大 / 高风险</p>
            <p className="mt-1 text-2xl font-semibold text-rose-700">
              {highCount}
            </p>
          </div>
        </div>
      ) : null}

      {dbMessage ? (
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-600 shadow-sm shadow-slate-200/60">
          {dbMessage}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-200/70">
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-950">
              判定結果プレビュー / 判定结果预览
            </p>
            <p className="text-xs text-slate-500">
              localStorageに保存され、他ページにも反映されます。
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={saveToDatabase}
              disabled={records.length === 0 || isSaving}
            >
              <Database className="h-4 w-4" aria-hidden="true" />
              {isSaving ? "保存中..." : "DBに保存 / 保存到数据库"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={downloadAnomalyCsv}
              disabled={records.length === 0}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              異常結果CSV出力
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1120px] text-left">
            <thead>
              <tr className="bg-white text-xs font-semibold text-slate-500">
                <th className="px-4 py-3">employee_id</th>
                <th className="px-4 py-3">name</th>
                <th className="px-4 py-3">date</th>
                <th className="px-4 py-3">shift</th>
                <th className="px-4 py-3">clock_in</th>
                <th className="px-4 py-3">clock_out</th>
                <th className="px-4 py-3">break</th>
                <th className="px-4 py-3">work_hours</th>
                <th className="px-4 py-3">anomaly</th>
                <th className="px-4 py-3">severity</th>
              </tr>
            </thead>
            <tbody>
              {records.length === 0 ? (
                <tr>
                  <td className="px-4 py-8 text-center text-sm text-slate-500" colSpan={10}>
                    CSVを選択すると判定結果を表示します / 选择CSV后显示判定结果
                  </td>
                </tr>
              ) : (
                records.map((record) => (
                  <tr key={record.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 text-sm text-slate-700">
                      {record.employee_id}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-slate-900">
                      {record.name}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700">
                      {record.date}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700">
                      {record.shift_start}-{record.shift_end}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700">
                      {record.clock_in || "-"}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700">
                      {record.clock_out || "-"}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700">
                      {record.break_minutes}分
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700">
                      {record.work_hours}h
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700">
                      <SeverityBadge
                        severity={record.severity}
                        label={record.anomaly_label}
                      />
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700">
                      {record.severity}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
