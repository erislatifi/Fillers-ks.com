import type { NextConfig } from "next";
import { withPayload } from "@payloadcms/next/withPayload";
import createNextIntlPlugin from "next-intl/plugin";
import { legacyRedirects } from "./src/lib/wordpress/legacyRedirects";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=(), geolocation=(self)" },
];

const nextConfig: NextConfig = {
  // Don't advertise "Next.js" in every response.
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Old WordPress addresses on fillers-ks.com → the new pages (keeps their Google ranking).
  async redirects() {
    return [
      // www.fillers-ks.com → fillers-ks.com (one address for Google and for logins/carts).
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.fillers-ks.com" }],
        destination: "https://fillers-ks.com/:path*",
        permanent: true,
      },
      // The old test address → the official one. /agjent (tablet app + its sync API) stays reachable
      // there until every agent has synced and reinstalled the app from fillers-ks.com/agjent.
      ...["shop-fillers-ks.com", "www.shop-fillers-ks.com"].map((host) => ({
        source: "/:path((?!agjent|_next).*)",
        has: [{ type: "host" as const, value: host }],
        destination: "https://fillers-ks.com/:path",
        permanent: true,
      })),
      ...legacyRedirects(),
      // Albanian moved from /sq/… to the root (src/i18n/routing.ts) — permanent, so Google moves the ranking.
      { source: "/sq", destination: "/", permanent: true },
      { source: "/sq/:path*", destination: "/:path*", permanent: true },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.supabase.co" },
    ],
  },
};

export default withPayload(withNextIntl(nextConfig));
