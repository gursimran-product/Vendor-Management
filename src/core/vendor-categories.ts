import type { VendorCategory } from "./verification/requirements";

// ERD.md §2.1 — the 16-category taxonomy, labels for display. Shared by
// the vendor business-domain multi-select and the buyer discovery
// filters/cards.
export const VENDOR_CATEGORIES: { value: VendorCategory; label: string }[] = [
  { value: "full_package", label: "Full package (FOB)" },
  { value: "cmt_jobwork", label: "CMT / job work" },
  { value: "fabric_mill", label: "Fabric mill" },
  { value: "printing_dyeing", label: "Printing & dyeing" },
  { value: "trims_packaging", label: "Trims & packaging" },
  { value: "design_odm", label: "Design (ODM)" },
  { value: "exporter", label: "Exporter" },
  { value: "ladies_apparel", label: "Ladies apparel" },
  { value: "menswear", label: "Menswear" },
  { value: "kidswear", label: "Kidswear" },
  { value: "ethnicwear", label: "Ethnicwear" },
  { value: "sportswear", label: "Sportswear" },
  { value: "winterwear", label: "Winterwear" },
  { value: "leather_goods", label: "Leather goods" },
  { value: "home_textiles", label: "Home textiles" },
  { value: "industrial_safety", label: "Industrial safety wear" },
];

export const CATEGORY_LABEL: Record<VendorCategory, string> = Object.fromEntries(
  VENDOR_CATEGORIES.map((c) => [c.value, c.label]),
) as Record<VendorCategory, string>;
