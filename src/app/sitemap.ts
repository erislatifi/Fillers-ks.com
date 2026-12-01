import type { MetadataRoute } from "next";
import { getPayloadClient, VISIBLE } from "@/lib/payload";
import { pageHref } from "@/lib/pages";
import { getSeoContext } from "@/lib/seo";
import { localePath } from "@/i18n/routing";

// /sitemap.xml — every public page in sq (and en when English is on), with its
// alternate-language address. Built on each request so new products appear at once.
export const dynamic = "force-dynamic";

const STATIC: { path: string; priority: number }[] = [
  { path: "", priority: 1 },
  { path: "/catalog", priority: 0.9 },
  { path: "/brands", priority: 0.9 },
  { path: "/promotions", priority: 0.7 },
  { path: "/new-arrivals", priority: 0.7 },
  { path: "/education", priority: 0.6 },
  { path: "/about", priority: 0.6 },
  { path: "/contact", priority: 0.6 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { siteUrl, englishEnabled } = await getSeoContext("sq");
  const payload = await getPayloadClient();
  const find = <C extends "products" | "brands" | "categories" | "articles" | "pages">(collection: C, where = {}) =>
    payload.find({ collection, where, depth: 0, limit: 2000, pagination: false, select: { slug: true, updatedAt: true } as never });
  const shown = { visible: { not_equals: false } };
  const [products, brands, categories, articles, pages] = await Promise.all([
    find("products", VISIBLE),
    find("brands", shown),
    find("categories", shown),
    find("articles", shown),
    find("pages"),
  ]);

  const locales = englishEnabled ? (["sq", "en"] as const) : (["sq"] as const);
  const entry = (path: string, priority: number, updatedAt?: string | null): MetadataRoute.Sitemap =>
    locales.map((l) => ({
      url: `${siteUrl}${localePath(l, path)}`,
      ...(updatedAt ? { lastModified: new Date(updatedAt) } : {}),
      priority: l === "sq" ? priority : Math.max(0.1, priority - 0.1),
      alternates: {
        languages: Object.fromEntries(locales.map((x) => [x, `${siteUrl}${localePath(x, path)}`])),
      },
    }));

  type Doc = { slug?: string | null; updatedAt?: string | null };
  const docs = (r: { docs: unknown[] }) => r.docs as Doc[];
  return [
    ...STATIC.flatMap((s) => entry(s.path, s.priority)),
    ...docs(brands).flatMap((d) => entry(`/brands/${d.slug}`, 0.85, d.updatedAt)),
    ...docs(categories).flatMap((d) => entry(`/category/${d.slug}`, 0.85, d.updatedAt)),
    ...docs(products).flatMap((d) => entry(`/products/${d.slug}`, 0.8, d.updatedAt)),
    ...docs(articles).flatMap((d) => entry(`/education/${d.slug}`, 0.5, d.updatedAt)),
    ...docs(pages).flatMap((d) => (d.slug ? entry(pageHref(d.slug), 0.3, d.updatedAt) : [])),
  ];
}
