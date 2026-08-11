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
