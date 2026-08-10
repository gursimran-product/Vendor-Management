// T-0.2 DoD: "contrast script passes" over both token sets.
// Parses the theme CSS files directly (no browser needed) and checks
// WCAG 2.2 AA contrast for every text/background pairing the tokens
// imply. Run via `pnpm check:contrast`.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseTokens(cssPath) {
  const css = readFileSync(cssPath, "utf8");
  const tokens = {};
  for (const match of css.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    const [, name, rawValue] = match;
    tokens[name] = rawValue.trim();
  }
  return tokens;
}

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const int = parseInt(full, 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

function toRgb(value) {
  if (value.startsWith("#")) return hexToRgb(value);
  const rgbMatch = value.match(/rgb\(\s*(\d+)\s+(\d+)\s+(\d+)/);
  if (rgbMatch) return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  throw new Error(`Cannot parse colour value: ${value}`);
}

function relativeLuminance([r, g, b]) {
  const channel = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [rl, gl, bl] = [r, g, b].map(channel);
  return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(toRgb(fgHex));
  const l2 = relativeLuminance(toRgb(bgHex));
  const [lighter, darker] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (lighter + 0.05) / (darker + 0.05);
}

const industry = parseTokens(path.join(__dirname, "../src/ui/themes/industry.css"));
const editorial = parseTokens(path.join(__dirname, "../src/ui/themes/editorial.css"));

// [themeName, tokens, foregroundToken, backgroundToken, minimumRatio, description]
const pairs = [
  ["industry", industry, "text", "bg", 4.5, "body text on page background"],
  ["industry", industry, "text", "surface", 4.5, "body text on surface panels"],
  ["industry", industry, "accent-ink", "bg", 4.5, "accent-ink text/links on page background"],
  ["industry", industry, "accent-deep", "accent-tint", 4.5, "positive status chip (ERD §2.7)"],
  ["industry", industry, "surface", "accent", 3.0, "button label on accent background (large/UI text)"],
  ["editorial", editorial, "text", "bg", 4.5, "body text on page background"],
  ["editorial", editorial, "text", "surface", 4.5, "body text on surface panels"],
  ["editorial", editorial, "accent-ink", "bg", 4.5, "accent-ink text/links on page background"],
  ["editorial", editorial, "success", "surface", 4.5, "positive status text (ERD §2.7) on surface"],
  ["editorial", editorial, "surface", "accent", 3.0, "button label on accent background (large/UI text)"],
  // T-0.9 status-tone chip tokens (ERD §2.7), added alongside StatusChip.
  ["industry", industry, "muted-text", "neutral-bg", 4.5, "neutral status chip text"],
  ["industry", industry, "inverse-text", "alert", 4.5, "attention status chip text"],
  ["editorial", editorial, "neutral-chip-text", "neutral-chip-bg", 4.5, "progress status chip text"],
  ["editorial", editorial, "dark-chip-text", "dark-surface", 4.5, "attention status chip text"],
  ["editorial", editorial, "muted-chip-text", "muted-chip-bg", 4.5, "neutral status chip text"],
];

let failed = false;
for (const [theme, tokens, fg, bg, min, description] of pairs) {
  const fgValue = tokens[fg];
  const bgValue = tokens[bg];
  if (!fgValue || !bgValue) {
    console.error(`✗ [${theme}] missing token --${fg} or --${bg}`);
    failed = true;
    continue;
  }
  const ratio = contrastRatio(fgValue, bgValue);
  const pass = ratio >= min;
  if (!pass) failed = true;
  const symbol = pass ? "✓" : "✗";
  console.log(
    `${symbol} [${theme}] --${fg} on --${bg} — ${ratio.toFixed(2)}:1 (need ${min}:1) — ${description}`,
  );
}

if (failed) {
  console.error("\nContrast check failed.");
  process.exit(1);
}
console.log("\nAll pairs meet WCAG 2.2 AA.");
