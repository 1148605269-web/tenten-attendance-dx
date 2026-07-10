export type AttendanceStatus =
  | "normal"
  | "late"
  | "early_leave"
  | "absent"
  | "short_break"
  | "long_work"
  | "missing_clock";

export type Employee = {
  id: string;
  nameJa: string;
  nameZh: string;
  role: string;
  store: string;
  email: string;
  joinedAt: string;
  status: "active" | "inactive";
};

export type AttendanceRecord = {
  id: string;
  date: string;
  employeeName: string;
  employeeNameZh: string;
  status: AttendanceStatus;
  clockIn: string;
  clockOut: string;
  breakMinutes: number;
  workHours: number;
  note: string;
};

export type Kpi = {
  labelJa: string;
  labelZh: string;
  value: string;
  trend: string;
  tone: "green" | "amber" | "rose" | "blue";
};

export type ChartPoint = {
  month: string;
  late: number;
  earlyLeave: number;
  absent: number;
  longWork: number;
  shortBreak: number;
  missingClock: number;
};

export type * from "./attendance";
