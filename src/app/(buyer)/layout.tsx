import type { Metadata } from "next";
import { fontVariables } from "@/ui/fonts";
import { BuyerTopNav } from "@/ui/nav/BuyerTopNav";
import { DemoBanner } from "@/ui/DemoBanner";
import { getNavBadgeCounts } from "@/server/nav-badges";
import { getCompanySummary } from "@/server/account-type";
import { auth } from "@/auth/marketplace";
import { companyInitials } from "@/ui/lib/initials";
import "../globals.css";

export const metadata: Metadata = {
  title: "TrustBridge — Discover verified vendors",
  description: "Source apparel manufacturing from document-verified vendors.",
};

// See (vendor)/layout.tsx's comment — same pattern, editorial theme.
export default async function BuyerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const companyId = session?.user.companyId ?? null;
  const badges = await getNavBadgeCounts(companyId);
  const summary = companyId ? await getCompanySummary(companyId) : null;

  return (
    <html lang="en" data-theme="editorial" className={fontVariables}>
      <body className="antialiased">
        <DemoBanner />
        <BuyerTopNav badges={badges} initials={companyInitials(summary?.name ?? null)} />
        <main>{children}</main>
      </body>
    </html>
  );
}
