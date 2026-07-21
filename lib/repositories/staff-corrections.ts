import type { StaffCorrectionsData, StaffCorrectionRequest } from "@/types/correction";
import type { StaffPunchAction } from "@/types/staff-attendance";

async function responseBody<T>(response: Response) {
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error || "补卡请求失败，请稍后重试。");
  return body;
}

export async function fetchStaffCorrections() {
  return responseBody<StaffCorrectionsData>(
    await fetch("/api/staff/corrections", {
      cache: "no-store",
      credentials: "same-origin"
    })
  );
}

export async function submitStaffCorrection(input: {
  workDate: string;
  eventType: StaffPunchAction;
  requestedTime: string;
  targetPunchEventId: string | null;
  reason: string;
}) {
  return responseBody<{ request: StaffCorrectionRequest }>(
    await fetch("/api/staff/corrections", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input)
    })
  );
}
