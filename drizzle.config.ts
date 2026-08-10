import { defineConfig } from "drizzle-kit";

// drizzle-kit runs as a standalone CLI outside Next.js, so it doesn't go
// through src/env.ts's validation — load .env.local directly.
process.loadEnvFile(".env.local");

export default defineConfig({
  schema: "./src/db/schema/index.ts",
  // Supabase's migration runner (`supabase db reset`, `supabase db push`)
  // expects this folder and its own `<unix_timestamp>_name.sql` naming —
  // see the rename step documented in PROGRESS.md's T-0.4 log.
  out: "./supabase/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
