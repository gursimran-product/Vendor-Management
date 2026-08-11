import type { Metadata } from "next";
import { fontVariables } from "@/ui/fonts";
import { VendorSidebar } from "@/ui/nav/VendorSidebar";
import { DemoBanner } from "@/ui/DemoBanner";
import { getNavBadgeCounts } from "@/server/nav-badges";
import { auth } from "@/auth/marketplace";
import "../globals.css";

export const metadata: Metadata = {
  title: "TrustBridge — Vendor",
  description: "Document-verified sourcing for apparel manufacturing.",
};

// A genuinely separate root layout, not nested under a shared one —
// ARCHITECTURE.md §19.3: "the attribute is set once on <html> per
// route-group layout." (vendor) gets the Industry theme; (buyer)
// (sibling layout) gets Editorial. Neither shares an <html> tag with
// the other, so there is nothing for a component to branch on.
export default async function VendorLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const badges = await getNavBadgeCounts(session?.user.companyId ?? null);

  return (
    <html lang="en" data-theme="industry" className={fontVariables}>
      <body className="antialiased">
        <DemoBanner />
        <VendorSidebar badges={badges} />
        <main className="pb-16 md:pb-0 md:pl-[216px]">{children}</main>
      </body>
    </html>
  );
}
