import Image from "next/image";
import type { Media } from "@/payload-types";

/**
 * The best uncropped source for a product photo: the "product" size (fits inside 1400×1400,
 * never cropped, never enlarged) for new uploads, otherwise the original file. The older
 * "card"/"thumbnail" sizes are cropped and cut products off — don't use them for products.
 */
export function productImageUrl(media: number | Media | null | undefined): string | null {
  if (!media || typeof media !== "object") return null;
  return media.sizes?.product?.url || media.url || null;
}

/**
 * A product photo that always looks the same whatever was uploaded: shown whole (never
 * cropped) on a white square-ish frame with breathing room, and resized by Next.js to the
 * size actually needed — a 5 MB upload doesn't slow the page, a small one isn't cut.
 * Place inside a relatively-positioned frame (e.g. MediaFrame).
 */
export function ProductImage({
  media,
  sizes = "(min-width: 1024px) 25vw, 50vw",
  priority = false,
  padding = "8%",
  className = "",
}: {
  media: number | Media | null | undefined;
  sizes?: string;
  priority?: boolean;
  padding?: string;
  className?: string;
}) {
  const src = productImageUrl(media);
  if (!src) return null;
  const alt = typeof media === "object" && media ? media.alt || "" : "";
  return (
    <span className="absolute inset-0 bg-white" style={{ padding }}>
      <span className="relative block h-full w-full">
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          draggable={false}
          className={`object-contain ${className}`}
        />
      </span>
    </span>
  );
}
