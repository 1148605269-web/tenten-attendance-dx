import type { AttendanceRecord, ChartPoint, Employee, Kpi } from "@/types";
import { evaluateAttendanceRow } from "@/lib/attendance-rules";
import type {
  AttendanceCheckResult,
  AttendanceCsvRow
} from "@/types/attendance";

export const employees: Employee[] = [
  {
    id: "emp-001",
    nameJa: "王 美玲",
    nameZh: "王美玲",
    role: "店舗マネージャー",
    store: "天天鮮果 本店",
    email: "meiling@example.com",
    joinedAt: "2024-04-01",
    status: "active"
  },
  {
    id: "emp-002",
    nameJa: "佐藤 健",
    nameZh: "佐藤健",
    role: "ジュース担当",
    store: "天天鮮果 本店",
    email: "sato@example.com",
    joinedAt: "2024-06-12",
    status: "active"
  },
  {
    id: "emp-003",
    nameJa: "李 佳怡",
    nameZh: "李佳怡",
    role: "レジ・販売",
    store: "天天鮮果 駅前店",
    email: "li@example.com",
    joinedAt: "2025-01-20",
    status: "active"
  },
  {
    id: "emp-004",
    nameJa: "田中 彩",
    nameZh: "田中彩",
    role: "仕込み補助",
    store: "天天鮮果 駅前店",
    email: "tanaka@example.com",
    joinedAt: "2025-03-05",
    status: "inactive"
  }
];

export const attendanceRecords: AttendanceRecord[] = [
  {
    id: "att-001",
    date: "2026-07-01",
    employeeName: "王 美玲",
    employeeNameZh: "王美玲",
    status: "normal",
    clockIn: "09:00",
    clockOut: "18:00",
    breakMinutes: 60,
    workHours: 8,
    note: "通常勤務"
  },
  {
    id: "att-002",
    date: "2026-07-01",
    employeeName: "佐藤 健",
    employeeNameZh: "佐藤健",
    status: "late",
    clockIn: "09:12",
    clockOut: "18:15",
    breakMinutes: 60,
    workHours: 8.05,
    note: "12分遅刻"
  },
  {
    id: "att-003",
    date: "2026-07-02",
    employeeName: "李 佳怡",
    employeeNameZh: "李佳怡",
    status: "short_break",
    clockIn: "10:00",
    clockOut: "18:30",
    breakMinutes: 30,
    workHours: 8,
    note: "休憩30分"
  },
  {
    id: "att-004",
    date: "2026-07-03",
    employeeName: "佐藤 健",
    employeeNameZh: "佐藤健",
    status: "long_work",
    clockIn: "08:30",
    clockOut: "20:05",
    breakMinutes: 75,
    workHours: 10.33,
    note: "繁忙日の延長勤務"
  },
  {
    id: "att-005",
    date: "2026-07-04",
    employeeName: "田中 彩",
    employeeNameZh: "田中彩",
    status: "missing_clock",
    clockIn: "-",
    clockOut: "17:55",
    breakMinutes: 60,
    workHours: 0,
    note: "出勤打刻漏れ"
  },
  {
    id: "att-006",
    date: "2026-07-05",
    employeeName: "李 佳怡",
    employeeNameZh: "李佳怡",
    status: "absent",
    clockIn: "-",
    clockOut: "-",
    breakMinutes: 0,
    workHours: 0,
    note: "連絡あり"
  }
];

export const kpis: Kpi[] = [
  {
    labelJa: "総従業員数",
    labelZh: "员工总数",
    value: "24",
    trend: "前月比 +2",
    tone: "green"
  },
  {
    labelJa: "今月の異常件数",
    labelZh: "本月异常数",
    value: "18",
    trend: "要確認 6件",
    tone: "amber"
  },
  {
    labelJa: "欠勤数",
    labelZh: "缺勤数",
    value: "3",
    trend: "前週比 -1",
    tone: "rose"
  },
  {
    labelJa: "残業時間",
    labelZh: "加班时间",
    value: "42.5h",
    trend: "今月累計",
    tone: "blue"
  }
];

export const monthlyAnomalies: ChartPoint[] = [
  {
    month: "2月",
    late: 8,
    earlyLeave: 1,
    absent: 2,
    longWork: 5,
    shortBreak: 3,
    missingClock: 1
  },
  {
    month: "3月",
    late: 6,
    earlyLeave: 2,
    absent: 1,
    longWork: 7,
    shortBreak: 2,
    missingClock: 2
  },
  {
    month: "4月",
    late: 11,
    earlyLeave: 3,
    absent: 4,
    longWork: 6,
    shortBreak: 5,
    missingClock: 1
  },
  {
    month: "5月",
    late: 7,
    earlyLeave: 2,
    absent: 3,
    longWork: 9,
    shortBreak: 4,
    missingClock: 2
  },
  {
    month: "6月",
    late: 9,
    earlyLeave: 1,
    absent: 2,
    longWork: 8,
    shortBreak: 3,
    missingClock: 1
  },
  {
    month: "7月",
    late: 5,
    earlyLeave: 1,
    absent: 1,
    longWork: 4,
    shortBreak: 2,
    missingClock: 1
  }
];

export const csvFields = [
  { field: "employee_id", labelJa: "従業員ID", labelZh: "员工ID" },
  { field: "name", labelJa: "従業員名", labelZh: "员工姓名" },
  { field: "date", labelJa: "勤務日", labelZh: "出勤日期" },
  { field: "shift_start", labelJa: "予定開始", labelZh: "排班开始" },
  { field: "shift_end", labelJa: "予定終了", labelZh: "排班结束" },
  { field: "clock_in", labelJa: "出勤時刻", labelZh: "上班打卡" },
  { field: "clock_out", labelJa: "退勤時刻", labelZh: "下班打卡" },
  { field: "break_minutes", labelJa: "休憩分数", labelZh: "休息分钟" },
  { field: "status", labelJa: "出勤状態", labelZh: "出勤状态" }
];

export const sampleCsvText = `employee_id,name,date,shift_start,shift_end,clock_in,clock_out,break_minutes,status
E001,王 美玲,2026-07-01,09:00,18:00,09:00,18:00,60,present
E002,佐藤 健,2026-07-01,09:00,18:00,09:12,18:15,60,present
E003,李 佳怡,2026-07-02,10:00,19:00,10:00,18:30,30,present
E004,田中 彩,2026-07-04,09:00,18:00,,17:55,60,present
E005,李 佳怡,2026-07-05,09:00,18:00,,,0,absent`;

export const sampleCsvRows: AttendanceCsvRow[] = [
  {
    employee_id: "E001",
    name: "王 美玲",
    date: "2026-07-01",
    shift_start: "09:00",
    shift_end: "18:00",
    clock_in: "09:00",
    clock_out: "18:00",
    break_minutes: "60",
    status: "present"
  },
  {
    employee_id: "E002",
    name: "佐藤 健",
    date: "2026-07-01",
    shift_start: "09:00",
    shift_end: "18:00",
    clock_in: "09:12",
    clock_out: "18:15",
    break_minutes: "60",
    status: "present"
  },
  {
    employee_id: "E003",
    name: "李 佳怡",
    date: "2026-07-02",
    shift_start: "10:00",
    shift_end: "19:00",
    clock_in: "10:00",
    clock_out: "18:30",
    break_minutes: "30",
    status: "present"
  },
  {
    employee_id: "E004",
    name: "田中 彩",
    date: "2026-07-04",
    shift_start: "09:00",
    shift_end: "18:00",
    clock_in: "",
    clock_out: "17:55",
    break_minutes: "60",
    status: "present"
  },
  {
    employee_id: "E005",
    name: "李 佳怡",
    date: "2026-07-05",
    shift_start: "09:00",
    shift_end: "18:00",
    clock_in: "",
    clock_out: "",
    break_minutes: "0",
    status: "absent"
  }
];

export const demoAttendanceResults: AttendanceCheckResult[] = sampleCsvRows.flatMap(
  (row, index) => {
    const evaluated = evaluateAttendanceRow(row, index + 2);
    return evaluated.record ? [evaluated.record] : [];
  }
);
