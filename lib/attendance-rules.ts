import type {
  AttendanceAnomalyType,
  AttendanceCheckResult,
  AttendanceCsvRow,
  AttendanceCsvStatus,
  AttendanceParseError,
  AttendanceSeverity
} from "@/types/attendance";

export const anomalyLabels: Record<AttendanceAnomalyType, string> = {
  late: "遅刻 / 迟到",
  early_leave: "早退 / 早退",
  absent: "欠勤 / 缺勤",
  long_work: "長時間勤務 / 长时间劳动",
  short_break: "休憩不足 / 休息不足",
  missing_clock: "打刻漏れ / 打卡缺失"
};

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function parseTimeToMinutes(value: string) {
  const trimmed = value.trim();

  if (!timePattern.test(trimmed)) {
    return null;
  }

  const [hours, minutes] = trimmed.split(":").map(Number);
  return hours * 60 + minutes;
}

function diffMinutes(start: number, end: number) {
  return end >= start ? end - start : end + 24 * 60 - start;
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function requiredValue(row: AttendanceCsvRow, field: keyof AttendanceCsvRow) {
  return row[field].trim();
}

function validateTimeField(
  row: AttendanceCsvRow,
  field: keyof Pick<
    AttendanceCsvRow,
    "shift_start" | "shift_end" | "clock_in" | "clock_out"
  >,
  rowNumber: number,
  errors: AttendanceParseError[],
  required = true
) {
  const value = row[field].trim();

  if (!value && !required) {
    return null;
  }

  if (!value) {
    errors.push({
      row: rowNumber,
      message: `${field} が空です / ${field} 不能为空`
    });
    return null;
  }

  const minutes = parseTimeToMinutes(value);

  if (minutes === null) {
    errors.push({
      row: rowNumber,
      message: `${field} の時刻形式が不正です / ${field} 时间格式错误: ${value}`
    });
  }

  return minutes;
}

export function getAnomalyLabel(types: AttendanceAnomalyType[]) {
  if (types.length === 0) {
    return "正常";
  }

  return types.map((type) => anomalyLabels[type]).join("、");
}

export function getSeverity(types: AttendanceAnomalyType[]): AttendanceSeverity {
  if (types.length === 0) {
    return "normal";
  }

  if (types.some((type) => type === "absent" || type === "missing_clock")) {
    return "high";
  }

  if (types.some((type) => type === "long_work" || type === "short_break")) {
    return "medium";
  }

  return "low";
}

export function buildMemo(types: AttendanceAnomalyType[]) {
  if (types.length === 0) {
    return "異常なし / 无异常";
  }

  return `要確認: ${getAnomalyLabel(types)}`;
}

export function evaluateAttendanceRow(
  row: AttendanceCsvRow,
  rowNumber: number
): { record?: AttendanceCheckResult; errors: AttendanceParseError[] } {
  const errors: AttendanceParseError[] = [];
  const employeeId = requiredValue(row, "employee_id");
  const name = requiredValue(row, "name");
  const date = requiredValue(row, "date");
  const statusValue = requiredValue(row, "status");

  if (!employeeId) {
    errors.push({ row: rowNumber, message: "employee_id が空です / 员工ID不能为空" });
  }

  if (!name) {
    errors.push({ row: rowNumber, message: "name が空です / 姓名不能为空" });
  }

  if (!date || !isValidDate(date)) {
    errors.push({
      row: rowNumber,
      message: `date の形式が不正です / 日期格式错误: ${date || "(empty)"}`
    });
  }

  if (statusValue !== "present" && statusValue !== "absent") {
    errors.push({
      row: rowNumber,
      message: `status は present または absent です / status 只能是 present 或 absent: ${statusValue || "(empty)"}`
    });
  }

  const shiftStart = validateTimeField(row, "shift_start", rowNumber, errors);
  const shiftEnd = validateTimeField(row, "shift_end", rowNumber, errors);
  const clockIn = validateTimeField(row, "clock_in", rowNumber, errors, false);
  const clockOut = validateTimeField(row, "clock_out", rowNumber, errors, false);
  const breakValue = requiredValue(row, "break_minutes");
  const breakMinutes = Number(breakValue);

  if (!Number.isInteger(breakMinutes) || breakMinutes < 0) {
    errors.push({
      row: rowNumber,
      message: `break_minutes は0以上の整数です / 休息分钟必须是0以上整数: ${breakValue || "(empty)"}`
    });
  }

  if (errors.length > 0) {
    return { errors };
  }

  const status = statusValue as AttendanceCsvStatus;
  const anomalyTypes: AttendanceAnomalyType[] = [];
  const isAbsent = status === "absent";
  const missingClock = !row.clock_in.trim() || !row.clock_out.trim();

  if (isAbsent) {
    anomalyTypes.push("absent");
  }

  if (!isAbsent && missingClock) {
    anomalyTypes.push("missing_clock");
  }

  let workMinutes = 0;

  if (!isAbsent && clockIn !== null && clockOut !== null) {
    workMinutes = Math.max(diffMinutes(clockIn, clockOut) - breakMinutes, 0);

    if (shiftStart !== null && clockIn - shiftStart >= 5) {
      anomalyTypes.push("late");
    }

    if (shiftEnd !== null && shiftEnd - clockOut >= 5) {
      anomalyTypes.push("early_leave");
    }

    if (workMinutes >= 10 * 60) {
      anomalyTypes.push("long_work");
    }

    if (workMinutes >= 6 * 60 && breakMinutes < 45) {
      anomalyTypes.push("short_break");
    }
  }

  const severity = getSeverity(anomalyTypes);

  return {
    errors: [],
    record: {
      id: `${employeeId}-${date}-${rowNumber}`,
      rowNumber,
      employee_id: employeeId,
      name,
      date,
      shift_start: row.shift_start.trim(),
      shift_end: row.shift_end.trim(),
      clock_in: row.clock_in.trim(),
      clock_out: row.clock_out.trim(),
      break_minutes: breakMinutes,
      status,
      work_minutes: workMinutes,
      work_hours: Number((workMinutes / 60).toFixed(2)),
      anomaly_types: anomalyTypes,
      anomaly_label: getAnomalyLabel(anomalyTypes),
      severity,
      memo: buildMemo(anomalyTypes)
    }
  };
}

export function calculateOvertimeMinutes(record: AttendanceCheckResult) {
  if (record.status === "absent" || !record.clock_out.trim()) {
    return 0;
  }

  const shiftEnd = parseTimeToMinutes(record.shift_end);
  const clockOut = parseTimeToMinutes(record.clock_out);

  if (shiftEnd === null || clockOut === null) {
    return 0;
  }

  return Math.max(clockOut - shiftEnd, 0);
}
