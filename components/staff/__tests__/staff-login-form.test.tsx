import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StaffLoginForm } from "@/components/staff/staff-login-form";

describe("StaffLoginForm", () => {
  afterEach(() => vi.restoreAllMocks());

  it("submits the store code, employee ID and six digit PIN", async () => {
    const onSuccess = vi.fn();
    const request = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          employeeId: "E001",
          employeeName: "小薇",
          storeCode: "tt-fruit01"
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );

    render(<StaffLoginForm storeCode="tt-fruit01" onSuccess={onSuccess} />);
    fireEvent.change(screen.getByLabelText("员工编号 / 従業員番号"), {
      target: { value: "e001" }
    });
    fireEvent.change(screen.getByLabelText("6位 PIN / 6桁PIN"), {
      target: { value: "123456" }
    });
    fireEvent.click(screen.getByRole("button", { name: "登录 / ログイン" }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("tt-fruit01"));
    expect(request).toHaveBeenCalledWith(
      "/api/staff/login",
      expect.objectContaining({
        body: JSON.stringify({
          storeCode: "tt-fruit01",
          employeeId: "e001",
          pin: "123456"
        }),
        method: "POST"
      })
    );
  });

  it("rejects a PIN that is not exactly six digits before calling the API", () => {
    const request = vi.spyOn(globalThis, "fetch");
    render(<StaffLoginForm storeCode="tt-fruit01" onSuccess={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("员工编号 / 従業員番号"), {
      target: { value: "E001" }
    });
    fireEvent.change(screen.getByLabelText("6位 PIN / 6桁PIN"), {
      target: { value: "123" }
    });
    fireEvent.click(screen.getByRole("button", { name: "登录 / ログイン" }));

    expect(screen.getByRole("alert").textContent).toContain("6 位数字 PIN");
    expect(request).not.toHaveBeenCalled();
  });
});
