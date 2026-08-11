import type { NextConfig } from "next";

// NFR-SEC-002: "Strict CSP ... X-Frame-Options: DENY, Referrer-Policy:
// strict-origin-when-cross-origin, restrictive Permissions-Policy."
// TLS/HSTS (NFR-SEC-001) is provided by Vercel's platform once deployed
// — nothing to configure here. No nonce-based CSP yet (`unsafe-inline`
// is still present below) because no inline script exists in the app
// to justify the nonce plumbing (Next's own dev-mode HMR client needs
// 'unsafe-eval' too) — tightened when a real inline script appears.
// Flagged as a deliberate interim state, not an oversight.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
