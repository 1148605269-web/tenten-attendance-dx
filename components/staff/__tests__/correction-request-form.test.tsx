import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CorrectionRequestForm } from "@/components/staff/correction-request-form";

describe("CorrectionRequestForm", () => {
  afterEach(cleanup);

  it("submits a missing clock-out request with a reason", async () => {
    const onSubmit = vi.fn(async () => undefined);
    render(
      <CorrectionRequestForm
        today="2026-07-21"
        punches={[]}
        onSubmit={onSubmit}
      />
    );

    await userEvent.selectOptions(screen.getByRole("combobox", { name: /类型/ }), "clock_out");
    const timeInput = screen.getByLabelText(/正确时间/);
    await userEvent.clear(timeInput);
    await userEvent.type(timeInput, "18:15");
    await userEvent.type(screen.getByRole("textbox", { name: /原因/ }), "下班太忙忘记打卡");
    await userEvent.click(screen.getByRole("button", { name: /提交给老板/ }));

    expect(onSubmit).toHaveBeenCalledWith({
      workDate: "2026-07-21",
      eventType: "clock_out",
      requestedTime: "18:15",
      targetPunchEventId: null,
      reason: "下班太忙忘记打卡"
    });
  });
});
