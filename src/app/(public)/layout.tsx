import type { Metadata } from "next";
import { fontVariables } from "@/ui/fonts";
import { DemoBanner } from "@/ui/DemoBanner";
import "../globals.css";

export const metadata: Metadata = {
  title: "TrustBridge — Vendor profile",
  description: "Document-verified sourcing for apparel manufacturing.",
};

// `/p/<token>` share links — Industry theme (vendor-owned content),
// reachable with no session at all, so this layout never calls auth().
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="industry" className={fontVariables}>
      <body className="antialiased">
        <DemoBanner />
        <main className="mx-auto max-w-3xl px-6 py-12">{children}</main>
      </body>
    </html>
  );
}
