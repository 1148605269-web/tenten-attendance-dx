import { calculateActualWorkMinutes } from "@/lib/attendance/calculate-day";
import { validateAttendanceDay } from "@/lib/attendance/validate-day";
import { getAuthenticatedContext } from "@/lib/repositories/auth";
import type { MonthlyAttendanceDay } from "@/types/monthly-attendance";

type DayRow = {
  id: string;
  work_date: string;
  day_status: MonthlyAttendanceDay["status"];
  break_minutes: number;
  actual_work_minutes: number;
  payable_work_minutes: number;
  manual_adjusted: boolean;
  handwritten_correction: boolean;
  attendance_source: "manual" | "staff" | "mixed";
  calculation_status: "not_started" | "in_progress" | "ready" | "needs_review";
  review_status: "unreviewed" | "reviewed";
  schedule_shift_id: string | null;
  anomaly_codes: string[];
  actual_break_minutes: number;
  payable_review_status: "unreviewed" | "reviewed";
  payable_reviewed_at: string | null;
  memo: string | null;
};

type SegmentRow = {
  id: string;
  attendance_day_id: string;
  position: number;
  clock_in: string;
  clock_out: string;
};

type ShiftRow = {
  id: string;
  planned_start: string | null;
  planned_end: string | null;
  planned_break_minutes: number;
};

export function getMonthDates(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return Array.from({ length: days }, (_, index) =>
    `${month}-${String(index + 1).padStart(2, "0")}`
  );
}

export function emptyAttendanceDay(date: string): MonthlyAttendanceDay {
  return {
    date,
    status: "pending",
    breakMinutes: 0,
    actualWorkMinutes: 0,
    payableWorkMinutes: 0,
    manualAdjusted: false,
    handwrittenCorrection: false,
    attendanceSource: "manual",
    calculationStatus: "not_started",
    reviewStatus: "unreviewed",
    anomalyCodes: [],
    scheduleShiftId: null,
    actualBreakMinutes: 0,
    payableReviewStatus: "unreviewed",
    payableReviewedAt: null,
    scheduledStart: null,
    scheduledEnd: null,
    plannedBreakMinutes: 0,
    memo: "",
    segments: [{ position: 0, clockIn: "", clockOut: "" }]
  };
}

export async function fetchAttendanceMonthMeta(employeeIds: string[], month: string) {
  const { supabase } = await getAuthenticatedContext();
  const dates = getMonthDates(month);
  const progress = Object.fromEntries(employeeIds.map((id) => [id, 0]));

  const [daysResult, periodResult] = await Promise.all([
    employeeIds.length > 0
      ? supabase
          .from("attendance_days")
          .select("employee_id, day_status")
          .in("employee_id", employeeIds)
          .gte("work_date", dates[0])
          .lte("work_date", dates.at(-1)!)
          .neq("day_status", "pending")
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("payroll_periods")
      .select("status")
      .eq("payroll_month", `${month}-01`)
      .maybeSingle()
  ]);

  if (daysResult.error) throw new Error(daysResult.error.message);
  if (periodResult.error) throw new Error(periodResult.error.message);
  for (const row of daysResult.data ?? []) {
    progress[row.employee_id] = (progress[row.employee_id] ?? 0) + 1;
  }

  return {
    progress,
    daysInMonth: dates.length,
    locked: periodResult.data?.status === "confirmed"
  };
}

export async function fetchMonthlyAttendance(employeeUuid: string, month: string) {
  const { supabase } = await getAuthenticatedContext();
  const from = `${month}-01`;
  const dates = getMonthDates(month);
  const to = dates.at(-1)!;
  const { data: days, error: daysError } = await supabase
    .from("attendance_days")
    .select("*")
    .eq("employee_id", employeeUuid)
    .gte("work_date", from)
    .lte("work_date", to)
    .order("work_date");

  if (daysError) throw new Error(daysError.message);
  const dayRows = (days ?? []) as DayRow[];
  const dayIds = dayRows.map((day) => day.id);
  let segmentRows: SegmentRow[] = [];
  let shiftRows: ShiftRow[] = [];

  if (dayIds.length > 0) {
    const { data, error } = await supabase
      .from("attendance_segments")
      .select("*")
      .in("attendance_day_id", dayIds)
      .order("position");
    if (error) throw new Error(error.message);
    segmentRows = (data ?? []) as SegmentRow[];
  }
  const shiftIds = dayRows
    .map((day) => day.schedule_shift_id)
    .filter((id): id is string => Boolean(id));
  if (shiftIds.length > 0) {
    const { data, error } = await supabase
      .from("schedule_shifts")
      .select("id, planned_start, planned_end, planned_break_minutes")
      .in("id", shiftIds);
    if (error) throw new Error(error.message);
    shiftRows = (data ?? []) as ShiftRow[];
  }

  const byDate = new Map(dayRows.map((day) => [day.work_date, day]));
  const shiftById = new Map(shiftRows.map((shift) => [shift.id, shift]));
  return dates.map((date) => {
    const row = byDate.get(date);
    if (!row) return emptyAttendanceDay(date);
    const segments = segmentRows
      .filter((segment) => segment.attendance_day_id === row.id)
      .map((segment) => ({
        id: segment.id,
        position: segment.position,
        clockIn: segment.clock_in.slice(0, 5),
        clockOut: segment.clock_out.slice(0, 5)
      }));
    const shift = row.schedule_shift_id ? shiftById.get(row.schedule_shift_id) : null;

    return {
      id: row.id,
      date: row.work_date,
      status: row.day_status,
      breakMinutes: row.break_minutes,
      actualWorkMinutes: row.actual_work_minutes,
      payableWorkMinutes: row.payable_work_minutes,
      manualAdjusted: row.manual_adjusted,
      handwrittenCorrection: row.handwritten_correction,
      attendanceSource: row.attendance_source,
      calculationStatus: row.calculation_status,
      reviewStatus: row.review_status,
      anomalyCodes: row.anomaly_codes,
      scheduleShiftId: row.schedule_shift_id,
      actualBreakMinutes: row.actual_break_minutes,
      payableReviewStatus: row.payable_review_status,
      payableReviewedAt: row.payable_reviewed_at,
      scheduledStart: shift?.planned_start?.slice(0, 5) ?? null,
      scheduledEnd: shift?.planned_end?.slice(0, 5) ?? null,
      plannedBreakMinutes: shift?.planned_break_minutes ?? 0,
      memo: row.memo ?? "",
      segments: segments.length > 0 ? segments : [{ position: 0, clockIn: "", clockOut: "" }]
    } satisfies MonthlyAttendanceDay;
  });
}

export async function saveAttendanceDay(employeeUuid: string, day: MonthlyAttendanceDay) {
  const normalized: MonthlyAttendanceDay = {
    ...day,
    actualWorkMinutes:
      day.status === "worked"
        ? calculateActualWorkMinutes(day.segments, day.breakMinutes)
        : 0,
    payableWorkMinutes: day.status === "worked" ? day.payableWorkMinutes : 0
  };
  const errors = validateAttendanceDay(normalized);
  if (errors.length > 0) throw new Error(errors[0].message);

  const { supabase, user } = await getAuthenticatedContext();
  const attendanceSource: NonNullable<MonthlyAttendanceDay["attendanceSource"]> =
    normalized.attendanceSource === "staff" || normalized.attendanceSource === "mixed"
      ? "mixed"
      : "manual";
  const calculationStatus: NonNullable<MonthlyAttendanceDay["calculationStatus"]> =
    normalized.status === "pending" ? "not_started" : "ready";
  const reviewStatus: NonNullable<MonthlyAttendanceDay["reviewStatus"]> =
    normalized.status === "pending" ? "unreviewed" : "reviewed";
  const payableReviewedAt = normalized.status === "pending"
    ? null
    : new Date().toISOString();
  const payableReviewStatus: NonNullable<MonthlyAttendanceDay["payableReviewStatus"]> =
    normalized.status === "pending" ? "unreviewed" : "reviewed";
  const { data: savedDay, error: dayError } = await supabase
    .from("attendance_days")
    .upsert(
      {
        user_id: user.id,
        employee_id: employeeUuid,
        work_date: normalized.date,
        day_status: normalized.status,
        break_minutes: normalized.status === "worked" ? normalized.breakMinutes : 0,
        actual_work_minutes: normalized.actualWorkMinutes,
        payable_work_minutes: normalized.payableWorkMinutes,
        manual_adjusted: normalized.manualAdjusted,
        handwritten_correction: normalized.handwrittenCorrection,
        attendance_source: attendanceSource,
        calculation_status: calculationStatus,
        review_status: reviewStatus,
        actual_break_minutes:
          normalized.status === "worked" ? normalized.breakMinutes : 0,
        payable_review_status: payableReviewStatus,
        payable_reviewed_at: payableReviewedAt,
        payable_reviewed_by_auth_user_id:
          normalized.status === "pending" ? null : user.id,
        memo: normalized.memo || null
      },
      { onConflict: "user_id,employee_id,work_date" }
    )
    .select("id")
    .single();

  if (dayError || !savedDay) throw new Error(dayError?.message || "考勤保存失败 / 勤怠を保存できませんでした");

  const validSegments = normalized.status === "worked" ? normalized.segments : [];
  if (validSegments.length > 0) {
    const { error } = await supabase.from("attendance_segments").upsert(
      validSegments.map((segment, position) => ({
        user_id: user.id,
        attendance_day_id: savedDay.id,
        position,
        clock_in: segment.clockIn,
        clock_out: segment.clockOut
      })),
      { onConflict: "attendance_day_id,position" }
    );
    if (error) throw new Error(error.message);
  }

  let deleteQuery = supabase
    .from("attendance_segments")
    .delete()
    .eq("attendance_day_id", savedDay.id);
  if (validSegments.length > 0) {
    deleteQuery = deleteQuery.gte("position", validSegments.length);
  }
  const { error: deleteError } = await deleteQuery;
  if (deleteError) throw new Error(deleteError.message);

  return {
    ...normalized,
    id: savedDay.id,
    attendanceSource,
    calculationStatus,
    reviewStatus,
    actualBreakMinutes: normalized.status === "worked" ? normalized.breakMinutes : 0,
    payableReviewStatus,
    payableReviewedAt
  };
}
