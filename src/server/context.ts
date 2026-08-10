import { eq } from "drizzle-orm";
import { auth } from "@/auth/marketplace";
import { db } from "@/db/client";
import { companies } from "@/db/schema";
import type { AccountType, CompanyRole } from "@/auth/matrices";

export interface AuthContext {
  userId: string | null;
  companyId: string | null;
  role: CompanyRole | null;
  accountType: AccountType | null;
  email: string | null;
}

// Every marketplace procedure resolves this before its resolver runs
// (ERD-CROSSCUTTING.md §6.2 "Tenancy" convention) — there is no code
// path to a repository query without it. accountType is resolved here
// (not carried on the Auth.js session) — it's a policy-engine concern,
// not an authentication concern, and keeping it out of src/auth keeps
// that module focused on "who is this" rather than "what may they do".
export async function createTRPCContext(): Promise<AuthContext> {
  const session = await auth();
  const companyId = session?.user.companyId ?? null;

  let accountType: AccountType | null = null;
  if (companyId) {
    const [company] = await db
      .select({ accountType: companies.accountType })
      .from(companies)
      .where(eq(companies.id, companyId))
      .limit(1);
    accountType = company?.accountType ?? null;
  }

  return {
    userId: session?.user.id ?? null,
    companyId,
    role: (session?.user.role as CompanyRole | null) ?? null,
    accountType,
    email: session?.user.email ?? null,
  };
}
