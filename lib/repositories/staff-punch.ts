import type { StaffPunchAction, StaffPunchState } from "@/types/staff-attendance";

export type StaffPunchStatusResponse = {
  serverNow: string;
  workDate: string;
  state: StaffPunchState;
  allowedActions: StaffPunchAction[];
  network: {
    configured: boolean;
    matches: boolean;
  };
  events: Array<{
    id: string;
    type: StaffPunchAction;
    occurredAt: string;
  }>;
};

async function responseBody<T>(response: Response) {
  const body = (await response.json()) as T & { error?: string; code?: string };
  if (!response.ok) {
    const error = new Error(body.error || "请求失败，请稍后重试。");
    Object.assign(error, { code: body.code });
    throw error;
  }
  return body;
}

export async function fetchStaffPunchStatus() {
  const response = await fetch("/api/staff/punch", {
    cache: "no-store",
    credentials: "same-origin"
  });
  return responseBody<StaffPunchStatusResponse>(response);
}

export async function submitStaffPunch(
  action: StaffPunchAction,
  requestId: string
) {
  const response = await fetch("/api/staff/punch", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, requestId })
  });
  return responseBody<{
    event: {
      id: string;
      type: StaffPunchAction;
      occurredAt: string;
    };
    status: StaffPunchStatusResponse;
  }>(response);
}
