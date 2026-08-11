import { Banner } from "./primitives/Banner";
import { clientEnv } from "@/env";

// IMPLEMENTATION_PLAN.md T-0.16 DoD: "banner visible on every page in
// preview/demo." Deliberately excludes `local` — local is the
// developer's own machine, never shown to anyone the "synthetic data
// only" warning (NFR-COMP-005, Docs/CLAUDE.md §3.4) is protecting.
// Reads `clientEnv.NEXT_PUBLIC_APP_ENV` directly rather than a
// hardcoded boolean, so its visibility is provably driven by the real
// env var (Build line: "driven by NEXT_PUBLIC_APP_ENV") and would
// correctly disappear if a real non-demo environment value existed.
export function DemoBanner() {
  if (clientEnv.NEXT_PUBLIC_APP_ENV === "local") return null;

  return (
    <Banner tone="attention" className="justify-center text-center">
      Demo environment — synthetic data only
    </Banner>
  );
}
