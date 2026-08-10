import { Barlow, Barlow_Condensed, Playfair_Display, Work_Sans } from "next/font/google";

// Next.js self-hosts these at build time — no runtime request to Google's
// servers, no third-country data transfer. ARCHITECTURE.md §19.3 specifies
// next/font/local with vendored files; this project has no font files to
// vendor, so next/font/google is used for its equivalent self-hosting
// guarantee. Swap to next/font/local without touching call sites if actual
// font files are added later.

export const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-barlow",
});

export const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-barlow-condensed",
});

export const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-playfair-display",
});

export const workSans = Work_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-work-sans",
});

export const fontVariables = `${barlow.variable} ${barlowCondensed.variable} ${playfairDisplay.variable} ${workSans.variable}`;
