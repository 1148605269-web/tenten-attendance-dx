import type { OwnerCorrectionsData, StaffCorrectionRequest } from "@/types/correction";

async function responseBody<T>(response: Response) {
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error || "补卡审核请求失败");
  return body;
}

export async function fetchOwnerCorrections(month: string) {
  return responseBody<OwnerCorrectionsData>(
    await fetch(`/api/owner/corrections?month=${encodeURIComponent(month)}`, {
      cache: "no-store"
    })
  );
}

export async function reviewCorrectionRequest(input: {
  requestId: string;
  decision: "approved" | "rejected";
  effectiveTime: string | null;
  reviewNote: string;
}) {
  return responseBody<{ request: StaffCorrectionRequest }>(
    await fetch(`/api/owner/corrections/${encodeURIComponent(input.requestId)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        decision: input.decision,
        effectiveTime: input.effectiveTime,
        reviewNote: input.reviewNote
      })
    })
  );
}
