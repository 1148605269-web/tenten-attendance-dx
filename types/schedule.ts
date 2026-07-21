export type ScheduleWeekStatus = "draft" | "published" | "superseded";

export type ScheduleWeekVersion = {
  id: string;
  weekStart: string;
  revision: number;
  status: ScheduleWeekStatus;
  publishedAt: string | null;
};

export type ScheduleShiftDraft = {
  id?: string;
  employeeId: string;
  workDate: string;
  startMinutes: number | null;
  endMinutes: number | null;
  plannedBreakMinutes: number;
  isDayOff: boolean;
};

export type WeeklyScheduleData = {
  week: ScheduleWeekVersion | null;
  shifts: ScheduleShiftDraft[];
};
