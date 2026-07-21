import { createHmac, randomBytes } from "node:crypto";

const STORE_CODE_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

export function normalizeStoreCode(value: string) {
  return value.trim().toLowerCase();
}

export function normalizeEmployeeLoginId(value: string) {
  return value.trim().toUpperCase();
}

export function validateSixDigitPin(value: string) {
  return /^\d{6}$/.test(value);
}

export function isValidStoreCode(value: string) {
  return /^[a-z0-9][a-z0-9-]{3,31}$/.test(normalizeStoreCode(value));
}

export function createStoreLoginCode() {
  const entropy = randomBytes(8);
  let code = "tt-";

  for (const byte of entropy) {
    code += STORE_CODE_ALPHABET[byte % STORE_CODE_ALPHABET.length];
  }

  return code;
}

export function createInternalLoginAlias(input: {
  pepper: string;
  ownerUserId: string;
  staffAccountId: string;
}) {
  if (Buffer.byteLength(input.pepper, "utf8") < 32) {
    throw new Error("STAFF_LOGIN_PEPPER must be at least 32 bytes.");
  }

  const digest = createHmac("sha256", input.pepper)
    .update(`staff-login:v1:${input.ownerUserId}:${input.staffAccountId}`)
    .digest("base64url")
    .slice(0, 32);

  return `staff-${digest}@internal.invalid`;
}
