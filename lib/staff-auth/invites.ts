import { createHash, randomBytes } from "node:crypto";

export const STAFF_INVITE_TTL_MS = 4 * 60 * 60 * 1000;

export function createInviteToken() {
  return randomBytes(32).toString("base64url");
}

export function hashInviteToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function createInviteExpiry(now = new Date()) {
  return new Date(now.getTime() + STAFF_INVITE_TTL_MS);
}

export function isInviteUsable(
  invite: { expiresAt: string; usedAt: string | null },
  now = new Date()
) {
  if (invite.usedAt) return false;

  const expiresAt = new Date(invite.expiresAt);
  return Number.isFinite(expiresAt.getTime()) && expiresAt.getTime() > now.getTime();
}
