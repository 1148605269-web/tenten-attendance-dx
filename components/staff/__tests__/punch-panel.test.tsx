import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PunchPanel } from "@/components/staff/punch-panel";

const initialStatus = {
  serverNow: "2026-07-21T01:00:00.000Z",
  workDate: "2026-07-21",
  state: "not_started",
  allowedActions: ["clock_in"],
  network: { configured: true, matches: true },
  events: []
};

describe("PunchPanel", () => {
  afterEach(() => vi.restoreAllMocks());

  it("emphasizes only allowed actions and refreshes after server success", async () => {
    vi.spyOn(globalThis.crypto, "randomUUID").mockReturnValue(
      "12345678-1234-4234-9234-123456789abc"
    );
    const request = vi.spyOn(globalThis, "fetch").mockImplementation(
      async (_input, init) => {
        if (init?.method === "POST") {
          return new Response(
            JSON.stringify({
              event: {
                id: "p1",
                type: "clock_in",
                occurredAt: "2026-07-21T01:00:05.000Z"
              },
              status: {
                ...initialStatus,
                state: "working",
                allowedActions: ["break_start", "clock_out"],
                events: [
                  {
                    id: "p1",
                    type: "clock_in",
                    occurredAt: "2026-07-21T01:00:05.000Z"
                  }
                ]
              }
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          );
        }
        return new Response(JSON.stringify(initialStatus), {
          status: 200,
          headers: { "content-type": "application/json" }
        });
      }
    );

    render(<PunchPanel />);
    const clockIn = await screen.findByRole("button", { name: "上班打卡 / 出勤" });
    expect(clockIn.hasAttribute("disabled")).toBe(false);
    expect(
      screen.getByRole("button", { name: "开始休息 / 休憩開始" }).hasAttribute("disabled")
    ).toBe(true);

    fireEvent.click(clockIn);
    await screen.findByText("服务器已记录 10:00:05");
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "开始休息 / 休憩開始" }).hasAttribute("disabled")
      ).toBe(false)
    );
    expect(request).toHaveBeenCalledWith(
      "/api/staff/punch",
      expect.objectContaining({ method: "POST" })
    );
  });
});
