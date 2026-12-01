import type { Brand, Product } from "@/payload-types";
import { getSeoContext, absoluteUrl, clip, jsonLd } from "@/lib/seo";
import { localePath, type AppLocale } from "@/i18n/routing";

// Structured data (schema.org) — tells Google who the business is and what each product
// is, so searches for "Fillers Kosovo" or a product name can show the brand panel,
// price and stock. Validate at https://search.google.com/test/rich-results.

function Script({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(data)} />;
}

/** Organization + WebSite, on every page (root layout). */
export async function OrganizationJsonLd({ locale }: { locale: AppLocale }) {
  const { settings, siteUrl, siteName } = await getSeoContext(locale);
  const logo = settings.logo && typeof settings.logo === "object" ? absoluteUrl(siteUrl, settings.logo.url) : undefined;
  const sameAs = (settings.socialLinks ?? []).map((l) => l.url).filter((u): u is string => !!u);
  const org = {
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: siteName,
    alternateName: ["Fillers KS", "Fillers-ks", "fillers-ks.com", "Alp Estetik"],
    legalName: settings.legalName || "Alp Estetik SHPK",
    url: siteUrl,
    ...(logo ? { logo } : {}),
    ...(settings.contactEmail ? { email: settings.contactEmail } : {}),
    ...(settings.contactPhone ? { telephone: settings.contactPhone } : {}),
    ...(settings.address
      ? { address: { "@type": "PostalAddress", streetAddress: settings.address, addressCountry: "XK" } }
      : {}),
    areaServed: [
      { "@type": "Country", name: "Kosovo" },
      { "@type": "Country", name: "Albania" },
    ],
    ...(sameAs.length ? { sameAs } : {}),
  };
  const site = {
    "@type": "WebSite",
    "@id": `${siteUrl}/#website`,
    name: siteName,
    alternateName: ["Fillers KS", "fillers-ks.com"],
    url: `${siteUrl}${localePath(locale)}`,
    inLanguage: locale,
    publisher: { "@id": `${siteUrl}/#organization` },
  };
  return <Script data={{ "@context": "https://schema.org", "@graph": [org, site] }} />;
}

type Crumb = { name: string; path: string };

export async function BreadcrumbJsonLd({ locale, items }: { locale: AppLocale; items: Crumb[] }) {
  const { siteUrl, siteName } = await getSeoContext(locale);
  const all = [{ name: siteName, path: "" }, ...items];
  return (
    <Script
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: all.map((c, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: c.name,
          item: `${siteUrl}${localePath(locale, c.path)}`,
        })),
      }}
    />
  );
}

const AVAILABILITY: Record<string, string> = {
  in_stock: "https://schema.org/InStock",
  low_stock: "https://schema.org/LimitedAvailability",
  out_of_stock: "https://schema.org/OutOfStock",
  preorder: "https://schema.org/PreOrder",
};

export async function ProductJsonLd({ locale, product }: { locale: AppLocale; product: Product }) {
  const { siteUrl } = await getSeoContext(locale);
  const brand = typeof product.brand === "object" ? (product.brand as Brand | null) : null;
  const category = typeof product.category === "object" && product.category ? product.category.name : undefined;
  const images = (product.images ?? [])
    .map((m) => (typeof m === "object" && m ? absoluteUrl(siteUrl, m.url) : undefined))
    .filter((u): u is string => !!u);
  const url = `${siteUrl}${localePath(locale, `/products/${product.slug}`)}`;
  const hasPrice = !product.quoteOnly && (product.price ?? 0) > 0;

  return (
    <Script
      data={{
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        url,
        description: clip(product.description, 500),
        ...(images.length ? { image: images } : {}),
        ...(product.sku ? { sku: product.sku } : {}),
        ...(brand ? { brand: { "@type": "Brand", name: brand.name } } : {}),
        ...(category ? { category } : {}),
        ...(hasPrice
          ? {
              offers: {
                "@type": "Offer",
                url,
                priceCurrency: "EUR",
                price: product.price,
                availability: AVAILABILITY[product.stockStatus ?? "in_stock"] ?? AVAILABILITY.in_stock,
                itemCondition: "https://schema.org/NewCondition",
                seller: { "@id": `${siteUrl}/#organization` },
              },
            }
          : {}),
      }}
    />
  );
}
