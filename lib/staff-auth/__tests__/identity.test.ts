import { describe, expect, it } from "vitest";

import {
  createInternalLoginAlias,
  normalizeEmployeeLoginId,
  normalizeStoreCode,
  validateSixDigitPin
} from "@/lib/staff-auth/identity";

describe("staff login identity", () => {
  it("normalizes the store code and employee ID used for login", () => {
    expect(normalizeStoreCode("  Orchard-8  ")).toBe("orchard-8");
    expect(normalizeEmployeeLoginId(" e-001 ")).toBe("E-001");
  });

  it("accepts exactly six numeric PIN digits", () => {
    expect(validateSixDigitPin("042815")).toBe(true);
    expect(validateSixDigitPin("42815")).toBe(false);
    expect(validateSixDigitPin("0428157")).toBe(false);
    expect(validateSixDigitPin("04A815")).toBe(false);
  });

  it("creates a deterministic internal alias that cannot be guessed from employee IDs", () => {
    const input = {
      pepper: "p".repeat(32),
      ownerUserId: "11111111-1111-4111-8111-111111111111",
      staffAccountId: "30000000-0000-4000-8000-000000000001"
    };

    const alias = createInternalLoginAlias(input);

    expect(alias).toBe(createInternalLoginAlias(input));
    expect(alias).toMatch(/^staff-[a-zA-Z0-9_-]{32}@internal\.invalid$/);
    expect(alias).not.toContain(input.ownerUserId);
    expect(alias).not.toContain(input.staffAccountId);
    expect(
      createInternalLoginAlias({
        ...input,
        staffAccountId: "30000000-0000-4000-8000-000000000002"
      })
    ).not.toBe(alias);
  });
});
