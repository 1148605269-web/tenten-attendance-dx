import { getAuthenticatedContext } from "@/lib/repositories/auth";
import { addDays, minutesToTime, timeToMinutes } from "@/lib/scheduling/time-axis";
import type { Database, Json } from "@/types/database";
import type {
  ScheduleShiftDraft,
  ScheduleWeekVersion,
  WeeklyScheduleData
} from "@/types/schedule";

type ScheduleWeekRow =
  Database["public"]["Tables"]["schedule_weeks"]["Row"];
type ScheduleShiftRow =
  Database["public"]["Tables"]["schedule_shifts"]["Row"];

function mapWeek(row: ScheduleWeekRow): ScheduleWeekVersion {
  return {
    id: row.id,
    weekStart: row.week_start,
    revision: row.revision,
    status: row.status,
    publishedAt: row.published_at
  };
}

function mapShift(row: ScheduleShiftRow): ScheduleShiftDraft {
  return {
    id: row.id,
    employeeId: row.employee_id,
    workDate: row.work_date,
    startMinutes: timeToMinutes(row.planned_start),
    endMinutes: timeToMinutes(row.planned_end),
    plannedBreakMinutes: row.planned_break_minutes,
    isDayOff: row.is_day_off
  };
}

async function fetchWeekRows(weekStart: string) {
  const { supabase } = await getAuthenticatedContext();
  const { data, error } = await supabase
    .from("schedule_weeks")
    .select("*")
    .eq("week_start", weekStart)
    .order("revision", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as ScheduleWeekRow[];
}

export async function fetchWeeklySchedule(
  weekStart: string
): Promise<WeeklyScheduleData> {
  const { supabase } = await getAuthenticatedContext();
  const weeks = await fetchWeekRows(weekStart);
  const selected =
    weeks.find((week) => week.status === "draft") ??
    weeks.find((week) => week.status === "published") ??
    null;

  if (!selected) return { week: null, shifts: [] };

  const { data, error } = await supabase
    .from("schedule_shifts")
    .select("*")
    .eq("schedule_week_id", selected.id)
    .order("work_date")
    .order("employee_id");

  if (error) throw new Error(error.message);

  return {
    week: mapWeek(selected),
    shifts: ((data ?? []) as ScheduleShiftRow[]).map(mapShift)
  };
}

async function ensureDraft(weekStart: string): Promise<ScheduleWeekVersion> {
  const { supabase, user } = await getAuthenticatedContext();
  const weeks = await fetchWeekRows(weekStart);
  const existingDraft = weeks.find((week) => week.status === "draft");
  if (existingDraft) return mapWeek(existingDraft);

  const revision = Math.max(0, ...weeks.map((week) => week.revision)) + 1;
  const { data, error } = await supabase
    .from("schedule_weeks")
    .insert({
      user_id: user.id,
      week_start: weekStart,
      revision,
      status: "draft"
    })
    .select("*")
    .single();

  if (!error && data) return mapWeek(data as ScheduleWeekRow);

  // A duplicate means another browser tab created the same draft first.
  if (error?.code === "23505") {
    const retryRows = await fetchWeekRows(weekStart);
    const retryDraft = retryRows.find((week) => week.status === "draft");
    if (retryDraft) return mapWeek(retryDraft);
  }

  throw new Error(error?.message || "排班草稿创建失败 / シフト下書きを作成できませんでした");
}

function shiftPayload(shifts: ScheduleShiftDraft[]): Json {
  return shifts.map((shift) => ({
    employee_id: shift.employeeId,
    work_date: shift.workDate,
    planned_start:
      shift.isDayOff || shift.startMinutes === null
        ? null
        : minutesToTime(shift.startMinutes),
    planned_end:
      shift.isDayOff || shift.endMinutes === null
        ? null
        : minutesToTime(shift.endMinutes),
    planned_break_minutes: shift.isDayOff ? 0 : shift.plannedBreakMinutes,
    is_day_off: shift.isDayOff
  }));
}

export async function saveWeeklySchedule(
  weekStart: string,
  shifts: ScheduleShiftDraft[]
) {
  const { supabase } = await getAuthenticatedContext();
  const draft = await ensureDraft(weekStart);
  const { data, error } = await supabase.rpc("replace_schedule_draft", {
    p_schedule_week_id: draft.id,
    p_expected_revision: draft.revision,
    p_shifts: shiftPayload(shifts)
  });

  if (error || !data) {
    throw new Error(error?.message || "排班保存失败 / シフトを保存できませんでした");
  }

  return mapWeek(data as ScheduleWeekRow);
}

export async function publishWeeklySchedule(
  weekStart: string,
  shifts: ScheduleShiftDraft[]
) {
  const draft = await saveWeeklySchedule(weekStart, shifts);
  const { supabase } = await getAuthenticatedContext();
  const { data, error } = await supabase.rpc("publish_schedule_week", {
    p_schedule_week_id: draft.id,
    p_expected_revision: draft.revision
  });

  if (error || !data) {
    throw new Error(error?.message || "排班发布失败 / シフトを公開できませんでした");
  }

  return mapWeek(data as ScheduleWeekRow);
}

export async function fetchPreviousWeekAsDraft(weekStart: string) {
  const previousStart = addDays(weekStart, -7);
  const previous = await fetchWeeklySchedule(previousStart);
  return previous.shifts.map((shift) => ({
    ...shift,
    id: undefined,
    workDate: addDays(shift.workDate, 7)
  }));
}
