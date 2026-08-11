import type { Metadata } from "next";
import { fontVariables } from "@/ui/fonts";
import { DemoBanner } from "@/ui/DemoBanner";
import "../globals.css";

export const metadata: Metadata = {
  title: "TrustBridge — Sign in",
  description: "Document-verified sourcing for apparel manufacturing.",
};

// A genuinely separate root layout (matches the (vendor)/(buyer) pattern
// in ARCHITECTURE.md §19.3). `data-theme` starts as Industry (a safe
// SSR default — no session/company exists yet to resolve a theme from,
// same reason /messages and /disputes resolve theirs server-side from
// session.accountType instead) and LoginPage flips it client-side the
// moment the V1 role toggle picks "Buyer", so B1 actually renders in
// Editorial rather than staying Industry regardless of the selection.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="industry" className={fontVariables}>
      <body className="antialiased">
        <DemoBanner />
        <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">{children}</main>
      </body>
    </html>
  );
}
