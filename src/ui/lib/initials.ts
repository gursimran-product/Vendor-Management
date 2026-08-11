// Nav avatar initials (B2/B3/B4/B5's "NR" circle) — first letter of up
// to the first two words of a company name.
export function companyInitials(name: string | null): string {
  if (!name) return "?";
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "");
  return letters.join("") || "?";
}
