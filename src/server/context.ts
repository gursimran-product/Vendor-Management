import { auth } from "@/auth/marketplace";

export interface AuthContext {
  userId: string | null;
  companyId: string | null;
  role: string | null;
  email: string | null;
}

// Every marketplace procedure resolves this before its resolver runs
// (ERD-CROSSCUTTING.md §6.2 "Tenancy" convention) — there is no code
// path to a repository query without it.
export async function createTRPCContext(): Promise<AuthContext> {
  const session = await auth();
  return {
    userId: session?.user.id ?? null,
    companyId: session?.user.companyId ?? null,
    role: session?.user.role ?? null,
    email: session?.user.email ?? null,
  };
}
