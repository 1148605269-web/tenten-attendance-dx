import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StaffAccessPanel } from "@/components/employees/staff-access-panel";

describe("StaffAccessPanel", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows staff status and renders the generated activation QR image", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") {
        return new Response(
          JSON.stringify({
            employeeName: "小薇",
            storeCode: "tt-fruit88",
            activationUrl:
              "https://example.test/staff/tt-fruit88/activate?token=opaque-token",
            qrDataUrl: "data:image/png;base64,ZmFrZQ==",
            expiresAt: "2026-07-21T08:00:00.000Z"
          }),
          { status: 200 }
        );
      }

      return new Response(
        JSON.stringify({
          storeCode: "tt-fruit88",
          accounts: []
        }),
        { status: 200 }
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <StaffAccessPanel
        employees={[
          { id: "employee-1", employeeId: "E001", name: "小薇", isActive: true }
        ]}
      />
    );

    expect(await screen.findByText("tt-fruit88")).toBeTruthy();
    expect(screen.getByText(/未启用/)).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: /生成二维码/ }));

    const qrImage = await screen.findByRole("img", {
      name: "小薇 的员工端启用二维码"
    });
    expect(qrImage.getAttribute("src")).toBe("data:image/png;base64,ZmFrZQ==");
    expect(screen.getByText(/opaque-token/)).toBeTruthy();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  });
});
