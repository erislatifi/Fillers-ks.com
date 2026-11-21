"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import type { Product } from "@/payload-types";
import { MediaFrame, VialGlyph, DeviceGlyph, hueFromSlug } from "@/components/media";
import { ProductImage, productImageUrl } from "@/components/ProductImage";
import { HeartIcon, BagIcon } from "@/components/icons";
import { Badge } from "@/components/Badge";
import { useCart } from "@/contexts/CartContext";

type Props = {
  product: Product;
  className?: string;
  /** Smaller card for dense grids (the shop). */
  compact?: boolean;
};

export function ProductCard({ product, className = "w-[240px] sm:w-[268px] shrink-0", compact = false }: Props) {
  const t = useTranslations("bestSellers");
  const ts = useTranslations("stock");
  const outOfStock = product.stockStatus === "out_of_stock";
  const onSale = !product.quoteOnly && !!product.compareAtPrice && product.compareAtPrice > (product.price ?? 0);
  const { addItem } = useCart();
  const brandName = typeof product.brand === "object" ? product.brand.name : "";
  const categorySlug = typeof product.category === "object" ? product.category.slug : "";
  const Glyph = categorySlug === "lasers-devices" ? DeviceGlyph : VialGlyph;
  const image = product.images?.[0];

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    if (product.quoteOnly || outOfStock) return;
    addItem({
      slug: product.slug,
      name: product.name,
      brandName,
      price: product.price ?? 0,
      image: productImageUrl(image),
      size: product.size ?? undefined,
    });
  };

  return (
    <Link
      href={`/products/${product.slug}`}
      className={`group block ${className}`}
    >
      <div className="relative">
        <MediaFrame hue={hueFromSlug(product.slug)} className={compact ? "aspect-square rounded-xl border border-line" : "aspect-[4/5] rounded-2xl border border-line"}>
          {image ? (
            <ProductImage
              media={image}
              sizes={compact ? "(min-width: 1280px) 18vw, (min-width: 640px) 30vw, 50vw" : "(min-width: 640px) 268px, 240px"}
              className="transition-transform duration-500 group-hover:scale-[1.04]"
            />
          ) : (
            <Glyph className={`absolute inset-0 h-full w-full ${compact ? "p-7" : "p-10"} text-ink/60 transition-transform duration-500 group-hover:scale-[1.04]`} />
          )}

          <div className="absolute top-3 left-3 flex flex-col gap-1.5">
            {product.bestSeller && <Badge variant="dark">{t("badge")}</Badge>}
            {product.newArrival && <Badge variant="accent">{t("newBadge")}</Badge>}
            {onSale && <Badge variant="accent">−{Math.round((1 - (product.price ?? 0) / product.compareAtPrice!) * 100)}%</Badge>}
            {(outOfStock || product.stockStatus === "preorder") && (
              <Badge variant="dark">{ts(product.stockStatus!)}</Badge>
            )}
          </div>

          <button
            aria-label="Add to wishlist"
            onClick={(e) => e.preventDefault()}
            className="absolute top-3 right-3 h-8 w-8 rounded-full bg-paper/85 backdrop-blur-sm flex items-center justify-center opacity-0 translate-y-1 transition-all duration-300 group-hover:opacity-100 group-hover:translate-y-0 hover:text-accent-deep"
          >
            <HeartIcon className="h-4 w-4" />
          </button>

          <div className="absolute inset-x-3 bottom-3 opacity-0 translate-y-2 transition-all duration-300 group-hover:opacity-100 group-hover:translate-y-0">
            <span className="flex items-center justify-center gap-2 rounded-full bg-paper/95 backdrop-blur-sm py-2.5 text-[12.5px] font-medium text-ink shadow-sm">
              {t("quickView")}
            </span>
          </div>
        </MediaFrame>

        {!product.quoteOnly && !outOfStock && (
          <button
            aria-label="Add to cart"
            onClick={handleAddToCart}
            className={`absolute ${compact ? "-bottom-3.5 right-3 h-9 w-9" : "-bottom-4 right-4 h-11 w-11"} rounded-full bg-ink text-paper flex items-center justify-center shadow-lg transition-transform duration-300 group-hover:scale-105 group-hover:bg-accent-deep`}
          >
            <BagIcon className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className={compact ? "mt-4 px-0.5" : "mt-6 px-0.5"}>
        <p className="text-[11px] uppercase tracking-wider text-accent-deep font-medium">
          {brandName}
        </p>
        <h3 className={`mt-1 font-medium text-ink ${compact ? "text-[13.5px] leading-snug line-clamp-2" : "text-[15px]"}`}>{product.name}</h3>
        <p className="mt-0.5 text-[12.5px] text-ink-faint">{product.size}</p>
        <p className={`font-display text-ink ${compact ? "mt-1 text-[14px]" : "mt-2 text-[15px]"}`}>
          {product.quoteOnly ? t("requestQuote") : `€${(product.price ?? 0).toFixed(2)}`}
          {onSale && (
            <span className="ml-2 text-[13px] text-ink-faint line-through">€{product.compareAtPrice!.toFixed(2)}</span>
          )}
        </p>
      </div>
    </Link>
  );
}
