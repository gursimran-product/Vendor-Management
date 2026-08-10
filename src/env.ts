import { z } from "zod";

// Fails loudly at process boot (wired via instrumentation.ts) rather than
// at the first request that happens to touch a missing var — a demo
// running on a misconfigured environment should never look like it works.

const serverSchema = z.object({
  DATABASE_URL: z.url(),
  DIRECT_URL: z.url(),
  SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  AUTH_SECRET: z.string().min(32),
  // GOOGLE_CLIENT_ID/SECRET become required once T-0.5 wires Google SSO —
  // P-4 (the OAuth client) is still user-blocked, so credentials-only
  // sign-in must work without them in the meantime.
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  CRON_SECRET: z.string().min(16),
  DEMO_CONTROL_SECRET: z.string().min(16),
  FIELD_ENCRYPTION_KEY: z.string().min(32),
  MOCK_PROVIDER_DELAY_MS: z.coerce.number().int().nonnegative().default(1200),
  SENTRY_DSN: z.url().optional(),
});

const clientSchema = z.object({
  NEXT_PUBLIC_APP_ENV: z.enum(["local", "preview", "demo"]),
  NEXT_PUBLIC_APP_URL: z.url(),
  // Build-time flag stripping Demo Control from production builds
  // (ERD-VERIFICATION.md FR-DEMO-002, IMPLEMENTATION_PLAN.md §14.4 T-2.5).
  NEXT_PUBLIC_DEMO_CONTROL: z.enum(["0", "1"]).default("0"),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

function parseOrThrow<Schema extends z.ZodTypeAny>(
  schema: Schema,
  data: unknown,
  label: string,
): z.infer<Schema> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid ${label} environment variables:\n${issues}`);
  }
  return result.data;
}

export const clientEnv = parseOrThrow(
  clientSchema,
  {
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_DEMO_CONTROL: process.env.NEXT_PUBLIC_DEMO_CONTROL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  },
  "client",
);

const isServer = typeof window === "undefined";

export const serverEnv: z.infer<typeof serverSchema> = isServer
  ? parseOrThrow(serverSchema, process.env, "server")
  : new Proxy({} as z.infer<typeof serverSchema>, {
      get(): never {
        throw new Error(
          "serverEnv was accessed from a client bundle — server secrets must never reach the browser.",
        );
      },
    });
