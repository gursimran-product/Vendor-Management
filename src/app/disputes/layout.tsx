import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fontVariables } from "@/ui/fonts";
import { AccountAwareShell } from "@/ui/AccountAwareShell";
import { getNavBadgeCounts } from "@/server/nav-badges";
import { getCompanySummary } from "@/server/account-type";
import { auth } from "@/auth/marketplace";
import "../globals.css";

export const metadata: Metadata = { title: "TrustBridge — Disputes" };

// See src/app/messages/layout.tsx's comment — same reason (B7/vendor
// dispute screens both spec'd at `/disputes`), same fix.
export default async function DisputesLayout({ children }: { children: React.ReactNode }) {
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
