import type { Payload } from "payload";
import type { ImportLine } from "../wordpress/importer";
import { NORDIC_PHOTOS } from "./nordicPhotos";

const MIME: Record<string, string> = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" };

/** Reuses a Nordic photo already uploaded for this product, else downloads and uploads it. */
async function upload(payload: Payload, slug: string, src: string, index: number, alt: string): Promise<number | null> {
  const prefix = `nordic-${slug}-${index}`;
  const existing = await payload.find({ collection: "media", where: { filename: { like: prefix } }, limit: 1, depth: 0 });
  if (existing.docs[0]) return existing.docs[0].id;
  const res = await fetch(src, { headers: { "User-Agent": "FillersKosovo/1.0 (product photos from supplier)" }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) return null;
  const data = Buffer.from(await res.arrayBuffer());
  const ext = (src.split(".").pop() ?? "webp").toLowerCase();
  const header = res.headers.get("content-type")?.split(";")[0].trim() ?? "";
  const mimetype = header.startsWith("image/") ? header : MIME[ext];
  if (!mimetype || data.length < 500) return null;
  const media = await payload.create({
    collection: "media",
    data: { alt },
    file: { data, mimetype, name: `${prefix}.${ext in MIME ? ext : "webp"}`, size: data.length },
  });
  return media.id;
}

/**
 * Replaces the photos of the given products with their Nordic MS photos. The old photos stay
 * in Media (only the product's list of photos changes), so a product can be switched back.
 */
export async function applyNordicPhotos(payload: Payload, slugs: string[]): Promise<ImportLine[]> {
  const lines: ImportLine[] = [];
  for (const slug of slugs) {
    const map = NORDIC_PHOTOS[slug];
    const found = await payload.find({ collection: "products", where: { slug: { equals: slug } }, limit: 1, depth: 0 });
    const product = found.docs[0];
    if (!map || !product) {
      lines.push({ name: slug, status: "error", note: "produkti ose fotoja s'u gjet" });
      continue;
    }
    try {
      const ids: number[] = [];
      for (const [i, src] of map.images.entries()) {
        const id = await upload(payload, slug, src, i + 1, product.name).catch(() => null);
        if (id) ids.push(id);
      }
      if (!ids.length) {
        lines.push({ name: product.name, status: "error", note: "fotoja s'u shkarkua nga Nordic" });
        continue;
      }
      await payload.update({ collection: "products", id: product.id, data: { images: ids } });
      lines.push({ name: product.name, status: "updated", note: `${ids.length} foto nga Nordic` });
    } catch (err) {
      lines.push({ name: product.name, status: "error", note: err instanceof Error ? err.message : String(err) });
    }
  }
  return lines;
}
