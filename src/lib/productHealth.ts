// "Is this product ready?" checks shown in the admin: the SEO dot in the product list and
// the checklist in the product's sidebar. Pure functions — used by client components.

export type ProductLike = {
  name?: string | null;
  description?: string | null;
  images?: unknown[] | null;
  price?: number | null;
  quoteOnly?: boolean | null;
  sku?: string | null;
  seo?: { title?: string | null; description?: string | null } | null;
};

export type Check = { ok: boolean; label: string; tip?: string };

const len = (s?: string | null) => (s ?? "").trim().length;

export function seoChecks(p: ProductLike): Check[] {
  // Empty SEO fields are fine when the page can build good ones itself (src/lib/seo.ts uses
  // the product name and the start of the description).
  const customTitle = len(p.seo?.title);
  const titleOk = customTitle ? customTitle >= 25 && customTitle <= 65 : len(p.name) >= 15;
  const customDesc = len(p.seo?.description);
  const descOk = customDesc ? customDesc >= 120 && customDesc <= 170 : len(p.description) >= 120;
  return [
    { ok: (p.images?.length ?? 0) > 0, label: "Ka foto", tip: "Google dhe klientët duan foto — ngarko të paktën një." },
    { ok: (p.images?.length ?? 0) > 1, label: "Ka më shumë se një foto", tip: "Shto foto nga anë të ndryshme ose të paketimit." },
    { ok: len(p.description) >= 120, label: "Përshkrim i mjaftueshëm (120+ shkronja)", tip: `Tani: ${len(p.description)} shkronja.` },
    {
      ok: titleOk,
      label: "Titulli në Google",
      tip: customTitle ? `Tani: ${customTitle} shkronja — duhet 25–65.` : "Emri është shumë i shkurtër; shkruaj SEO → Titulli në Google (25–65 shkronja).",
    },
    {
      ok: descOk,
      label: "Përshkrimi në Google",
      tip: customDesc ? `Tani: ${customDesc} shkronja — duhet 120–170.` : "Shkruaj përshkrimin e produktit (120+ shkronja) ose SEO → Përshkrimi në Google.",
    },
    { ok: Boolean(p.quoteOnly) || (p.price ?? 0) > 0, label: "Ka çmim (ose “Vetëm me ofertë”)", tip: "Pa çmim produkti s'mund të porositet." },
    { ok: len(p.sku) > 0, label: "Ka kod (SKU)", tip: "Ndihmon në porosi, fatura dhe kërkim." },
  ];
}

export function seoLevel(checks: Check[]): { score: number; level: "good" | "ok" | "bad" } {
  const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
  return { score, level: score >= 80 ? "good" : score >= 50 ? "ok" : "bad" };
}

export const LEVEL_COLOR = { good: "#16a34a", ok: "#f59e0b", bad: "#dc2626" } as const;

/** Stock status that follows the quantity (when the quantity is tracked). */
export function statusForQuantity(quantity: number, lowThreshold: number | null | undefined) {
  if (quantity <= 0) return "out_of_stock" as const;
  if (quantity <= (lowThreshold ?? 5)) return "low_stock" as const;
  return "in_stock" as const;
}
