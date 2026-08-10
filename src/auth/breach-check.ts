import { createHash } from "node:crypto";

// HaveIBeenPwned's Pwned Passwords, k-anonymity model: only the first 5
// hex chars of the SHA-1 hash ever leave this process, so the real
// password (and its full hash) are never transmitted. Free, no API key
// (ARCHITECTURE.md §1 P11 — zero recurring cost). Fails open: a network
// error means "not flagged", per P8 (external dependencies degrade
// rather than block).
export async function isPasswordBreached(password: string): Promise<boolean> {
  const sha1 = createHash("sha1").update(password).digest("hex").toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);

  try {
    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return false;
    const body = await response.text();
    return body.split("\n").some((line) => line.split(":")[0]?.trim() === suffix);
  } catch {
    return false;
  }
}
