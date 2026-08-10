import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { cookies, headers } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { writeAudit } from "@/db/audit";
import { users, companies, oauthAccounts } from "@/db/schema";
import { serverEnv, clientEnv } from "@/env";
import { hashPassword, verifyPassword, verifyAgainstDummyHash } from "./password";
import { INTENDED_ROLE_COOKIE, verifyIntendedRole, type IntendedRole } from "./role-fork";

// FR-AUTH-012: "every authentication attempt — success and failure —
// writes an audit entry capturing actor, IP, coarse geolocation, user
// agent, and method." IP and user agent are captured below; coarse
// geolocation (city/country from IP) needs a geo-IP service or
// database this project doesn't have wired yet — ARCHITECTURE.md's
// zero-recurring-cost constraint makes that a real decision, not an
// oversight, so it's flagged here rather than silently included as a
// hardcoded placeholder. Revisit when T-1.1 builds the real sign-in UI.
async function requestMetadata(): Promise<{ ip: string | null; userAgent: string | null }> {
  const h = await headers();
  return {
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: h.get("user-agent"),
  };
}

// __Host- requires Secure + no Domain attribute, which in turn requires
// HTTPS — not available on plain http://localhost. Falls back to an
// unprefixed cookie for local dev only; every deployed environment gets
// the full ERD-AUTH.md FR-AUTH-008 guarantee.
const isLocal = clientEnv.NEXT_PUBLIC_APP_ENV === "local";
const sessionCookieName = isLocal ? "tb.session-token" : "__Host-tb.session-token";

async function findUserByEmail(email: string) {
  const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return row ?? null;
}

async function accountTypeCollision(companyId: string | null, intendedRole: IntendedRole): Promise<boolean> {
  if (!companyId) return false;
  const [company] = await db.select().from(companies).where(eq(companies.id, companyId)).limit(1);
  return company !== undefined && company.accountType !== intendedRole;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  // Without this, Auth.js can't derive a request host during Next.js's
  // build-time route analysis (no real request exists yet) and throws
  // deep in its internals. Safe here: Vercel/Next.js already terminate
  // TLS and set X-Forwarded-Host correctly upstream of the app.
  trustHost: true,
  cookies: {
    sessionToken: {
      name: sessionCookieName,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: !isLocal,
      },
    },
  },
  providers: [
    Credentials({
      credentials: {
        email: {},
        password: {},
        intendedRole: {},
      },
      async authorize(raw) {
        const email = typeof raw?.email === "string" ? raw.email.trim().toLowerCase() : "";
        const password = typeof raw?.password === "string" ? raw.password : "";
        const intendedRole = raw?.intendedRole === "vendor" || raw?.intendedRole === "buyer" ? raw.intendedRole : null;
        if (!email || !password || !intendedRole) return null;

        // FR-AUTH-012 AC-2: a signin_failed entry "contains no password
        // material" — never pass `password` itself into metadata below,
        // only ever the email.
        const failedSignin = async () => {
          const { ip, userAgent } = await requestMetadata();
          await writeAudit({
            actorType: "user",
            actorId: null,
            actorLabel: email,
            eventType: "auth.signin_failed",
            context: { email },
            metadata: { ip, userAgent },
          });
        };

        const user = await findUserByEmail(email);

        // NFR-SEC-006 / FR-AUTH-005 AC-2: existing vs. non-existent
        // email must be indistinguishable in body and timing — always
        // do a verify of comparable cost either way.
        if (!user || !user.passwordHash) {
          await verifyAgainstDummyHash(password);
          await failedSignin();
          return null;
        }

        const valid = await verifyPassword(user.passwordHash, password);
        if (!valid) {
          await failedSignin();
          return null;
        }
        if (user.status === "suspended") {
          await failedSignin();
          return null;
        }
        if (await accountTypeCollision(user.companyId, intendedRole)) {
          await failedSignin();
          return null;
        }

        const { ip, userAgent } = await requestMetadata();
        await writeAudit({
          actorType: "user",
          actorId: user.id,
          actorLabel: user.fullName,
          eventType: "auth.signin",
          context: { actorLabel: user.fullName, method: "credentials" },
          subjectType: "user",
          subjectId: user.id,
          metadata: { ip, userAgent },
        });

        return {
          id: user.id,
          email: user.email,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
    // Only wired once P-4 (a real Google OAuth client) exists — building
    // the provider with undefined credentials would fail at runtime the
    // moment anyone clicked it, so it's simply absent from the list
    // until then rather than present-but-broken.
    ...(serverEnv.GOOGLE_CLIENT_ID && serverEnv.GOOGLE_CLIENT_SECRET
      ? [Google({ clientId: serverEnv.GOOGLE_CLIENT_ID, clientSecret: serverEnv.GOOGLE_CLIENT_SECRET })]
      : []),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider !== "google") return true; // credentials already fully checked in authorize()
      if (!user.email) return false;

      const cookieStore = await cookies();
      const intendedRole = verifyIntendedRole(cookieStore.get(INTENDED_ROLE_COOKIE)?.value);
      // FR-AUTH-001 AC-3/4: missing or tampered role-fork token rejects
      // the sign-in outright — it never defaults to a role.
      if (!intendedRole) return false;

      const email = user.email.trim().toLowerCase();
      const existing = await findUserByEmail(email);

      const { ip, userAgent } = await requestMetadata();

      if (existing) {
        if (await accountTypeCollision(existing.companyId, intendedRole)) {
          // FR-AUTH-005 AC-3: collision audit entry.
          await writeAudit({
            actorType: "user",
            actorId: existing.id,
            actorLabel: email,
            eventType: "auth.account_type_collision",
            context: {
              email,
              attemptedRole: intendedRole,
              existingRole: intendedRole === "vendor" ? "buyer" : "vendor",
            },
            subjectType: "user",
            subjectId: existing.id,
            metadata: { ip, userAgent },
          });
          return false;
        }
        await db
          .insert(oauthAccounts)
          .values({ userId: existing.id, provider: "google", providerAccountId: account.providerAccountId })
          .onConflictDoNothing();
        user.id = existing.id;
        await writeAudit({
          actorType: "user",
          actorId: existing.id,
          actorLabel: existing.fullName,
          eventType: "auth.signin",
          context: { actorLabel: existing.fullName, method: "google" },
          subjectType: "user",
          subjectId: existing.id,
          metadata: { ip, userAgent },
        });
        return true;
      }

      const [created] = await db
        .insert(users)
        .values({
          fullName: user.name ?? email,
          email,
          status: "active",
          emailVerifiedAt: new Date(), // OAuth identity is provider-verified
        })
        .returning();
      if (!created) return false;

      await db.insert(oauthAccounts).values({
        userId: created.id,
        provider: "google",
        providerAccountId: account.providerAccountId,
      });
      user.id = created.id;
      await writeAudit({
        actorType: "user",
        actorId: created.id,
        actorLabel: created.fullName,
        eventType: "auth.signin",
        context: { actorLabel: created.fullName, method: "google (first sign-up)" },
        subjectType: "user",
        subjectId: created.id,
        metadata: { ip, userAgent },
      });
      return true;
    },

    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.sessionVersion = (user as { sessionVersion?: number }).sessionVersion ?? 0;
        return token;
      }

      // Every subsequent request re-checks the DB's current
      // session_version against the one embedded at sign-in — FR-AUTH-008:
      // "incrementing this invalidates all existing sessions at the next
      // request", not eventually, not on next sign-in.
      if (typeof token.userId === "string") {
        const [current] = await db
          .select({ sessionVersion: users.sessionVersion, companyId: users.companyId, role: users.role })
          .from(users)
          .where(eq(users.id, token.userId))
          .limit(1);
        if (!current || current.sessionVersion !== token.sessionVersion) {
          token.invalidated = true;
        } else {
          token.companyId = current.companyId;
          token.role = current.role;
        }
      }
      return token;
    },

    async session({ session, token }) {
      if (token.invalidated || typeof token.userId !== "string") {
        // AC-1: a revoked session is rejected outright, not silently
        // downgraded to "logged out but still shows a page".
        return null as unknown as typeof session;
      }
      session.user.id = token.userId;
      session.user.companyId = (token.companyId as string | null) ?? null;
      session.user.role = (token.role as string | null) ?? null;
      return session;
    },
  },
});

export type { IntendedRole };
export { hashPassword };
