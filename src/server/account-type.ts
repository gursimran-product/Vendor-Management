import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { companies } from "@/db/schema";
import type { AccountType } from "@/auth/matrices";

// Small helper for the handful of server components (currently just
// /messages's layout) that need a company's account type but aren't
// going through a tRPC procedure's context — keeps the "src/app never
// imports src/db directly" boundary intact.
export async function getAccountType(companyId: string): Promise<AccountType | null> {
  const [company] = await db.select({ accountType: companies.accountType }).from(companies).where(eq(companies.id, companyId)).limit(1);
  return company?.accountType ?? null;
}

// Same shape, plus the name AccountAwareShell's buyer nav needs for its
// initials avatar — one query instead of two for the /messages and
// /disputes layouts, which need both fields anyway.
export async function getCompanySummary(companyId: string): Promise<{ accountType: AccountType; name: string } | null> {
  const [company] = await db.select({ accountType: companies.accountType, name: companies.name }).from(companies).where(eq(companies.id, companyId)).limit(1);
  return company ? { accountType: company.accountType, name: company.name } : null;
}
