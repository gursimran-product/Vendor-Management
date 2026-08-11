import { CategoryIcon } from "./icons/CategoryIcon";
import type { VendorCategory } from "@/core/verification/requirements";

// No real vendor photos exist (and shouldn't — §3.4 "synthetic data
// only"), so every vendor-photo placeholder in the mockups (B2's card
// hero, B4/B5's list-row square, B3's logo circle) gets a deterministic
// abstract brand tile instead of a flat grey box: a gradient picked
// from the company name's hash plus that vendor's primary category
// icon as a watermark. Same two inputs always produce the same tile,
// so a vendor looks visually consistent everywhere it appears.

const PALETTES: readonly [string, string][] = [
  ["#E8DECF", "#C9A876"], // wheat / brass
  ["#D9E3DC", "#7FA492"], // sage
  ["#E3D6D0", "#B87D62"], // terracotta
  ["#D6E0E8", "#6E93B0"], // dusty blue
  ["#E8DDE8", "#9B7FA8"], // heather
  ["#EDE0C8", "#C9924D"], // ochre
  ["#DCE3D0", "#8FA35E"], // olive
  ["#E5D9DD", "#B06C7A"], // dusty rose
];

function hashString(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

export function VendorCardArt({
  companyName,
  category,
  shape = "rect",
  className,
}: {
  companyName: string;
  category: VendorCategory | undefined;
  shape?: "rect" | "circle";
  className?: string;
}) {
  const hash = hashString(companyName);
  const [bg, fg] = PALETTES[hash % PALETTES.length]!;
  const rotate = (hash % 7) - 3; // -3..3 degrees, subtle per-vendor variety

  return (
    <div
      className={className}
      style={{ background: `linear-gradient(135deg, ${bg}, ${fg}22)`, borderRadius: shape === "circle" ? "9999px" : undefined }}
      aria-hidden="true"
    >
      <div className="flex h-full w-full items-center justify-center overflow-hidden" style={{ borderRadius: shape === "circle" ? "9999px" : undefined }}>
        {category && (
          <CategoryIcon
            category={category}
            size={64}
            className="opacity-90"
            style={{ color: fg, transform: `rotate(${rotate}deg) scale(1.4)` } as React.CSSProperties}
          />
        )}
      </div>
    </div>
  );
}
