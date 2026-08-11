import { router } from "../trpc";
import { clientEnv } from "@/env";
import { authRouter } from "./marketplace";
import { demoRouter } from "./demo";
import { uploadsRouter } from "./uploads";
import { onboardingRouter } from "./onboarding";
import { buyerRouter } from "./buyer";
import { messagingRouter } from "./messaging";
import { disputesRouter } from "./disputes";
import { profileRouter } from "./profile";
import { publicRouter } from "./public";

// FR-ADM-001 AC-D1 / ARCHITECTURE.md §17.0: Demo Control's router must
// be entirely absent from a production build, not merely unreachable —
// `NEXT_PUBLIC_DEMO_CONTROL` is inlined at build time by Next.js, so
// this branch is dead-code-eliminated (not just runtime-false) when the
// flag is unset.
export const appRouter = router({
  auth: authRouter,
  uploads: uploadsRouter,
  onboarding: onboardingRouter,
  buyer: buyerRouter,
  messaging: messagingRouter,
  disputes: disputesRouter,
  profile: profileRouter,
  public: publicRouter,
  ...(clientEnv.NEXT_PUBLIC_DEMO_CONTROL === "1" ? { demo: demoRouter } : {}),
});

export type AppRouter = typeof appRouter;
