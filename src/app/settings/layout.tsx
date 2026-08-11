import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fontVariables } from "@/ui/fonts";
import { AccountAwareShell } from "@/ui/AccountAwareShell";
import { getNavBadgeCounts } from "@/server/nav-badges";
import { getCompanySummary } from "@/server/account-type";
import { auth } from "@/auth/marketplace";
import "../globals.css";

export const metadata: Metadata = { title: "TrustBridge — Settings" };

// V10 (vendor) has a mockup; the buyer equivalent doesn't (OI-7:
// "mirrors V10 minus vendor sections", low priority) — same
// account-type-neutral page for both, same theme-from-session pattern
// as /messages and /disputes for the identical reason: one path, two
// themes, can't live as two pages in two route groups.
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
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
