import type { Metadata } from "next";
import { fontVariables } from "@/ui/fonts";
import { DemoBanner } from "@/ui/DemoBanner";
import "../globals.css";

export const metadata: Metadata = {
  title: "TrustBridge — Sign in",
  description: "Document-verified sourcing for apparel manufacturing.",
};

// A genuinely separate root layout (matches the (vendor)/(buyer) pattern
// in ARCHITECTURE.md §19.3) — fixed to the Industry theme. The V1
// mockup's role toggle switches copy and which account is created, not
// which theme renders; a full per-role Editorial rail is Phase-1-full
// polish, out of scope for this MVP session.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="industry">
      <body className={`${fontVariables} antialiased`}>
        <DemoBanner />
        <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">{children}</main>
      </body>
    </html>
  );
}
