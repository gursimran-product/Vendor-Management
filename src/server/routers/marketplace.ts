import { router } from "../trpc";
import { procedure } from "../procedure";

// A single real procedure to prove the scaffolding end to end. Every
// other row of ERD-CROSSCUTTING.md §6.3's marketplace router table
// (auth.signup, onboarding.*, documents.*, ...) is built by the task
// that owns its domain — this is scaffolding, not the catalogue.
export const authRouter = router({
  session: procedure.meta({ policy: "authed" }).query(({ ctx }) => ({
    userId: ctx.userId,
    companyId: ctx.companyId,
    role: ctx.role,
    email: ctx.email,
  })),
});
