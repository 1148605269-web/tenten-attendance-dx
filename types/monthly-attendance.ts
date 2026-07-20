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
};

export type AttendanceValidationError = {
  field: string;
  message: string;
};
