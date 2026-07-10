import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { AttendanceCheckResult } from "@/types/attendance";
import type { Database } from "@/types/database";

type AttendanceRow =
  Database["public"]["Tables"]["attendance_records"]["Row"];
type AttendanceInsert =
  Database["public"]["Tables"]["attendance_records"]["Insert"];

function toTimeOrNull(value: string) {
  return value.trim() ? value.trim() : null;
}

function normalizeTime(value: string | null) {
  if (!value) {
    return "";
  }

  return value.slice(0, 5);
}

function normalizeStatus(value: string) {
  return value === "absent" ? "absent" : "present";
}

function normalizeSeverity(value: string | null) {
  if (
    value === "normal" ||
    value === "low" ||
    value === "medium" ||
    value === "high"
  ) {
    return value;
  }

  return "normal";
}

function normalizeAnomalyTypes(value: string[]) {
  return value.filter((item): item is AttendanceCheckResult["anomaly_types"][number] =>
    [
      "late",
      "early_leave",
      "absent",
      "long_work",
      "short_break",
      "missing_clock"
    ].includes(item)
  );
}

export function mapDbRowToAttendanceResult(
  row: AttendanceRow,
  index = 0
): AttendanceCheckResult {
  return {
    id: row.id,
    rowNumber: index + 1,
    employee_id: row.employee_id,
    name: row.name,
    date: row.date,
    shift_start: normalizeTime(row.shift_start),
    shift_end: normalizeTime(row.shift_end),
    clock_in: normalizeTime(row.clock_in),
    clock_out: normalizeTime(row.clock_out),
    break_minutes: row.break_minutes ?? 0,
    status: normalizeStatus(row.status),
    work_minutes: row.work_minutes ?? 0,
    work_hours: Number(row.work_hours ?? 0),
    anomaly_types: normalizeAnomalyTypes(row.anomaly_types ?? []),
    anomaly_label: row.anomaly_label ?? "正常",
    severity: normalizeSeverity(row.severity),
    memo: row.memo ?? ""
  };
}

function mapAttendanceResultToInsert(
  record: AttendanceCheckResult,
  userId: string
): AttendanceInsert {
  return {
    user_id: userId,
    employee_id: record.employee_id,
    name: record.name,
    date: record.date,
    shift_start: toTimeOrNull(record.shift_start),
    shift_end: toTimeOrNull(record.shift_end),
    clock_in: toTimeOrNull(record.clock_in),
    clock_out: toTimeOrNull(record.clock_out),
    break_minutes: record.break_minutes,
    status: record.status,
    work_minutes: record.work_minutes,
    work_hours: record.work_hours,
    anomaly_types: record.anomaly_types,
    anomaly_label: record.anomaly_label,
    severity: record.severity,
    memo: record.memo
  };
}

export async function fetchAttendanceRecordsFromDb() {
  if (!isSupabaseConfigured) {
    return {
      records: [] as AttendanceCheckResult[],
      error: "Supabase環境変数が未設定です / Supabase环境变量未设置",
      isConfigured: false,
      isAuthenticated: false
    };
  }

  const supabase = createClient();
  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      records: [] as AttendanceCheckResult[],
      error: userError?.message ?? "",
      isConfigured: true,
      isAuthenticated: false
    };
  }

  const { data, error } = await supabase
    .from("attendance_records")
    .select("*")
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    return {
      records: [] as AttendanceCheckResult[],
      error: error.message,
      isConfigured: true,
      isAuthenticated: true
    };
  }

  return {
    records: (data ?? []).map(mapDbRowToAttendanceResult),
    error: "",
    isConfigured: true,
    isAuthenticated: true
  };
}

export async function saveAttendanceRecordsToDb(
  records: AttendanceCheckResult[]
) {
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      message: "Supabase環境変数が未設定です / Supabase环境变量未设置"
    };
  }

  if (records.length === 0) {
    return {
      ok: false,
      message: "保存対象データがありません / 没有可保存的数据"
    };
  }

  const supabase = createClient();
  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      ok: false,
      message: "ログインが必要です / 需要先登录"
    };
  }

  const dates = records.map((record) => record.date).sort();
  const fromDate = dates[0];
  const toDate = dates[dates.length - 1];

  const { error: deleteError } = await supabase
    .from("attendance_records")
    .delete()
    .eq("user_id", user.id)
    .gte("date", fromDate)
    .lte("date", toDate);

  if (deleteError) {
    return {
      ok: false,
      message: `旧データ削除に失敗しました / 删除旧数据失败: ${deleteError.message}`
    };
  }

  const inserts = records.map((record) =>
    mapAttendanceResultToInsert(record, user.id)
  );

  const { error: insertError } = await supabase
    .from("attendance_records")
    .insert(inserts);

  if (insertError) {
    return {
      ok: false,
      message: `DB保存に失敗しました / 保存到数据库失败: ${insertError.message}`
    };
  }

  return {
    ok: true,
    message: `${records.length}件をDBに保存しました / 已保存${records.length}条到数据库`
  };
}
