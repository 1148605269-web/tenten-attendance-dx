import { parseClockTime } from "@/lib/attendance/time";
import type {
  AttendanceValidationError,
  MonthlyAttendanceDay
} from "@/types/monthly-attendance";

export function validateAttendanceDay(day: MonthlyAttendanceDay) {
  const errors: AttendanceValidationError[] = [];

  if (day.status !== "worked") {
    if (day.payableWorkMinutes < 0) {
      errors.push({ field: "payableWorkMinutes", message: "计薪工时不能为负数 / 給与計算時間は0以上にしてください" });
    }
    return errors;
  }

  if (day.segments.length === 0) {
    errors.push({ field: "segments", message: "请填写至少一个工作时段 / 勤務時間帯を入力してください" });
    return errors;
  }

  const normalized = day.segments.map((segment, index) => {
    const start = parseClockTime(segment.clockIn);
    const end = parseClockTime(segment.clockOut);

    if (start === null || end === null) {
      errors.push({ field: `segments.${index}`, message: "上下班时间格式不正确 / 出退勤時刻の形式が正しくありません" });
      return null;
    }

    if (end <= start) {
      errors.push({ field: `segments.${index}`, message: "下班时间必须晚于上班时间 / 退勤時刻は出勤時刻より後にしてください" });
    }

    return { start, end, index };
  }).filter((segment): segment is { start: number; end: number; index: number } => segment !== null);

  const sorted = [...normalized].sort((a, b) => a.start - b.start);
  for (let index = 1; index < sorted.length; index += 1) {
    if (sorted[index].start < sorted[index - 1].end) {
      errors.push({ field: `segments.${sorted[index].index}`, message: "工作时段不能重叠 / 勤務時間帯が重複しています" });
    }
  }

  const grossMinutes = normalized.reduce(
    (total, segment) => total + Math.max(segment.end - segment.start, 0),
    0
  );

  if (!Number.isInteger(day.breakMinutes) || day.breakMinutes < 0) {
    errors.push({ field: "breakMinutes", message: "休息时间必须是0以上的整数分钟 / 休憩は0以上の整数分で入力してください" });
  } else if (day.breakMinutes > grossMinutes) {
    errors.push({ field: "breakMinutes", message: "休息时间不能超过工作时段 / 休憩時間が勤務時間を超えています" });
  }

  if (!Number.isInteger(day.payableWorkMinutes) || day.payableWorkMinutes < 0) {
    errors.push({ field: "payableWorkMinutes", message: "计薪工时必须是0以上的整数分钟 / 給与計算時間は0以上の整数分で入力してください" });
  }

  return errors;
}
