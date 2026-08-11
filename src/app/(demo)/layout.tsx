import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { clientEnv } from "@/env";
import { fontVariables } from "@/ui/fonts";

export const metadata: Metadata = { title: "Demo Control" };

// ARCHITECTURE.md §17.0 / FR-DEMO-002: absent from a production build,
// not merely unreachable — mirrors src/server/routers/index.ts's
// NEXT_PUBLIC_DEMO_CONTROL check for the router. A stage control, not
// product (ERD.md §4.12b): exempt from the six-state DoD, desktop-only,
// no theme beyond raw Industry tokens.
export default function DemoLayout({ children }: { children: React.ReactNode }) {
  if (clientEnv.NEXT_PUBLIC_DEMO_CONTROL !== "1") notFound();

  return (
    <html lang="en" data-theme="industry" className={fontVariables}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
