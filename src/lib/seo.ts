import { cache } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import type { Media, SiteSetting } from "@/payload-types";
import { getSiteSettings } from "@/lib/payload";
import { localePath, type AppLocale } from "@/i18n/routing";

/**
 * The official domain. Google only indexes the site when it is served from this host
 * (or the address set in Cilësimet → SEO), so the test copy on shop-fillers-ks.com never
 * competes with it. When the app moves to fillers-ks.com, indexing switches on by itself.
 */
export const OFFICIAL_URL = "https://fillers-ks.com";
export const DEFAULT_SITE_NAME = "Fillers Kosovo";

const OG_LOCALE: Record<AppLocale, string> = { sq: "sq_AL", en: "en_US" };

export function siteUrlFrom(settings: Pick<SiteSetting, "siteUrl">) {
  const raw = settings.siteUrl?.trim() || process.env.NEXT_PUBLIC_SITE_URL || OFFICIAL_URL;
  try {
    return new URL(raw.startsWith("http") ? raw : `https://${raw}`).origin;
  } catch {
    return OFFICIAL_URL;
  }
}

const bareHost = (host: string) => host.toLowerCase().replace(/:\d+$/, "").replace(/^www\./, "");

/** True only on the official host — every other host (test domain, localhost) gets noindex. */
export async function isIndexableHost(siteUrl: string) {
  const h = await headers();
  const host = h.get("x-forwarded-host")?.split(",")[0]?.trim() || h.get("host") || "";
  return bareHost(host) === bareHost(new URL(siteUrl).host);
}

export function absoluteUrl(siteUrl: string, src: string | null | undefined) {
  if (!src) return undefined;
  return src.startsWith("http") ? src : `${siteUrl}${src.startsWith("/") ? "" : "/"}${src}`;
}

/** Shorten to what Google shows (~160 chars), on a word boundary. */
export function clip(text: string | null | undefined, max = 160) {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t || undefined;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 80 ? cut.lastIndexOf(" ") : cut.length).replace(/[,.;:–-]+$/, "")}…`;
}

// One settings read per request, however many helpers ask for it.
const settingsFor = cache((locale: AppLocale) => getSiteSettings(locale));

export async function getSeoContext(locale: AppLocale) {
  const settings = await settingsFor(locale);
  const siteUrl = siteUrlFrom(settings);
  return {
    settings,
    siteUrl,
    siteName: settings.seoSiteName?.trim() || DEFAULT_SITE_NAME,
    englishEnabled: settings.englishEnabled !== false,
    indexable: await isIndexableHost(siteUrl),
  };
}

type PageSeo = {
  locale: AppLocale;
  /** Path after the locale, e.g. "/products/juvederm-voluma" ("" for the homepage). */
  path: string;
  title?: string | null;
  /** Use the title as-is, without "| Fillers Kosovo" (homepage). */
  absoluteTitle?: boolean;
  description?: string | null;
  image?: number | Media | string | null;
  /** Private pages (cart, checkout, account) stay out of Google everywhere. */
  noindex?: boolean;
  type?: "website" | "article";
};

/** Canonical address, sq/en alternates, share preview and robots for one page. */
export async function pageMetadata(p: PageSeo): Promise<Metadata> {
  const { settings, siteUrl, siteName, englishEnabled, indexable } = await getSeoContext(p.locale);
  const url = `${siteUrl}${localePath(p.locale, p.path)}`;
  const languages: Record<string, string> = { sq: `${siteUrl}${localePath("sq", p.path)}`, "x-default": `${siteUrl}${localePath("sq", p.path)}` };
  if (englishEnabled) languages.en = `${siteUrl}${localePath("en", p.path)}`;

  const imageSrc =
    typeof p.image === "string"
      ? p.image
      : p.image && typeof p.image === "object"
        ? p.image.sizes?.card?.url || p.image.url
        : null;
  const fallback = settings.seoImage && typeof settings.seoImage === "object" ? settings.seoImage.url : null;
  const logo = settings.logo && typeof settings.logo === "object" ? settings.logo.url : null;
  const image = absoluteUrl(siteUrl, imageSrc || fallback || logo);
  const description = clip(p.description) ?? clip(settings.seoDefaultDescription);
  const fullTitle = p.title ? (p.absoluteTitle ? p.title : `${p.title} | ${siteName}`) : siteName;

  return {
    ...(p.title ? { title: p.absoluteTitle ? { absolute: p.title } : p.title } : {}),
    description,
    alternates: { canonical: url, languages },
    openGraph: {
      type: p.type ?? "website",
      url,
      siteName,
      title: fullTitle,
      description,
      locale: OG_LOCALE[p.locale],
      ...(image ? { images: [{ url: image }] } : {}),
    },
    twitter: { card: image ? "summary_large_image" : "summary", title: fullTitle, description, ...(image ? { images: [image] } : {}) },
    robots: indexable && !p.noindex ? { index: true, follow: true } : { index: false, follow: !p.noindex },
  };
}

/** A `<script type="application/ld+json">` body, safe against `</script>` injection. */
export function jsonLd(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}

type StaticKey =
  | "catalog" | "brands" | "newArrivals" | "promotions" | "education" | "about" | "contact"
  | "account" | "register" | "checkout" | "cart" | "wishlist";

const PRIVATE: StaticKey[] = ["account", "register", "checkout", "cart", "wishlist"];

/** Metadata for a fixed page; title/description come from the dictionary (`seo.*`). */
export async function staticPageMetadata(locale: string, path: string, key: StaticKey): Promise<Metadata> {
  const appLocale = locale as AppLocale;
  const t = await getTranslations({ locale: appLocale, namespace: "seo" });
  const descKey = `${key}Description` as const;
  return pageMetadata({
    locale: appLocale,
    path,
    title: t(`${key}Title`),
    description: t.has(descKey) ? t(descKey) : undefined,
    noindex: PRIVATE.includes(key),
  });
}
