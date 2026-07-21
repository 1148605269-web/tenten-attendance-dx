import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ShiftBar } from "@/components/schedule/shift-bar";

describe("ShiftBar", () => {
  it("moves and resizes in 15 minute steps with the keyboard", () => {
    const onChange = vi.fn();
    render(
      <ShiftBar
        employeeName="小薇"
        colorIndex={0}
        range={{ startMinutes: 600, endMinutes: 1080 }}
        breakMinutes={60}
        onChange={onChange}
      />
    );

    fireEvent.keyDown(
      screen.getByRole("slider", { name: /小薇 排班时间/ }),
      { key: "ArrowRight" }
    );
    expect(onChange).toHaveBeenLastCalledWith({
      startMinutes: 615,
      endMinutes: 1095
    });

    fireEvent.keyDown(
      screen.getByRole("button", { name: "小薇 调整上班时间" }),
      { key: "ArrowRight" }
    );
    expect(onChange).toHaveBeenLastCalledWith({
      startMinutes: 615,
      endMinutes: 1080
    });

    fireEvent.keyDown(
      screen.getByRole("button", { name: "小薇 调整下班时间" }),
      { key: "ArrowLeft" }
    );
    expect(onChange).toHaveBeenLastCalledWith({
      startMinutes: 600,
      endMinutes: 1065
    });
  });
});
