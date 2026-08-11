"use server";

import { cookies } from "next/headers";
import { signIn } from "./marketplace";
import { signIntendedRole, INTENDED_ROLE_COOKIE, type IntendedRole } from "./role-fork";
import { clientEnv } from "@/env";

const isLocal = clientEnv.NEXT_PUBLIC_APP_ENV === "local";

// V1's "Continue with Google" — sets the same signed role-fork cookie
// FR-AUTH-001 requires (src/auth/role-fork.ts), then hands off to
// Auth.js's own signIn(), which redirects to Google and back through
// /api/auth/callback/google. marketplace.ts's signIn callback reads
// this cookie once the round trip completes; a missing or tampered
// token rejects the sign-in rather than defaulting to a role.
export async function startGoogleSignIn(role: IntendedRole) {
  const cookieStore = await cookies();
  cookieStore.set(INTENDED_ROLE_COOKIE, signIntendedRole(role), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: !isLocal,
    maxAge: 600,
  });

  // Same landing choice the credentials flow's afterSignIn() makes for
  // an existing vendor session; a brand-new vendor lands on
  // /verification too — that page's own empty state already offers
  // "Start onboarding" rather than erroring on "no case yet".
  await signIn("google", { redirectTo: role === "buyer" ? "/discover" : "/verification" });
}
