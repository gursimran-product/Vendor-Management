import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fontVariables } from "@/ui/fonts";
import { VendorSidebar } from "@/ui/nav/VendorSidebar";
import { BuyerTopNav } from "@/ui/nav/BuyerTopNav";
import { DemoBanner } from "@/ui/DemoBanner";
import { getNavBadgeCounts } from "@/server/nav-badges";
import { getAccountType } from "@/server/account-type";
import { auth } from "@/auth/marketplace";
import "../globals.css";

export const metadata: Metadata = { title: "TrustBridge — Messages" };

// V9 and B6 are both spec'd at the identical path `/messages`
// (ARCHITECTURE.md Appendix A) but in different themes — that can't
// live as two pages under (vendor) and (buyer), since route groups
// don't add a path segment and Next.js refuses two page trees at one
// URL (hit live: "You cannot have two parallel pages that resolve to
// the same path"). This is the one route in the app whose root layout
// picks its theme from session.accountType instead of being fixed per
// route group — still "set once, before any component renders", just
// parameterized by session rather than hardcoded, so it doesn't reopen
// Docs/CLAUDE.md §3.7's "no component branches on theme" rule.
export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user.companyId || !session.user.role) notFound();

  const accountType = await getAccountType(session.user.companyId);
  const theme = accountType === "buyer" ? "editorial" : "industry";
  const badges = await getNavBadgeCounts(session.user.companyId);

  return (
    <html lang="en" data-theme={theme}>
      <body className={`${fontVariables} antialiased`}>
        <DemoBanner />
        {theme === "industry" ? (
          <>
            <VendorSidebar badges={badges} />
            <main className="pb-16 md:pb-0 md:pl-[216px]">{children}</main>
          </>
        ) : (
          <>
            <BuyerTopNav badges={badges} />
            <main>{children}</main>
          </>
        )}
      </body>
    </html>
  );
}
