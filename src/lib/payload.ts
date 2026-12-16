import config from "@payload-config";
import { getPayload, type Payload, type Where } from "payload";
import type { AppLocale } from "@/i18n/routing";

// Anything unticked as "I dukshëm në faqe" in the admin never reaches the public site.
// A product is also hidden when its brand or category is hidden.
const SHOWN: Where = { visible: { not_equals: false } };
const RELS_SHOWN: Where[] = [{ "brand.visible": { not_equals: false } }, { "category.visible": { not_equals: false } }];
/**
 * Products in the agents' tablet catalogue: everything visible, plus every "Vetëm në katalogun e agjentëve"
 * product even when it — or its brand / category — is hidden from the website (the office hides them there).
 */
export const AGENT_VISIBLE: Where = {
  or: [{ and: [SHOWN, ...RELS_SHOWN] }, { agentOnly: { equals: true } }],
};
/** Products on the website: visible ones, minus the agents-only catalogue. */
export const VISIBLE: Where = {
  and: [SHOWN, ...RELS_SHOWN, { agentOnly: { not_equals: true } }],
};

const hiddenRel = (rel: unknown) => typeof rel === "object" && rel !== null && (rel as { visible?: boolean | null }).visible === false;

type Visibility = { visible?: boolean | null; agentOnly?: boolean | null; brand?: unknown; category?: unknown };

/** Same rule as AGENT_VISIBLE, for a product already loaded with depth ≥ 1 (tablet orders). */
export function isAgentCatalogProduct(p: Visibility) {
  return p.agentOnly === true || (p.visible !== false && !hiddenRel(p.brand) && !hiddenRel(p.category));
}

/** Same rule as VISIBLE (website), for a product already loaded with depth ≥ 1. */
export function isPublicProduct(p: Visibility) {
  return p.visible !== false && p.agentOnly !== true && !hiddenRel(p.brand) && !hiddenRel(p.category);
}

let payloadPromise: Promise<Payload> | null = null;

export function getPayloadClient(): Promise<Payload> {
  if (!payloadPromise) {
    payloadPromise = getPayload({ config });
  }
  return payloadPromise;
}

export async function getBrands(locale: AppLocale) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "brands",
    locale,
    where: SHOWN,
    limit: 100,
    depth: 1,
  });
  return result.docs;
}

export async function getCategories(locale: AppLocale) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "categories",
    locale,
    where: SHOWN,
    // Order set by drag and drop in Katalogu → Kategoritë.
    sort: "_order",
    limit: 50,
  });
  return result.docs;
}

export async function getCategoryProductCounts() {
  const payload = await getPayloadClient();
  const categories = await payload.find({
    collection: "categories",
    where: SHOWN,
    limit: 50,
  });
  const counts: Record<string, number> = {};
  await Promise.all(
    categories.docs.map(async (cat) => {
      const res = await payload.count({
        collection: "products",
        where: { and: [{ category: { equals: cat.id } }, VISIBLE] },
      });
      counts[cat.id] = res.totalDocs;
    }),
  );
  return counts;
}

export async function getProducts(locale: AppLocale) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "products",
    locale,
    where: VISIBLE,
    // Order set by drag and drop in Katalogu → Produktet.
    sort: "_order",
    limit: 200,
    depth: 2,
  });
  return result.docs;
}

export async function getTestimonials(locale: AppLocale) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "testimonials",
    locale,
    where: SHOWN,
    limit: 20,
  });
  return result.docs;
}

export async function getArticles(locale: AppLocale) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "articles",
    locale,
    where: SHOWN,
    limit: 20,
  });
  return result.docs;
}

export async function getPromotions(locale: AppLocale) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "promotions",
    locale,
    where: SHOWN,
    limit: 10,
  });
  return result.docs;
}

export async function getSiteSettings(locale: AppLocale) {
  const payload = await getPayloadClient();
  return payload.findGlobal({ slug: "site-settings", locale });
}

export async function getHomepage(locale: AppLocale) {
  const payload = await getPayloadClient();
  return payload.findGlobal({ slug: "homepage", locale });
}

export async function getBrandBySlug(slug: string, locale: AppLocale) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "brands",
    locale,
    where: { and: [{ slug: { equals: slug } }, SHOWN] },
    limit: 1,
    depth: 1,
  });
  return result.docs[0] ?? null;
}

export async function getProductBySlug(slug: string, locale: AppLocale) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "products",
    locale,
    where: { and: [{ slug: { equals: slug } }, VISIBLE] },
    limit: 1,
    depth: 2,
  });
  return result.docs[0] ?? null;
}

export async function getCategoryBySlug(slug: string, locale: AppLocale) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "categories",
    locale,
    where: { and: [{ slug: { equals: slug } }, SHOWN] },
    limit: 1,
  });
  return result.docs[0] ?? null;
}

export async function getArticleBySlug(slug: string, locale: AppLocale) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "articles",
    locale,
    where: { and: [{ slug: { equals: slug } }, SHOWN] },
    limit: 1,
  });
  return result.docs[0] ?? null;
}

export async function getProductsByBrand(brandId: number, locale: AppLocale) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "products",
    locale,
    where: { and: [{ brand: { equals: brandId } }, VISIBLE] },
    sort: "_order",
    limit: 100,
    depth: 2,
  });
  return result.docs;
}

export async function getProductsByCategory(categoryId: number, locale: AppLocale) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "products",
    locale,
    where: { and: [{ category: { equals: categoryId } }, VISIBLE] },
    sort: "_order",
    limit: 100,
    depth: 2,
  });
  return result.docs;
}
