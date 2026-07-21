import { describe, expect, it } from "vitest";

import {
  createInviteExpiry,
  createInviteToken,
  hashInviteToken,
  isInviteUsable
} from "@/lib/staff-auth/invites";

describe("staff invitation tokens", () => {
  it("creates opaque URL-safe tokens and stores only a deterministic hash", () => {
    const first = createInviteToken();
    const second = createInviteToken();

    expect(first).toMatch(/^[a-zA-Z0-9_-]{43}$/);
    expect(second).not.toBe(first);
    expect(hashInviteToken(first)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashInviteToken(first)).toBe(hashInviteToken(first));
    expect(hashInviteToken(first)).not.toContain(first);
  });

  it("expires invitations exactly four hours after creation", () => {
    const now = new Date("2026-07-21T01:00:00.000Z");
    const expiry = createInviteExpiry(now);

    expect(expiry.toISOString()).toBe("2026-07-21T05:00:00.000Z");
    expect(
      isInviteUsable(
        { expiresAt: expiry.toISOString(), usedAt: null },
        new Date("2026-07-21T04:59:59.999Z")
      )
    ).toBe(true);
    expect(
      isInviteUsable(
        { expiresAt: expiry.toISOString(), usedAt: null },
        expiry
      )
    ).toBe(false);
  });

  it("never accepts an invitation that has already been used", () => {
    expect(
      isInviteUsable(
        {
          expiresAt: "2026-07-21T05:00:00.000Z",
          usedAt: "2026-07-21T02:00:00.000Z"
        },
        new Date("2026-07-21T03:00:00.000Z")
      )
    ).toBe(false);
  });
});
