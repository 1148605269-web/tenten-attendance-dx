import type {
  StaffAttendanceAnomalyCode,
  StaffAttendanceCalculationStatus,
  StaffPunchAction
} from "@/types/staff-attendance";

export type AttendanceReviewStatus = "unreviewed" | "reviewed";

export type AttendanceAnomalyPunch = {
  id: string;
  type: StaffPunchAction;
  occurredAt: string;
};

export type AttendanceAnomalyRow = {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  workDate: string;
  dayStatus: "pending" | "worked" | "rest" | "absent";
  attendanceSource: "manual" | "staff" | "mixed";
  calculationStatus: StaffAttendanceCalculationStatus;
  reviewStatus: AttendanceReviewStatus;
  anomalyCodes: StaffAttendanceAnomalyCode[];
  scheduledStart: string | null;
  scheduledEnd: string | null;
  plannedBreakMinutes: number;
  actualBreakMinutes: number;
  actualWorkMinutes: number;
  payableWorkMinutes: number;
  manualAdjusted: boolean;
  memo: string;
  punches: AttendanceAnomalyPunch[];
};

export type AttendanceAnomalyMonth = {
  month: string;
  locked: boolean;
  rows: AttendanceAnomalyRow[];
  reconciliation: {
    considered: number;
    applied: number;
    skippedLocked: number;
  };
};
