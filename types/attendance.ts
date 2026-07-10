export const REQUIRED_CSV_FIELDS = [
  "employee_id",
  "name",
  "date",
  "shift_start",
  "shift_end",
  "clock_in",
  "clock_out",
  "break_minutes",
  "status"
] as const;

export type RequiredCsvField = (typeof REQUIRED_CSV_FIELDS)[number];

export type AttendanceCsvRow = Record<RequiredCsvField, string>;

export type AttendanceCsvStatus = "present" | "absent";

export type AttendanceAnomalyType =
  | "late"
  | "early_leave"
  | "absent"
  | "long_work"
  | "short_break"
  | "missing_clock";

export type AttendanceSeverity = "normal" | "low" | "medium" | "high";

export type AttendanceCheckResult = {
  id: string;
  rowNumber: number;
  employee_id: string;
  name: string;
  date: string;
  shift_start: string;
  shift_end: string;
  clock_in: string;
  clock_out: string;
  break_minutes: number;
  status: AttendanceCsvStatus;
  work_minutes: number;
  work_hours: number;
  anomaly_types: AttendanceAnomalyType[];
  anomaly_label: string;
  severity: AttendanceSeverity;
  memo: string;
};

export type AttendanceParseError = {
  row?: number;
  message: string;
};

export type AttendanceParseResult = {
  records: AttendanceCheckResult[];
  errors: AttendanceParseError[];
};
