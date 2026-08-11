// Routes from ARCHITECTURE.md Appendix A (screen-to-route map). Pages
// behind these routes are built by the tasks that own each screen
// (V5–V10 in Phase 1, B2–B8 in Phase 3) — this task only builds the
// shell that links to them.
export interface NavItem {
  href: string;
  label: string;
  badge?: "unreadMessages" | "reuploadNeeded" | "disputeActionNeeded";
}

export const VENDOR_NAV_ITEMS: NavItem[] = [
  { href: "/verification", label: "Verification", badge: "reuploadNeeded" },
  { href: "/profile", label: "Profile" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/documents", label: "Documents" },
  { href: "/messages", label: "Messages", badge: "unreadMessages" },
  { href: "/disputes", label: "Disputes", badge: "disputeActionNeeded" },
  { href: "/settings", label: "Settings" },
];

export const BUYER_NAV_ITEMS: NavItem[] = [
  { href: "/discover", label: "Discover" },
  { href: "/bookmarked", label: "Bookmarked" },
  // Deliberately /working-with, not /manage-vendors — ERD.md §10.1 /
  // Docs/CLAUDE.md's traps table: preserved to match the mockup.
  { href: "/working-with", label: "Manage vendors" },
  { href: "/messages", label: "Messages", badge: "unreadMessages" },
  { href: "/disputes", label: "Disputes" },
];
