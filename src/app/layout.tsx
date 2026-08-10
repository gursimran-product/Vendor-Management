import type { Metadata } from "next";
import { fontVariables } from "@/ui/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "TrustBridge",
  description: "Document-verified sourcing for apparel manufacturing.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${fontVariables} antialiased`}>{children}</body>
    </html>
  );
}
