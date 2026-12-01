import { headers } from "next/headers";
import { generateNKeysBetween } from "payload/shared";
import { getPayloadClient } from "@/lib/payload";
import { hasStaffRole } from "@/access/isAdmin";
import type { Product } from "@/payload-types";

// Katalogu → Produktet → "Rendit sipas brendit": groups the products by brand (A→Z, products
// without a brand last) and keeps each brand's current order inside the group. It rewrites the
// drag-and-drop order (`_order`), so the admin list and the shop show the same order and the
// products can still be dragged afterwards. Staff only.
export async function POST() {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: await headers() });
  if (!hasStaffRole(user as { collection?: string; roles?: string[] } | null)) {
    return Response.json({ error: "Vetëm stafi mund t’i rendisë produktet." }, { status: 403 });
  }

  const { docs } = await payload.find({
    collection: "products",
    sort: "_order",
    depth: 1,
    limit: 5000,
    pagination: false,
  });

  const brandName = (p: Product) =>
    p.brand && typeof p.brand === "object" ? (p.brand.name ?? "") : "";
  const sorted = docs
    .map((p, i) => ({ p, i, brand: brandName(p) }))
    .sort((a, b) => {
      if (!a.brand !== !b.brand) return a.brand ? -1 : 1;
      return a.brand.localeCompare(b.brand, "sq", { sensitivity: "base" }) || a.i - b.i;
    });

  const keys = generateNKeysBetween(null, null, sorted.length);
  // Straight to the database: only the position changes, so no hooks or new versions.
  for (const [n, { p }] of sorted.entries()) {
    await payload.db.updateOne({ collection: "products", id: p.id, data: { _order: keys[n] } });
  }

  return Response.json({ ok: true, count: sorted.length, brands: new Set(sorted.map((s) => s.brand || "—")).size });
}
