import type { MetadataRoute } from "next";
import { getSeoContext } from "@/lib/seo";

// /robots.txt — on the official domain, crawl everything public and point to the sitemap.
// On any other host (the shop-fillers-ks.com test copy, localhost) there is no sitemap and every
// page carries noindex (src/lib/seo.ts). Crawling stays allowed on purpose: Google has to read
// that noindex to drop pages it already found — a Disallow would hide it.
export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { siteUrl, indexable } = await getSeoContext("sq");
  if (!indexable) return { rules: { userAgent: "*", disallow: ["/admin", "/api", "/print", "/tools"] } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api", "/print", "/tools", "/cart", "/checkout", "/account", "/wishlist", "/en/cart", "/en/checkout", "/en/account", "/en/wishlist"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
