export type StaffPunchAction =
  | "clock_in"
  | "break_start"
  | "break_end"
  | "clock_out";

export type StaffPunchState =
  | "not_started"
  | "working"
  | "on_break"
  | "finished";

export type StaffAttendanceCalculationStatus =
  | "not_started"
  | "in_progress"
  | "ready"
  | "needs_review";

export type StaffAttendanceAnomalyCode =
  | "late"
  | "early_leave"
  | "unscheduled_work"
  | "insufficient_break"
  | "missing_clock_in"
  | "missing_clock_out"
  | "missing_break_end"
  | "scheduled_no_attendance";

export type StaffPunchEvent = {
  id?: string;
  type: StaffPunchAction;
  occurredAt: string;
  requestId?: string;
};

export type StaffScheduleShift = {
  id?: string;
  workDate: string;
  plannedStart: string | null;
  plannedEnd: string | null;
  plannedBreakMinutes: number;
  isDayOff: boolean;
};

export type StaffTimeSegment = {
  start: string;
  end: string;
  seconds: number;
};

export type StaffPunchValidation = {
  allowed: boolean;
  currentState: StaffPunchState;
  nextState?: StaffPunchState;
  anomaly?: StaffAttendanceAnomalyCode;
};

export type ReconciledStaffAttendanceDay = {
  workDate: string;
  punchState: StaffPunchState;
  calculationStatus: StaffAttendanceCalculationStatus;
  workSegments: StaffTimeSegment[];
  breakSegments: StaffTimeSegment[];
  actualBreakSeconds: number;
  actualWorkSeconds: number | null;
  actualWorkMinutes: number | null;
  anomalies: StaffAttendanceAnomalyCode[];
};
