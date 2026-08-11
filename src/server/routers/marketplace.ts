import { z } from "zod";
import { eq } from "drizzle-orm";
import { router, throwDomainError } from "../trpc";
import { procedure } from "../procedure";
import { db } from "@/db/client";
import { users, companies } from "@/db/schema";
import { writeAudit } from "@/db/audit";
import { hashPassword } from "@/auth/marketplace";
import { serverEnv } from "@/env";

const signupInput = z.object({
  fullName: z.string().min(2).max(200),
  email: z.email(),
  password: z.string().min(8).max(200),
  intendedRole: z.enum(["vendor", "buyer"]),
  // Vendors name their company at onboarding step 1 (T-1.4/T-1.5) — a
  // buyer has no separate onboarding wizard in this MVP session, so B1's
  // "Company name, work email, password" collapses onto this one form.
  companyName: z.string().min(2).max(200).optional(),
});

// Phase 1 T-1.1 (demo-light): a vendor sign-up creates the user row only
// (company comes at onboarding step 1); a buyer sign-up creates the
// user AND its company in the same transaction, since buyer onboarding
// isn't built this session. The client signs in via Auth.js's
// credentials provider immediately after this succeeds, which is what
// actually establishes the session; this procedure never issues one
// itself.
export const authRouter = router({
  // V1's Google button reads this instead of a NEXT_PUBLIC_* env var —
  // one source of truth (serverEnv), no risk of the client-visible flag
  // drifting out of sync with whether the provider is actually in
  // src/auth/marketplace.ts's providers array.
  googleEnabled: procedure.meta({ policy: "public" }).query(() => Boolean(serverEnv.GOOGLE_CLIENT_ID && serverEnv.GOOGLE_CLIENT_SECRET)),

  session: procedure.meta({ policy: "authed" }).query(({ ctx }) => ({
    userId: ctx.userId,
    companyId: ctx.companyId,
    role: ctx.role,
    email: ctx.email,
    accountType: ctx.accountType,
  })),

  signup: procedure
    .meta({ policy: "public" })
    .input(signupInput)
    .mutation(async ({ input }) => {
      const email = input.email.trim().toLowerCase();
      const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existing.length > 0) {
        throwDomainError("CONFLICT", "An account with this email already exists. Sign in instead.");
      }
      if (input.intendedRole === "buyer" && !input.companyName) {
        throwDomainError("VALIDATION_FAILED", "Enter your company name.");
      }

      const passwordHash = await hashPassword(input.password);

      const userId = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(users)
          .values({
            fullName: input.fullName,
            email,
            passwordHash,
            status: "active",
            // v3.0: no email channel to gate on (FR-AUTH-006 AC-D1) — set at
            // sign-up time in the same transaction as account creation.
            emailVerifiedAt: new Date(),
          })
          .returning();
        if (!created) throwDomainError("VALIDATION_FAILED", "Could not create account.");

        if (input.intendedRole === "buyer" && input.companyName) {
          const [company] = await tx.insert(companies).values({ accountType: "buyer", name: input.companyName }).returning();
          if (!company) throwDomainError("VALIDATION_FAILED", "Could not create company.");
          await tx.update(users).set({ companyId: company.id, role: "owner" }).where(eq(users.id, created.id));
        }

        await writeAudit(
          {
            actorType: "user",
            actorId: created.id,
            actorLabel: created.fullName,
            eventType: "auth.signup",
            context: { actorLabel: created.fullName, intendedRole: input.intendedRole },
            subjectType: "user",
            subjectId: created.id,
          },
          tx,
        );

        return created.id;
      });

      return { userId };
    }),
});
