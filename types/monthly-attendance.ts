export type AttendanceDayStatus = "pending" | "worked" | "rest" | "absent";

export type AttendanceSegment = {
  id?: string;
  position: number;
  clockIn: string;
  clockOut: string;
};

export type MonthlyAttendanceDay = {
  id?: string;
  date: string;
  status: AttendanceDayStatus;
  breakMinutes: number;
  actualWorkMinutes: number;
  payableWorkMinutes: number;
  manualAdjusted: boolean;
  handwrittenCorrection: boolean;
  memo: string;
  segments: AttendanceSegment[];
  attendanceSource?: "manual" | "staff" | "mixed";
  calculationStatus?: "not_started" | "in_progress" | "ready" | "needs_review";
  reviewStatus?: "unreviewed" | "reviewed";
  anomalyCodes?: string[];
  scheduleShiftId?: string | null;
  actualBreakMinutes?: number;
  payableReviewStatus?: "unreviewed" | "reviewed";
  payableReviewedAt?: string | null;
  scheduledStart?: string | null;
  scheduledEnd?: string | null;
  plannedBreakMinutes?: number;
};

export type AttendanceValidationError = {
  field: string;
  message: string;
};
