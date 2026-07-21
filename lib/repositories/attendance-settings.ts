export type AttendanceRuleSettings = {
  lateToleranceMinutes: number;
  earlyToleranceMinutes: number;
  updatedAt: string | null;
};

async function jsonResponse<T>(response: Response) {
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error || "考勤规则请求失败");
  return body;
}

export async function fetchAttendanceRuleSettings() {
  return jsonResponse<AttendanceRuleSettings>(
    await fetch("/api/owner/attendance-rules", { cache: "no-store" })
  );
}

export async function saveAttendanceRuleSettings(input: {
  lateToleranceMinutes: number;
  earlyToleranceMinutes: number;
}) {
  return jsonResponse<AttendanceRuleSettings>(
    await fetch("/api/owner/attendance-rules", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input)
    })
  );
}

export async function reconcileAttendanceRange(dateFrom: string, dateTo: string) {
  return jsonResponse<{
    considered: number;
    applied: number;
    skippedLocked: number;
  }>(
    await fetch("/api/owner/reconcile-attendance", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ dateFrom, dateTo })
    })
  );
}
