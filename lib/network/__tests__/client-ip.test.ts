import { describe, expect, it } from "vitest";

import { extractClientIp, normalizeIpAddress } from "@/lib/network/client-ip";

describe("client IP extraction", () => {
  it("uses the Vercel-overwritten forwarded IP header", () => {
    const headers = new Headers({
      "x-forwarded-for": "203.0.113.18",
      "x-real-ip": "198.51.100.9"
    });
    expect(extractClientIp(headers)).toBe("203.0.113.18");
  });

  it("normalizes IPv4 ports, IPv4-mapped IPv6 and bracketed IPv6", () => {
    expect(normalizeIpAddress("203.0.113.18:54321")).toBe("203.0.113.18");
    expect(normalizeIpAddress("::ffff:203.0.113.18")).toBe("203.0.113.18");
    expect(normalizeIpAddress("[2001:db8::8]:443")).toBe("2001:db8::8");
    expect(normalizeIpAddress("2001:db8::8")).toBe("2001:db8::8");
  });

  it("takes only the first forwarded value and rejects invalid input", () => {
    expect(
      extractClientIp(
        new Headers({ "x-forwarded-for": "198.51.100.4, 10.0.0.1" })
      )
    ).toBe("198.51.100.4");
    expect(normalizeIpAddress("not-an-ip")).toBeNull();
    expect(extractClientIp(new Headers())).toBeNull();
  });
});
