import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "Docs/**",
      "supabase/.temp/**",
    ],
  },
  // Boundary rule (ARCHITECTURE.md §4): src/core is pure domain logic —
  // zero framework imports, so it stays testable without a running app
  // and portable if the framework ever changes.
  {
    files: ["src/core/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["next", "next/*"], message: "src/core must not import Next.js — it is framework-free domain logic." },
            { group: ["drizzle-orm", "drizzle-orm/*"], message: "src/core must not import Drizzle — it operates on plain types, not ORM entities." },
            { group: ["@/db", "@/db/*"], message: "src/core must not import src/db — pass data in as plain arguments." },
            { group: ["@/app", "@/app/*"], message: "src/core must not import src/app." },
            { group: ["next-auth", "next-auth/*", "@/auth", "@/auth/*"], message: "src/core must not import auth/session concerns." },
          ],
        },
      ],
    },
  },
  // Boundary rule: src/app never touches the database directly — every
  // query goes through src/server, so authorization middleware can never
  // be bypassed by a route handler reaching around it.
  {
    files: ["src/app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@/db", "@/db/*"], message: "src/app must not import src/db directly — go through src/server so policy middleware always runs." },
          ],
        },
      ],
    },
  },
];

export default eslintConfig;
