import type { VendorCategory } from "@/core/verification/requirements";

// Hand-drawn line icons, one per category (ERD.md §2.1's 16-value
// taxonomy) — no external image dependency, nothing to fetch, nothing
// that could be mistaken for a real vendor's actual product photo
// (§3.4 "synthetic data only"). Same 24x24/stroke-currentColor
// convention every other icon in this codebase already uses (the
// paperclip in MessagesView, the search glyph in BuyerTopNav), so a
// <CategoryIcon> just drops into `text-[...]` like text does.

const PATHS: Record<VendorCategory, React.ReactNode> = {
  full_package: (
    <>
      <path d="M8 3h8l2 3-3 2v13H9V8L6 6z" />
      <path d="M9 8h6" />
    </>
  ),
  cmt_jobwork: (
    <>
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M8.5 8.5 19 19M19 5 8.5 15.5" />
    </>
  ),
  fabric_mill: (
    <>
      <rect x="3" y="6" width="14" height="12" rx="1" />
      <path d="M17 8c2 0 4 1 4 4s-2 4-4 4" />
      <path d="M7 10v4M11 10v4" />
    </>
  ),
  printing_dyeing: (
    <>
      <path d="M6 3h12v6H6z" />
      <path d="M6 15h12v6H6z" />
      <path d="M4 9h16v6H4z" />
      <circle cx="17" cy="12" r="1" />
    </>
  ),
  trims_packaging: (
    <>
      <path d="M21 8 12 3 3 8l9 5 9-5Z" />
      <path d="M3 8v9l9 5 9-5V8" />
      <path d="M12 13v9" />
    </>
  ),
  design_odm: (
    <>
      <path d="M12 19l7-7 3 3-7 7-3-3Z" />
      <path d="M18 13l-1.5-6L4 3l4 12.5L14 17l4-4Z" />
      <path d="m2 22 5-5" />
    </>
  ),
  exporter: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
    </>
  ),
  ladies_apparel: (
    <>
      <path d="M9 4h6l1 3-3 2v11H11V9L8 7Z" />
      <path d="M9 4 6 8l3 2M15 4l3 4-3 2" />
    </>
  ),
  menswear: (
    <>
      <path d="M8 3h8l2 3-3 2v13H9V8L6 6z" />
      <path d="M10 3l2 3 2-3" />
    </>
  ),
  kidswear: (
    <>
      <path d="M8 4h8l2 3-3 2v3l3 2v6H6v-6l3-2V9L6 7z" />
    </>
  ),
  ethnicwear: (
    <>
      <path d="M12 3c-2 3-2 6 0 9s2 6 0 9" />
      <path d="M8 5c-1 4 0 8 2 10M16 5c1 4 0 8-2 10" />
    </>
  ),
  sportswear: (
    <>
      <path d="M3 15c2-4 4-6 4-6l3 2-2 3 3 4-2 2-3-4-3 3z" />
      <path d="M14 9l3-2 4 4-2 6-4-1 1-4z" />
    </>
  ),
  winterwear: (
    <>
      <path d="M12 2v20M12 2l-3 3M12 2l3 3M4 8l4 2M4 8l1-4M4 8l4-1M20 8l-4 2M20 8l-1-4M20 8l-4-1M4 16l4-2M4 16l1 4M4 16l4 1M20 16l-4-2M20 16l-1 4M20 16l-4 1" />
    </>
  ),
  leather_goods: (
    <>
      <rect x="4" y="9" width="16" height="12" rx="2" />
      <path d="M8 9V6a4 4 0 0 1 8 0v3" />
    </>
  ),
  home_textiles: (
    <>
      <path d="M4 12a8 8 0 0 1 16 0v7H4z" />
      <path d="M4 19h16" />
    </>
  ),
  industrial_safety: (
    <>
      <path d="M4 14a8 8 0 0 1 16 0z" />
      <path d="M2 14h20M6 14v4a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-4" />
    </>
  ),
};

export function CategoryIcon({
  category,
  className,
  size = 24,
  style,
}: {
  category: VendorCategory;
  className?: string;
  size?: number;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {PATHS[category]}
    </svg>
  );
}
