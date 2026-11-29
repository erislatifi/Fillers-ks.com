import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/Button";
import { AddToCartButton } from "@/components/AddToCartButton";
import { ProductCard } from "@/components/ProductCard";
import { Rail } from "@/components/Rail";
import { MediaFrame, VialGlyph, DeviceGlyph, mediaUrl, hueFromSlug } from "@/components/media";
import { ProductGallery } from "@/components/ProductGallery";
import { productImageUrl } from "@/components/ProductImage";
import { ArrowRightIcon, ShieldCheckIcon, TruckIcon } from "@/components/icons";
import { Badge } from "@/components/Badge";
import { getProductBySlug, getProductsByBrand } from "@/lib/payload";
import type { AppLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import { BreadcrumbJsonLd, ProductJsonLd } from "@/components/SeoJsonLd";
import { RichText } from "@payloadcms/richtext-lexical/react";

/** True when a rich text field holds any real text or an image (an empty editor still has an empty paragraph). */
function hasRichText(value: unknown): boolean {
  const walk = (node: unknown): boolean => {
    if (!node || typeof node !== "object") return false;
    const n = node as { type?: string; text?: string; children?: unknown[] };
    if (n.type === "upload") return true;
    if (typeof n.text === "string" && n.text.trim()) return true;
    return (n.children ?? []).some(walk);
  };
  return walk((value as { root?: unknown } | null)?.root);
}

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const appLocale = locale as AppLocale;
  const product = await getProductBySlug(slug, appLocale);
  if (!product) return {};
  const t = await getTranslations({ locale: appLocale, namespace: "seo" });
  const brandName = typeof product.brand === "object" && product.brand ? product.brand.name : "";
  const vars = { name: product.name, brand: brandName || "Fillers Kosovo" };
  return pageMetadata({
    locale: appLocale,
    path: `/products/${product.slug}`,
    title: product.seo?.title || (brandName && !product.name.toLowerCase().includes(brandName.toLowerCase()) ? t("productTitle", vars) : product.name),
    // Keyword-rich lead sentence, then the product's own text (clipped to ~160 chars).
    description: product.seo?.description || t("productDescription", { ...vars, details: product.description ?? "" }).trim(),
    image: product.images?.[0],
  });
}

export default async function ProductPage({ params }: Props) {
  const { locale, slug } = await params;
  const appLocale = locale as AppLocale;
  const product = await getProductBySlug(slug, appLocale);
  if (!product) notFound();

  const brand = typeof product.brand === "object" ? product.brand : null;
  const category = typeof product.category === "object" ? product.category : null;
  const t = await getTranslations("bestSellers");
  const tp = await getTranslations("productPage");
  const ts = await getTranslations("stock");
  const onSale = !product.quoteOnly && !!product.compareAtPrice && product.compareAtPrice > (product.price ?? 0);
  const Glyph = category?.slug === "lasers-devices" ? DeviceGlyph : VialGlyph;
  const images = (product.images ?? []).filter((img) => productImageUrl(img));

  const related = brand ? await getProductsByBrand(brand.id, appLocale) : [];
  const specs = (product.specs ?? []).filter((s) => s.label?.trim() && s.value?.trim());
  const hasDetails = hasRichText(product.details);
  const relatedFiltered = related.filter((p) => p.slug !== product.slug).slice(0, 6);

  return (
    <>
      <ProductJsonLd locale={appLocale} product={product} />
      <BreadcrumbJsonLd
        locale={appLocale}
        items={[
          ...(brand ? [{ name: brand.name, path: `/brands/${brand.slug}` }] : []),
          { name: product.name, path: `/products/${product.slug}` },
        ]}
      />
      <section className="bg-paper py-14 sm:py-20">
        <div className="mx-auto max-w-[1400px] px-6 lg:px-10">
          <div className="flex items-center gap-2 text-[13px] text-ink-faint mb-8">
            {brand && (
              <>
                <Link href={`/brands/${brand.slug}`} className="hover:text-accent-deep transition-colors">
                  {brand.name}
                </Link>
                <span>/</span>
              </>
            )}
            <span className="text-ink">{product.name}</span>
          </div>

          <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-12">
            <ProductGallery
              images={images.map((img) => ({
                src: productImageUrl(img)!,
                alt: (typeof img === "object" && img.alt) || product.name,
              }))}
              empty={
                <MediaFrame hue={hueFromSlug(product.slug)} className="absolute inset-0">
                  <Glyph className="absolute inset-0 h-full w-full p-16 text-ink/55" />
                </MediaFrame>
              }
              overlay={
                <>
                  {product.bestSeller && (
                    <Badge variant="dark" className="absolute top-4 left-4">
                      {t("badge")}
                    </Badge>
                  )}
                  {product.newArrival && (
                    <Badge variant="accent" className="absolute top-4 right-4">
                      {t("newBadge")}
                    </Badge>
                  )}
                </>
              }
            />

            <div>
              {brand && (
                <p className="text-[12px] uppercase tracking-widest text-accent-deep font-medium">
                  {brand.name}
                </p>
              )}
              <h1 className="mt-2 font-display text-3xl sm:text-4xl text-ink text-balance">
                {product.name}
              </h1>
              {product.size && <p className="mt-2 text-[14px] text-ink-faint">{product.size}</p>}

              <p className="mt-6 font-display text-2xl text-ink">
                {product.quoteOnly ? t("requestQuote") : `€${(product.price ?? 0).toFixed(2)}`}
                {onSale && (
                  <span className="ml-3 text-[17px] text-ink-faint line-through">€{product.compareAtPrice!.toFixed(2)}</span>
                )}
              </p>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
                <span
                  className={
                    product.stockStatus === "out_of_stock"
                      ? "text-red-700"
                      : product.stockStatus === "low_stock" || product.stockStatus === "preorder"
                        ? "text-amber-700"
                        : "text-emerald-700"
                  }
                >
                  ● {ts(product.stockStatus ?? "in_stock")}
                </span>
                {product.sku && (
                  <span className="text-ink-faint">
                    {ts("sku")}: {product.sku}
                  </span>
                )}
              </p>

              <p className="mt-6 whitespace-pre-line text-[15px] leading-relaxed text-ink-soft">{product.description}</p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                {product.stockStatus === "out_of_stock" && !product.quoteOnly ? (
                  <span className="inline-flex items-center rounded-full border border-line px-6 py-4 text-[15px] text-ink-faint">
                    {ts("outOfStockButton")}
                  </span>
                ) : product.quoteOnly ? (
                  <Button href={`/contact?product=${encodeURIComponent(product.name)}`} size="lg">
                    {t("requestQuote")}
                    <ArrowRightIcon className="h-4 w-4" />
                  </Button>
                ) : (
                  <AddToCartButton
                    slug={product.slug}
                    name={product.name}
                    brandName={brand?.name ?? ""}
                    price={product.price ?? 0}
                    image={images[0] ? productImageUrl(images[0]) : null}
                    size={product.size ?? undefined}
                  />
                )}
                {category && (
                  <Button href={`/category/${category.slug}`} variant="secondary" size="lg">
                    {category.name}
                  </Button>
                )}
              </div>

              <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-ink-faint">
                <TruckIcon className="h-4 w-4 text-accent-deep" />
                {tp("deliveryEstimate")}
              </p>

              <div className="mt-10 rounded-2xl border border-line bg-mist p-5 flex items-start gap-3">
                <ShieldCheckIcon className="h-5 w-5 text-accent-deep shrink-0 mt-0.5" />
                <p className="text-[13px] leading-relaxed text-ink-soft">{tp("professionalNotice")}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {(hasDetails || specs.length > 0) && (
        <section className="border-t border-line bg-paper py-14 sm:py-16">
          <div className="mx-auto grid max-w-[1400px] gap-12 px-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-10">
            {hasDetails ? (
              <div>
                <h2 className="mb-6 font-display text-2xl text-ink sm:text-3xl">{tp("detailsTitle")}</h2>
                <div className="prose-fk max-w-2xl">
                  <RichText data={product.details!} />
                </div>
              </div>
            ) : (
              <div />
            )}
            {specs.length > 0 && (
              <div>
                <h2 className="mb-6 font-display text-2xl text-ink sm:text-3xl">{tp("specsTitle")}</h2>
                <dl className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
                  {specs.map((s, i) => (
                    <div key={s.id ?? i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 px-5 py-3.5 text-[14px] odd:bg-mist/60">
                      <dt className="font-medium text-ink">{s.label}</dt>
                      <dd className="text-ink-soft">{s.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </section>
      )}

      {relatedFiltered.length > 0 && (
        <section className="bg-mist py-16 sm:py-20">
          <div className="mx-auto max-w-[1400px] px-6 lg:px-10">
            <h2 className="font-display text-2xl sm:text-3xl text-ink mb-10">
              {tp("moreFrom", { brand: brand?.name ?? "" })}
            </h2>
            <Rail>
              {relatedFiltered.map((p) => (
                <ProductCard key={p.slug} product={p} />
              ))}
            </Rail>
          </div>
        </section>
      )}
    </>
  );
}
