import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fontVariables } from "@/ui/fonts";
import { AccountAwareShell } from "@/ui/AccountAwareShell";
import { getNavBadgeCounts } from "@/server/nav-badges";
import { getCompanySummary } from "@/server/account-type";
import { auth } from "@/auth/marketplace";
import "../globals.css";

export const metadata: Metadata = { title: "TrustBridge — Messages" };

// V9 and B6 are both spec'd at the identical path `/messages`
// (ARCHITECTURE.md Appendix A) but in different themes — that can't
// live as two pages under (vendor) and (buyer), since route groups
// don't add a path segment and Next.js refuses two page trees at one
// URL (hit live: "You cannot have two parallel pages that resolve to
// the same path"). This is one of two routes (with /disputes) whose
// root layout picks its theme from session.accountType instead of
// being fixed per route group — still "set once, before any component
// renders", just parameterized by session rather than hardcoded, so it
// doesn't reopen Docs/CLAUDE.md §3.7's "no component branches on
// theme" rule.
export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user.companyId || !session.user.role) notFound();

  const summary = await getCompanySummary(session.user.companyId);
  const theme = summary?.accountType === "buyer" ? "editorial" : "industry";
  const badges = await getNavBadgeCounts(session.user.companyId);

  return (
    <html lang="en" data-theme={theme} className={fontVariables}>
      <body className="antialiased">
        <AccountAwareShell theme={theme} badges={badges} companyName={summary?.name ?? null} email={session.user.email ?? null}>
          {children}
        </AccountAwareShell>
      </body>
    </html>
  );
}
