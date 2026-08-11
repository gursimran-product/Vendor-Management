import { defineConfig } from "vitest/config";
import path from "node:path";

// CI's "unit" step (T-0.16) — deliberately scoped to framework-free,
// DB-free modules only (src/core, plus the two src/auth functions that
// don't touch a live connection). Anything needing Postgres/Supabase
// stays in the scripts/verify-*.mjs suite, which needs Docker and isn't
// what a fast CI unit step is for.
export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
