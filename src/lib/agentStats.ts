import type { Payload, Where } from "payload";
import type { Order } from "@/payload-types";

// Numbers for an agent's dashboard: who buys, where, what, and how the commission stands.
// Every figure is for the agent's own orders; cancelled orders never count.

export const PERIODS = [
  { key: "month", label: "Ky muaj" },
  { key: "3m", label: "3 muajt e fundit" },
  { key: "year", label: "Këtë vit" },
  { key: "all", label: "Gjithë kohën" },
] as const;
export type PeriodKey = (typeof PERIODS)[number]["key"];

const TZ_OFFSET_HOURS = 1; // Kosovo (CET), as in the commission report.
const round2 = (n: number) => Math.round(n * 100) / 100;

export const isPeriod = (v: unknown): v is PeriodKey => PERIODS.some((p) => p.key === v);

/** Start of the period at local midnight, or null for "all time". */
function periodStart(period: PeriodKey, now = new Date()): Date | null {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  if (period === "month") return new Date(Date.UTC(y, m, 1, -TZ_OFFSET_HOURS));
  if (period === "3m") return new Date(Date.UTC(y, m - 2, 1, -TZ_OFFSET_HOURS));
  if (period === "year") return new Date(Date.UTC(y, 0, 1, -TZ_OFFSET_HOURS));
  return null;
}

const monthKey = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + TZ_OFFSET_HOURS * 3_600_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

export type Row = { name: string; sales: number; orders: number; extra?: string };

export type AgentStats = {
  totals: { orders: number; sales: number; commission: number; avgOrder: number; clinics: number };
  statusCounts: Record<string, number>;
  sources: { tablet: number; website: number };
  clinics: Row[];
  cities: Row[];
  products: (Row & { quantity: number })[];
  months: { key: string; sales: number; commission: number; paid: number }[];
  payments: {
    earned: number;
    paid: number;
    owed: number;
    recent: { month: string; amount: number; paidAt: string; note?: string | null }[];
  };
  recent: { id: number; orderNumber: string; clinic: string; city: string; date: string; status: string; sales: number }[];
};

/** Every order of the period, with its products — for the tablet's "Paneli" (all orders, not just the last 8). */
export type AgentOrderRow = {
  id: number;
  orderNumber: string;
  clinic: string;
  city: string;
  date: string;
  status: string;
  total: number;
  source: "tablet" | "website";
  items: { name: string; quantity: number; price: number }[];
};

export async function listAgentOrders(payload: Payload, agentId: number, period: PeriodKey): Promise<AgentOrderRow[]> {
  const start = periodStart(period);
  const where: Where = start
    ? { and: [{ agent: { equals: agentId } }, { createdAt: { greater_than_equal: start.toISOString() } }] }
    : { agent: { equals: agentId } };
  const { docs } = await payload.find({ collection: "orders", where, limit: 500, depth: 1, sort: "-createdAt" });
  return (docs as Order[]).map((o) => {
    const customer = o.customer && typeof o.customer === "object" ? o.customer : null;
    return {
      id: o.id,
      orderNumber: o.orderNumber ?? String(o.id),
      clinic: o.clinicName,
      city: (o.city || customer?.city || "").trim(),
      date: o.createdAt,
      status: o.status ?? "pending",
      total: o.total ?? o.subtotal ?? 0,
      source: o.source === "agent_tablet" ? "tablet" : "website",
      items: (o.items ?? []).map((i) => ({ name: i.name, quantity: i.quantity, price: i.price })),
    };
  });
}

function bump(map: Map<string, Row>, name: string, sales: number) {
  const row = map.get(name) ?? { name, sales: 0, orders: 0 };
  row.sales += sales;
  row.orders += 1;
  map.set(name, row);
  return row;
}

const sorted = <T extends { sales: number }>(rows: Iterable<T>, n: number) =>
  [...rows].map((r) => ({ ...r, sales: round2(r.sales) })).sort((a, b) => b.sales - a.sales).slice(0, n);

export async function buildAgentStats(payload: Payload, agentId: number, period: PeriodKey): Promise<AgentStats> {
  const settings = await payload.findGlobal({ slug: "site-settings", depth: 0 });
  const counted = new Set<string>(settings.commissionStatuses?.length ? settings.commissionStatuses : ["fulfilled"]);
  const start = periodStart(period);

  // All of the agent's orders (for payments and the 6-month trend), then the period's slice.
  const where: Where = { agent: { equals: agentId } };
  const { docs } = await payload.find({ collection: "orders", where, limit: 10000, depth: 1, sort: "-createdAt" });
  const all = docs as Order[];
  const inPeriod = all.filter((o) => !start || new Date(o.createdAt) >= start);
  const live = inPeriod.filter((o) => o.status !== "cancelled");

  const statusCounts: Record<string, number> = {};
  for (const o of inPeriod) statusCounts[o.status ?? "pending"] = (statusCounts[o.status ?? "pending"] ?? 0) + 1;

  const clinics = new Map<string, Row>();
  const cities = new Map<string, Row>();
  const products = new Map<string, Row & { quantity: number }>();
  let sales = 0;
  let commission = 0;
  const sources = { tablet: 0, website: 0 };
  const cityOf = (o: Order) => {
    const customer = o.customer && typeof o.customer === "object" ? o.customer : null;
    return (o.city || customer?.city || "").trim() || "Pa qytet";
  };

  for (const o of live) {
    const total = o.subtotal ?? 0;
    sales += total;
    if (counted.has(o.status ?? "pending")) commission += o.commissionTotal ?? 0;
    if (o.source === "agent_tablet") sources.tablet += 1;
    else sources.website += 1;
    const c = bump(clinics, o.clinicName, total);
    if (!c.extra || o.createdAt > c.extra) c.extra = o.createdAt; // last order date
    bump(cities, cityOf(o), total);
    for (const item of o.items) {
      const p = products.get(item.name) ?? { name: item.name, sales: 0, orders: 0, quantity: 0 };
      p.sales += item.price * item.quantity;
      p.quantity += item.quantity;
      p.orders += 1;
      products.set(item.name, p);
    }
  }

  // Payments: commission earned on counted orders (all time) vs payouts recorded by the office.
  const { docs: payouts } = await payload.find({
    collection: "commission-payouts",
    where: { agent: { equals: agentId } },
    limit: 1000,
    depth: 0,
    sort: "-paidAt",
  });
  const earned = all.filter((o) => counted.has(o.status ?? "pending")).reduce((s, o) => s + (o.commissionTotal ?? 0), 0);
  const paid = payouts.reduce((s, p) => s + (p.amount ?? 0), 0);

  // Last 6 months, oldest first.
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1));
    return { key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, sales: 0, commission: 0, paid: 0 };
  });
  const byMonth = new Map(months.map((m) => [m.key, m]));
  for (const o of all) {
    if (o.status === "cancelled") continue;
    const m = byMonth.get(monthKey(o.createdAt));
    if (!m) continue;
    m.sales += o.subtotal ?? 0;
    if (counted.has(o.status ?? "pending")) m.commission += o.commissionTotal ?? 0;
  }
  for (const p of payouts) {
    const m = byMonth.get(p.month);
    if (m) m.paid += p.amount ?? 0;
  }

  return {
    totals: {
      orders: live.length,
      sales: round2(sales),
      commission: round2(commission),
      avgOrder: live.length ? round2(sales / live.length) : 0,
      clinics: clinics.size,
    },
    statusCounts,
    sources,
    clinics: sorted(clinics.values(), 8),
    cities: sorted(cities.values(), 8),
    products: sorted(products.values(), 8),
    months: months.map((m) => ({ ...m, sales: round2(m.sales), commission: round2(m.commission), paid: round2(m.paid) })),
    payments: {
      earned: round2(earned),
      paid: round2(paid),
      owed: round2(Math.max(0, earned - paid)),
      recent: payouts.slice(0, 6).map((p) => ({ month: p.month, amount: p.amount, paidAt: p.paidAt, note: p.note })),
    },
    recent: inPeriod.slice(0, 8).map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber ?? String(o.id),
      clinic: o.clinicName,
      city: cityOf(o),
      date: o.createdAt,
      status: o.status ?? "pending",
      sales: o.subtotal ?? 0,
    })),
  };
}
