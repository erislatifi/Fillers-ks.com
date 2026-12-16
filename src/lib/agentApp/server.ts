import { headers } from "next/headers";
import type { Payload } from "payload";
import { AGENT_VISIBLE, getPayloadClient, isAgentCatalogProduct } from "@/lib/payload";
import { logoUrl } from "@/components/media";
import { productImageUrl } from "@/components/ProductImage";
import { checkoutChoices, paymentsFor, type DeliveryMethod } from "@/lib/checkout";
import type { Customer, Media, Product, User } from "@/payload-types";
import type { AgentBootstrap, AgentClinic, AgentOrderSummary, AgentVisit } from "./types";

/** The logged-in sales agent (Payload `users` with the agent role), or null. */
export async function getAgent(): Promise<{ payload: Payload; agent: User } | { payload: Payload; agent: null }> {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: await headers() });
  const u = user as (User & { collection?: string }) | null;
  if (u?.collection === "users" && u.roles?.includes("agent")) return { payload, agent: u };
  return { payload, agent: null };
}

// Uncropped product photo (the tablet shows it whole, like the website).
const imageUrl = (m: number | Media | null | undefined) => productImageUrl(m);

export const toClinic = (c: Customer, agentId?: number): AgentClinic => ({
  id: c.id,
  clinicName: c.clinicName,
  fullName: c.fullName,
  phone: c.phone,
  email: c.email?.endsWith(NO_EMAIL_DOMAIN) ? null : c.email,
  city: c.city ?? null,
  address: c.address ?? null,
  agentName: c.agent && typeof c.agent === "object" ? c.agent.fullName || c.agent.email : null,
  mine: agentId !== undefined && (typeof c.agent === "object" && c.agent ? c.agent.id : c.agent) === agentId,
});

type PriceFields = Pick<Product, "price" | "quoteOnly" | "agentPrice">;

/** The tablet's catalogue price: "Çmimi në katalogun e agjentëve" if set, else the website price (null = no price). */
export function agentListPrice(p: PriceFields): number | null {
  if (typeof p.agentPrice === "number" && p.agentPrice > 0) return p.agentPrice;
  return p.quoteOnly ? null : p.price ?? 0;
}

/** Price of one piece: the one set on the product, else the box price ÷ pieces in the box. */
export function piecePriceOf(p: Pick<Product, "sellByPiece" | "piecesPerBox" | "piecePrice"> & PriceFields): number | null {
  if (!p.sellByPiece || !p.piecesPerBox || p.piecesPerBox <= 1) return null;
  if (typeof p.piecePrice === "number" && p.piecePrice > 0) return p.piecePrice;
  const box = agentListPrice(p);
  if (!box) return null;
  return Math.round((box / p.piecesPerBox) * 100) / 100;
}

/** Clinics created on the tablet without an email get a placeholder login on this domain. */
export const NO_EMAIL_DOMAIN = "@pa-email.fillers-ks.com";

/** Everything the tablet keeps offline: catalogue, the agent's clinics, history, visits. */
export async function buildBootstrap(payload: Payload, agent: User): Promise<AgentBootstrap> {
  const since = new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString();
  const [settings, brands, categories, products, clinics, orders, visits] = await Promise.all([
    payload.findGlobal({ slug: "site-settings", depth: 0 }),
    // All of them; hidden ones are kept below only when an agents-only product uses them.
    payload.find({ collection: "brands", limit: 300, depth: 1, locale: "sq", sort: "name" }),
    payload.find({ collection: "categories", limit: 100, depth: 0, locale: "sq", sort: "_order" }),
    payload.find({ collection: "products", where: AGENT_VISIBLE, limit: 1000, depth: 1, locale: "sq", sort: "_order" }),
    // Every clinic, whoever registered it — a clinic is registered once and all agents use it.
    payload.find({ collection: "customers", limit: 3000, depth: 1, sort: "clinicName", select: { clinicName: true, fullName: true, phone: true, email: true, city: true, address: true, agent: true }, populate: { users: { fullName: true, email: true } } }),
    payload.find({ collection: "orders", where: { agent: { equals: agent.id } }, limit: 300, depth: 0, sort: "-createdAt" }),
    payload.find({
      collection: "visits",
      where: { and: [{ agent: { equals: agent.id } }, { or: [{ scheduledAt: { greater_than: since } }, { status: { in: ["planned", "in_progress"] } }] }] },
      limit: 500,
      depth: 0,
      sort: "scheduledAt",
    }),
  ]);
  const choices = checkoutChoices(settings.checkoutOptions);
  const tabletProducts = products.docs.filter((p: Product) => isAgentCatalogProduct(p));
  const usedBrands = new Set(tabletProducts.map((p) => (typeof p.brand === "object" && p.brand ? p.brand.id : p.brand)));
  const usedCategories = new Set(tabletProducts.map((p) => (typeof p.category === "object" && p.category ? p.category.id : p.category)));
  const tabletBrands = brands.docs.filter((b) => b.visible !== false || usedBrands.has(b.id));
  const tabletCategories = categories.docs.filter((c) => c.visible !== false || usedCategories.has(c.id));
  const rel = (v: unknown) => (v && typeof v === "object" && "id" in v ? Number((v as { id: unknown }).id) : typeof v === "number" ? v : null);

  return {
    agent: {
      id: agent.id,
      name: agent.fullName || agent.email,
      email: agent.email,
      maxDiscountPercent: agent.maxDiscountPercent ?? 0,
    },
    checkout: {
      deliveries: choices.deliveries,
      payments: Object.fromEntries((Object.keys(paymentsFor) as DeliveryMethod[]).map((d) => [d, choices.payments(d)])) as AgentBootstrap["checkout"]["payments"],
    },
    brands: tabletBrands.map((b) => ({
      slug: b.slug,
      name: b.name,
      logo: logoUrl(b.logo),
      tagline: b.tagline ?? "",
      description: b.description ?? "",
      origin: b.origin ?? "",
      type: b.type ?? "injectable",
    })),
    categories: tabletCategories.map((c) => ({ slug: c.slug, name: c.name })),
    products: tabletProducts.map((p: Product) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      brandSlug: typeof p.brand === "object" && p.brand ? p.brand.slug : "",
      brandName: typeof p.brand === "object" && p.brand ? p.brand.name : "",
      categorySlug: typeof p.category === "object" && p.category ? p.category.slug : "",
      size: p.size ?? null,
      sku: p.sku ?? null,
      price: agentListPrice(p) ?? 0,
      // The struck-through old price only makes sense next to the website price.
      compareAtPrice: !(p.agentPrice && p.agentPrice > 0) && p.compareAtPrice && p.compareAtPrice > (p.price ?? 0) ? p.compareAtPrice : null,
      quoteOnly: agentListPrice(p) === null,
      stockStatus: p.stockStatus ?? "in_stock",
      description: p.description ?? "",
      images: (p.images ?? []).map(imageUrl).filter((u): u is string => Boolean(u)),
      bestSeller: Boolean(p.bestSeller),
      newArrival: Boolean(p.newArrival),
      agentOnly: Boolean(p.agentOnly),
      sellByPiece: Boolean(p.sellByPiece && p.piecesPerBox && p.piecesPerBox > 1),
      piecesPerBox: p.sellByPiece ? p.piecesPerBox ?? null : null,
      piecePrice: p.sellByPiece ? piecePriceOf(p) : null,
    })),
    clinics: clinics.docs.map((c) => toClinic(c as Customer, agent.id)),
    orders: orders.docs.map(
      (o): AgentOrderSummary => ({
        id: o.id,
        orderNumber: o.orderNumber ?? String(o.id),
        createdAt: o.createdAt,
        status: o.status ?? "pending",
        total: o.total ?? o.subtotal ?? 0,
        customerId: rel(o.customer),
        clinicName: o.clinicName,
        items: (o.items ?? []).map((i) => ({ productId: rel(i.product), name: i.name, quantity: i.quantity, price: i.price, unit: i.unit === "piece" ? "piece" : "box" })),
      }),
    ),
    visits: visits.docs.map(
      (v): AgentVisit => ({
        id: v.id,
        clientId: v.clientId ?? `server-${v.id}`,
        customerId: rel(v.customer),
        clinicName: v.clinicName,
        scheduledAt: v.scheduledAt ?? null,
        status: (v.status ?? "planned") as AgentVisit["status"],
        checkInAt: v.checkInAt ?? null,
        checkOutAt: v.checkOutAt ?? null,
        notes: v.notes ?? null,
        interest: (v.interest ?? null) as AgentVisit["interest"],
        nextVisitAt: v.nextVisitAt ?? null,
      }),
    ),
    generatedAt: new Date().toISOString(),
  };
}
