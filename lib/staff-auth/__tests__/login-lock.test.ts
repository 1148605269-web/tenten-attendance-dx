import { describe, expect, it } from "vitest";

import {
  clearLoginFailures,
  isLoginLocked,
  recordLoginFailure
} from "@/lib/staff-auth/login-lock";

describe("staff PIN login lock", () => {
  const now = new Date("2026-07-21T01:00:00.000Z");

  it("locks on the fifth consecutive failure for fifteen minutes", () => {
    let state = { failedLoginAttempts: 0, lockedUntil: null as string | null };

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      state = recordLoginFailure(state, now);
      expect(state.failedLoginAttempts).toBe(attempt);
      expect(state.lockedUntil).toBeNull();
    }

    state = recordLoginFailure(state, now);
    expect(state.failedLoginAttempts).toBe(5);
    expect(state.lockedUntil).toBe("2026-07-21T01:15:00.000Z");
  });

  it("treats the lock boundary as unlocked", () => {
    const state = {
      failedLoginAttempts: 5,
      lockedUntil: "2026-07-21T01:15:00.000Z"
    };

    expect(isLoginLocked(state, new Date("2026-07-21T01:14:59.999Z"))).toBe(true);
    expect(isLoginLocked(state, new Date("2026-07-21T01:15:00.000Z"))).toBe(false);
  });

  it("clears failures after a successful login", () => {
    expect(
      clearLoginFailures({
        failedLoginAttempts: 5,
        lockedUntil: "2026-07-21T01:15:00.000Z"
      })
    ).toEqual({ failedLoginAttempts: 0, lockedUntil: null });
  });
});
