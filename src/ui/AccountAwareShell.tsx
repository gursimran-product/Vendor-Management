import { VendorSidebar } from "@/ui/nav/VendorSidebar";
import { BuyerTopNav } from "@/ui/nav/BuyerTopNav";
import { DemoBanner } from "@/ui/DemoBanner";
import { companyInitials } from "@/ui/lib/initials";
import type { NavBadgeCounts } from "@/server/nav-badges";

// Shared body for the routes that resolve theme from session.accountType
// instead of a fixed per-route-group value (currently /messages and
// /disputes — both spec'd at one path across both themes, ARCHITECTURE.md
// Appendix A). Each such route's layout.tsx still owns its own <html>
// (a genuinely separate root layout, same as (vendor)/(buyer)); this is
// just the <body> content those two would otherwise duplicate.
export function AccountAwareShell({
  theme,
  badges,
  companyName,
  email,
  children,
}: {
  theme: "industry" | "editorial";
  badges: NavBadgeCounts;
  companyName: string | null;
  email: string | null;
  children: React.ReactNode;
}) {
  return (
    <>
      <DemoBanner />
      {theme === "industry" ? (
        <>
          <VendorSidebar badges={badges} email={email} />
          <main className="pb-16 md:pb-0 md:pl-[216px]">{children}</main>
        </>
      ) : (
        <>
          <BuyerTopNav badges={badges} initials={companyInitials(companyName)} email={email} />
          <main>{children}</main>
        </>
      )}
    </>
  );
}
