import type { Metadata } from "next";
import { redirect } from "next/navigation";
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
  // Every client component under this layout assumes a session exists
  // and just throws "Sign in to continue" otherwise — with nothing to
  // catch that, a signed-out visitor (e.g. right after using the new
  // sign-out control, then hitting back) spins forever on "Loading…"
  // instead of ever reaching /login. companyId is deliberately NOT
  // part of this check — a vendor mid-onboarding (before their company
  // exists) is still a valid session here.
  if (!session?.user.id) redirect("/login");
  const badges = await getNavBadgeCounts(session.user.companyId ?? null);

  return (
    <html lang="en" data-theme="industry" className={fontVariables}>
      <body className="antialiased">
        <DemoBanner />
        <VendorSidebar badges={badges} email={session?.user.email ?? null} />
        <main className="pb-16 md:pb-0 md:pl-[216px]">{children}</main>
      </body>
    </html>
  );
}
