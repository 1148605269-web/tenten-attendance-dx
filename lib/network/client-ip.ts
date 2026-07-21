import { isIP } from "node:net";

export function normalizeIpAddress(rawValue: string) {
  let value = rawValue.split(",", 1)[0]?.trim() ?? "";
  if (!value) return null;

  const bracketed = /^\[([^\]]+)](?::\d+)?$/.exec(value);
  if (bracketed) value = bracketed[1];

  const mappedIpv4 = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(value);
  if (mappedIpv4 && isIP(mappedIpv4[1]) === 4) return mappedIpv4[1];

  const ipv4WithPort = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(value);
  if (ipv4WithPort && isIP(ipv4WithPort[1]) === 4) return ipv4WithPort[1];

  return isIP(value) ? value.toLowerCase() : null;
}

export function extractClientIp(headers: Headers) {
  const forwarded =
    headers.get("x-forwarded-for") ??
    headers.get("x-vercel-forwarded-for") ??
    headers.get("x-real-ip");

  return forwarded ? normalizeIpAddress(forwarded) : null;
}
