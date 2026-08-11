import type { Metadata } from "next";
import { fontVariables } from "@/ui/fonts";
import { BuyerTopNav } from "@/ui/nav/BuyerTopNav";
import { DemoBanner } from "@/ui/DemoBanner";
import { getNavBadgeCounts } from "@/server/nav-badges";
import { auth } from "@/auth/marketplace";
import "../globals.css";

export const metadata: Metadata = {
  title: "TrustBridge — Discover verified vendors",
  description: "Source apparel manufacturing from document-verified vendors.",
};

// See (vendor)/layout.tsx's comment — same pattern, editorial theme.
export default async function BuyerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const badges = await getNavBadgeCounts(session?.user.companyId ?? null);

  return (
    <html lang="en" data-theme="editorial">
      <body className={`${fontVariables} antialiased`}>
        <DemoBanner />
        <BuyerTopNav badges={badges} />
        <main>{children}</main>
      </body>
    </html>
  );
}
