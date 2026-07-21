import { getAuthenticatedContext } from "@/lib/repositories/auth";

export type PayableAdjustmentHistoryItem = {
  id: string;
  previousMinutes: number;
  newMinutes: number;
  reason: string;
  createdAt: string;
};

export async function fetchPayableAdjustmentHistory(attendanceDayId: string) {
  const { supabase } = await getAuthenticatedContext();
  const { data, error } = await supabase
    .from("payable_work_adjustments")
    .select("id, previous_minutes, new_minutes, reason, created_at")
    .eq("attendance_day_id", attendanceDayId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    previousMinutes: row.previous_minutes,
    newMinutes: row.new_minutes,
    reason: row.reason,
    createdAt: row.created_at
  })) satisfies PayableAdjustmentHistoryItem[];
}

export async function reviewPayableWorkDay(input: {
  attendanceDayId: string;
  newMinutes: number;
  reason: string;
}) {
  const { supabase } = await getAuthenticatedContext();
  const { data, error } = await supabase.rpc("review_payable_work_day", {
    p_attendance_day_id: input.attendanceDayId,
    p_new_minutes: input.newMinutes,
    p_reason: input.reason || null
  });
  if (error || !data) throw new Error(error?.message || "计薪工时确认失败");
  return {
    payableWorkMinutes: data.payable_work_minutes,
    manualAdjusted: data.manual_adjusted,
    payableReviewStatus: data.payable_review_status,
    payableReviewedAt: data.payable_reviewed_at
  };
}

export async function confirmNormalPayableWork(attendanceDayIds: string[]) {
  if (attendanceDayIds.length === 0) return 0;
  const { supabase } = await getAuthenticatedContext();
  const { data, error } = await supabase.rpc("confirm_normal_payable_work", {
    p_attendance_day_ids: attendanceDayIds
  });
  if (error) throw new Error(error.message);
  return data ?? 0;
}
