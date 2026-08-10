import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/env";

// ERD-AUTH.md FR-AUTH-001: the vendor/buyer choice is captured before any
// auth provider is invoked and must survive the OAuth round trip,
// tamper-evident. Auth.js v5 manages the real OAuth `state` parameter
// internally for CSRF protection, so this is implemented as its own
// short-lived signed cookie instead of hijacking that param directly —
// same guarantee (role survives the round trip; tampering restarts at
// role selection), a mechanism Auth.js actually supports extending.
export const INTENDED_ROLE_COOKIE = "tb.intended-role";
const TTL_MS = 10 * 60 * 1000; // long enough for a provider redirect, no longer

export type IntendedRole = "vendor" | "buyer";

function sign(payload: string): string {
  return createHmac("sha256", serverEnv.AUTH_SECRET).update(payload).digest("base64url");
}

export function signIntendedRole(role: IntendedRole): string {
  const payload = `${role}.${Date.now() + TTL_MS}`;
  return `${payload}.${sign(payload)}`;
}

export function verifyIntendedRole(token: string | undefined): IntendedRole | null {
  if (!token) return null;
  const [role, expiryRaw, signature] = token.split(".");
  if (!role || !expiryRaw || !signature) return null;
  if (role !== "vendor" && role !== "buyer") return null;

  const expected = sign(`${role}.${expiryRaw}`);
  const expectedBuf = Buffer.from(expected);
  const actualBuf = Buffer.from(signature);
  if (expectedBuf.length !== actualBuf.length || !timingSafeEqual(expectedBuf, actualBuf)) {
    return null;
  }

  const expiry = Number(expiryRaw);
  if (!Number.isFinite(expiry) || Date.now() > expiry) return null;

  return role;
}
