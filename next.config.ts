import type { NextConfig } from "next";
import { withPayload } from "@payloadcms/next/withPayload";
import createNextIntlPlugin from "next-intl/plugin";
import { legacyRedirects } from "./src/lib/wordpress/legacyRedirects";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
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
      ...legacyRedirects(),
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.supabase.co" },
    ],
  },
};

export default withPayload(withNextIntl(nextConfig));
