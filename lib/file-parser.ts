import * as XLSX from "xlsx";

import { parseAttendanceCsv, parseAttendanceRows } from "@/lib/csv-parser";
import {
  REQUIRED_CSV_FIELDS,
  type AttendanceParseResult
} from "@/types/attendance";

type SheetRow = Record<string, unknown>;

const dateFields = new Set(["date"]);
const timeFields = new Set(["shift_start", "shift_end", "clock_in", "clock_out"]);

function getFileExtension(fileName: string) {
  return fileName.split(".").pop()?.toLowerCase() ?? "";
}

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function excelDateNumberToDate(value: number) {
  const parsed = XLSX.SSF.parse_date_code(value);

  if (!parsed) {
    return "";
  }

  return `${parsed.y}-${pad2(parsed.m)}-${pad2(parsed.d)}`;
}

function excelNumberToTime(value: number) {
  const parsed = XLSX.SSF.parse_date_code(value);

  if (!parsed) {
    return "";
  }

  return `${pad2(parsed.H)}:${pad2(parsed.M)}`;
}

function dateObjectToDate(value: Date) {
  if (Number.isNaN(value.getTime())) {
    return "";
  }

  return `${value.getFullYear()}-${pad2(value.getMonth() + 1)}-${pad2(
    value.getDate()
  )}`;
}

function dateObjectToTime(value: Date) {
  if (Number.isNaN(value.getTime())) {
    return "";
  }

  return `${pad2(value.getHours())}:${pad2(value.getMinutes())}`;
}

function normalizeStringTime(value: string) {
  const trimmed = value.trim();
  const match = /^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?$/.exec(trimmed);

  if (!match) {
    return trimmed;
  }

  return `${pad2(Number(match[1]))}:${match[2]}`;
}

function normalizeExcelCell(field: string, value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "number") {
    if (dateFields.has(field)) {
      return excelDateNumberToDate(value);
    }

    if (timeFields.has(field)) {
      return excelNumberToTime(value);
    }

    return String(value);
  }

  if (value instanceof Date) {
    if (dateFields.has(field)) {
      return dateObjectToDate(value);
    }

    if (timeFields.has(field)) {
      return dateObjectToTime(value);
    }

    return value.toISOString();
  }

  const text = String(value).trim();

  if (timeFields.has(field)) {
    return normalizeStringTime(text);
  }

  return text;
}

function normalizeExcelRow(row: SheetRow) {
  return REQUIRED_CSV_FIELDS.reduce((acc, field) => {
    acc[field] = normalizeExcelCell(field, row[field]);
    return acc;
  }, {} as Record<string, unknown>);
}

function validateHeaders(fields: string[]) {
  const normalizedFields = fields.map((field) => field.trim());
  return REQUIRED_CSV_FIELDS.filter((field) => !normalizedFields.includes(field));
}

async function parseAttendanceExcel(file: File): Promise<AttendanceParseResult> {
  if (file.size === 0) {
    return {
      records: [],
      errors: [{ message: "Excelファイルが空です / Excel文件为空" }]
    };
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, {
      type: "array",
      cellDates: true
    });
    const firstSheetName = workbook.SheetNames[0];

    if (!firstSheetName) {
      return {
        records: [],
        errors: [{ message: "Excelにワークシートがありません / Excel没有工作表" }]
      };
    }

    const worksheet = workbook.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      defval: "",
      raw: true,
      blankrows: false
    });

    if (rawRows.length === 0) {
      return {
        records: [],
        errors: [{ message: "Excelデータ行がありません / Excel没有数据行" }]
      };
    }

    const headers = rawRows[0].map((cell) => String(cell).trim());
    const missingFields = validateHeaders(headers);

    if (missingFields.length > 0) {
      return {
        records: [],
        errors: [
          {
            message: `必須フィールド不足 / 缺少必须字段: ${missingFields.join(", ")}`
          }
        ]
      };
    }

    const rows = rawRows.slice(1).map((row) => {
      return headers.reduce((acc, header, index) => {
        if (header) {
          acc[header] = row[index] ?? "";
        }

        return acc;
      }, {} as SheetRow);
    });

    if (rows.length === 0) {
      return {
        records: [],
        errors: [{ message: "Excelデータ行がありません / Excel没有数据行" }]
      };
    }

    return parseAttendanceRows(rows.map(normalizeExcelRow));
  } catch (error) {
    return {
      records: [],
      errors: [
        {
          message: `Excel解析に失敗しました / Excel解析失败: ${
            error instanceof Error ? error.message : "unknown error"
          }`
        }
      ]
    };
  }
}

export function parseAttendanceFile(file: File): Promise<AttendanceParseResult> {
  const extension = getFileExtension(file.name);

  if (extension === "csv") {
    return parseAttendanceCsv(file);
  }

  if (extension === "xlsx" || extension === "xls") {
    return parseAttendanceExcel(file);
  }

  return Promise.resolve({
    records: [],
    errors: [
      {
        message:
          "対応していないファイル形式です / 不支持的文件格式"
      }
    ]
  });
}
