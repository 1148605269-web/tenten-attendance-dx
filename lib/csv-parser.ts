import Papa from "papaparse";

import { evaluateAttendanceRow } from "@/lib/attendance-rules";
import {
  REQUIRED_CSV_FIELDS,
  type AttendanceCheckResult,
  type AttendanceCsvRow,
  type AttendanceParseResult
} from "@/types/attendance";

function normalizeCell(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeRow(row: Record<string, unknown>): AttendanceCsvRow {
  return REQUIRED_CSV_FIELDS.reduce((acc, field) => {
    acc[field] = normalizeCell(row[field]);
    return acc;
  }, {} as AttendanceCsvRow);
}

export function parseAttendanceRows(
  rows: Array<Record<string, unknown>>,
  rowNumberOffset = 2
): AttendanceParseResult {
  if (rows.length === 0) {
    return {
      records: [],
      errors: [{ message: "データ行がありません / 没有数据行" }]
    };
  }

  const records: AttendanceCheckResult[] = [];
  const errors = rows.flatMap((row, index) => {
    const evaluated = evaluateAttendanceRow(
      normalizeRow(row),
      index + rowNumberOffset
    );

    if (evaluated.record) {
      records.push(evaluated.record);
    }

    return evaluated.errors;
  });

  return { records: errors.length > 0 ? [] : records, errors };
}

export function parseAttendanceCsv(file: File): Promise<AttendanceParseResult> {
  if (file.size === 0) {
    return Promise.resolve({
      records: [],
      errors: [{ message: "CSVファイルが空です / CSV文件为空" }]
    });
  }

  return new Promise((resolve) => {
    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (header) => header.trim(),
      complete: (result) => {
        const parseErrors = result.errors.map((error) => ({
          row: typeof error.row === "number" ? error.row + 2 : undefined,
          message: `CSV解析エラー / CSV解析错误: ${error.message}`
        }));

        if (parseErrors.length > 0) {
          resolve({ records: [], errors: parseErrors });
          return;
        }

        const fields = result.meta.fields ?? [];
        const missingFields = REQUIRED_CSV_FIELDS.filter(
          (field) => !fields.includes(field)
        );

        if (missingFields.length > 0) {
          resolve({
            records: [],
            errors: [
              {
                message: `必須フィールド不足 / 缺少必须字段: ${missingFields.join(", ")}`
              }
            ]
          });
          return;
        }

        resolve(parseAttendanceRows(result.data));
      },
      error: (error) => {
        resolve({
          records: [],
          errors: [
            {
              message: `CSV解析に失敗しました / CSV解析失败: ${error.message}`
            }
          ]
        });
      }
    });
  });
}

export function createAnomalyResultCsv(records: AttendanceCheckResult[]) {
  const anomalyRows = records
    .filter((record) => record.anomaly_types.length > 0)
    .map((record) => ({
      employee_id: record.employee_id,
      name: record.name,
      date: record.date,
      anomaly_label: record.anomaly_label,
      severity: record.severity,
      work_hours: record.work_hours,
      memo: record.memo
    }));

  return Papa.unparse(anomalyRows, {
    columns: [
      "employee_id",
      "name",
      "date",
      "anomaly_label",
      "severity",
      "work_hours",
      "memo"
    ]
  });
}
