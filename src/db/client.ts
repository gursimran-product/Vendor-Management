import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { serverEnv } from "@/env";
import * as schema from "./schema";

const queryClient = postgres(serverEnv.DATABASE_URL);

export const db = drizzle(queryClient, { schema });

// Inferred from the real client rather than hand-written as
// PgTransaction<...> — stays correct automatically if the schema or
// driver config changes, and callers never need to know Drizzle's
// transaction generics.
export type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
