import { describe, expect, it, vi } from "vitest";

import {
  createPasswordHashRange,
  findPwnedPasswordCount,
  getPwnedPasswordCount
} from "@/lib/auth/pwned-password";

describe("pwned password protection", () => {
  it("uses only the five-character SHA-1 prefix for the range request", async () => {
    const hash = createPasswordHashRange("password");
    expect(hash.prefix).toBe("5BAA6");
    expect(hash.suffix).toBe("1E4C9B93F3F0682250B6CF8331B7EE68FD8");

    const fetcher = vi.fn().mockResolvedValue(new Response(
      `${hash.suffix}:3303003\r\n${"A".repeat(35)}:0\r\n`,
      { status: 200 }
    ));
    await expect(getPwnedPasswordCount("password", fetcher)).resolves.toBe(3303003);
    expect(fetcher).toHaveBeenCalledWith(
      "https://api.pwnedpasswords.com/range/5BAA6",
      expect.objectContaining({
        headers: expect.objectContaining({ "Add-Padding": "true" }),
        cache: "no-store"
      })
    );
  });

  it("returns zero when the full hash suffix is not present", () => {
    expect(findPwnedPasswordCount(`${"B".repeat(35)}:4`, "A".repeat(35))).toBe(0);
  });

  it("fails closed when the range service is unavailable", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 }));
    await expect(getPwnedPasswordCount("a unique password", fetcher)).rejects.toThrow(
      "lookup failed"
    );
  });
});
