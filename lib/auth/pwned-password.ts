import { createHash } from "node:crypto";

const PWNED_PASSWORDS_RANGE_URL = "https://api.pwnedpasswords.com/range";

export function createPasswordHashRange(password: string) {
  const hash = createHash("sha1").update(password, "utf8").digest("hex").toUpperCase();
  return {
    prefix: hash.slice(0, 5),
    suffix: hash.slice(5)
  };
}

export function findPwnedPasswordCount(responseBody: string, suffix: string) {
  for (const line of responseBody.split(/\r?\n/)) {
    const [candidate, rawCount] = line.trim().split(":");
    if (candidate?.toUpperCase() !== suffix.toUpperCase()) continue;
    const count = Number.parseInt(rawCount ?? "0", 10);
    return Number.isFinite(count) ? Math.max(0, count) : 0;
  }
  return 0;
}

export async function getPwnedPasswordCount(
  password: string,
  fetcher: typeof fetch = fetch
) {
  const { prefix, suffix } = createPasswordHashRange(password);
  const response = await fetcher(`${PWNED_PASSWORDS_RANGE_URL}/${prefix}`, {
    headers: {
      "Add-Padding": "true",
      "User-Agent": "Tiantian-Fruits-Attendance-DX"
    },
    cache: "no-store",
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) {
    throw new Error(`Pwned Passwords lookup failed with ${response.status}.`);
  }
  return findPwnedPasswordCount(await response.text(), suffix);
}
