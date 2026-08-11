import { NextResponse } from "next/server";
import { serverEnv } from "@/env";

// ARCHITECTURE.md's "Jobs" row: "after() + one nightly cron endpoint"
// (U-6 scope — no queue, mocked providers finish in milliseconds).
// `vercel.json`'s cron declaration hits this on schedule with an
// Authorization header Vercel sets automatically from CRON_SECRET.
//
// No nightly job exists yet — every candidate (certificate-expiry
// sweeps, SLA breach detection, session cleanup) belongs to a domain
// that isn't built until later phases. This is the real, wired
// endpoint the cron declaration needs to exist at all; individual jobs
// register into `runNightlyJobs()` as their owning task builds them,
// same "pipeline position exists now, real logic fills in later"
// pattern as T-0.7's rate-limit/idempotency middleware.
async function runNightlyJobs(): Promise<{ ran: string[] }> {
  return { ran: [] };
}

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${serverEnv.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await runNightlyJobs();
  return NextResponse.json({ ok: true, ...result });
}
