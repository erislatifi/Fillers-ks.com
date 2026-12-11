"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { SearchIcon } from "@/components/icons";
import type { AgentStats, AgentOrderRow } from "@/lib/agentStats";
import { eur, fmtDate } from "./store";

// The agent's own panel inside the tablet app: sales, commission, statuses, top clinics/products
// and every order of the period — so agents never need /admin. Last result is kept for offline use.

const PERIODS = ["month", "3m", "year", "all"] as const;
type Period = (typeof PERIODS)[number];
type PanelData = { period: Period; stats: AgentStats; orders: AgentOrderRow[]; generatedAt: string };

const STATUSES = ["pending", "confirmed", "ready", "fulfilled", "cancelled"] as const;
const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-900",
  confirmed: "bg-sky-100 text-sky-900",
  ready: "bg-violet-100 text-violet-900",
  fulfilled: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-mist text-ink-faint",
};

const cacheKey = (agentId: number, period: Period) => `fk-agent-panel-${agentId}-${period}`;
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ë/g, "e").replace(/ç/g, "c").toLowerCase();

export function PanelView({ agentId, online, children }: { agentId: number; online: boolean; children?: React.ReactNode }) {
  const t = useTranslations("agentApp.panel");
  const [period, setPeriod] = useState<Period>("month");
  const [data, setData] = useState<PanelData | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState<string>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const cached = localStorage.getItem(cacheKey(agentId, period));
      if (cached) setData(JSON.parse(cached));
      else setData(null);
    } catch {}
    if (!online) return;
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch(`/agjent/api/stats?periudha=${period}`, { credentials: "include", cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json()) as PanelData;
      setData(json);
      try {
        localStorage.setItem(cacheKey(agentId, period), JSON.stringify(json));
      } catch {}
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [agentId, period, online]);

  useEffect(() => {
    load();
  }, [load]);

  const orders = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    return (data?.orders ?? []).filter((o) => {
      if (status !== "all" && o.status !== status) return false;
      if (!words.length) return true;
      const hay = norm([o.orderNumber, o.clinic, o.city, ...o.items.map((i) => i.name)].join(" "));
      return words.every((w) => hay.includes(w));
    });
  }, [data, status, q]);

  const s = data?.stats;
  const maxMonth = Math.max(1, ...(s?.months ?? []).map((m) => m.sales));
  const statusCount = (k: string) => (data?.orders ?? []).filter((o) => o.status === k).length;

  return (
    <div className="space-y-6">
      {children}

      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto font-display text-2xl font-semibold text-ink">{t("title")}</h2>
        <div className="flex rounded-2xl border border-line bg-paper p-1">
          {PERIODS.map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`h-11 rounded-xl px-4 text-[14px] font-semibold ${period === p ? "bg-ink text-paper" : "text-ink-soft"}`}
            >
              {t(`period.${p}`)}
            </button>
          ))}
        </div>
      </div>

      {!online && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-[14px] text-amber-900">{data ? t("offlineCached", { time: fmtDate(data.generatedAt) }) : t("offlineEmpty")}</p>}
      {failed && online && <p className="rounded-2xl bg-accent-pale px-4 py-3 text-[14px] text-accent-deep">{t("failed")}</p>}
      {loading && !data && <p className="text-[16px] text-ink-soft">{t("loading")}</p>}

      {s && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Kpi label={t("kpi.sales")} value={eur(s.totals.sales)} />
            <Kpi label={t("kpi.orders")} value={String(s.totals.orders)} />
            <Kpi label={t("kpi.avg")} value={eur(s.totals.avgOrder)} />
            <Kpi label={t("kpi.clinics")} value={String(s.totals.clinics)} />
          </div>

          {/* Commission */}
          <div className="grid gap-3 md:grid-cols-3">
            <Kpi label={t("commission.period")} value={eur(s.totals.commission)} accent />
            <Kpi label={t("commission.paid")} value={eur(s.payments.paid)} />
            <Kpi label={t("commission.owed")} value={eur(s.payments.owed)} accent={s.payments.owed > 0} />
          </div>

          {/* 6 months */}
          <section className="rounded-2xl border border-line bg-paper p-5">
            <h3 className="text-[15px] font-semibold text-ink">{t("months")}</h3>
            <div className="mt-4 flex h-40 items-end gap-3">
              {s.months.map((m) => (
                <div key={m.key} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-[12px] font-semibold text-ink-soft">{m.sales ? eur(m.sales) : ""}</span>
                  <div className="w-full rounded-t-lg bg-accent" style={{ height: `${Math.max(2, (m.sales / maxMonth) * 100)}px` }} />
                  <span className="text-[12px] text-ink-faint">{m.key.slice(5)}/{m.key.slice(2, 4)}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Top lists */}
          <div className="grid gap-3 md:grid-cols-3">
            <TopList title={t("top.clinics")} rows={s.clinics.map((r) => [r.name, eur(r.sales), t("ordersCount", { count: r.orders })])} empty={t("none")} />
            <TopList title={t("top.products")} rows={s.products.map((r) => [r.name, eur(r.sales), `× ${r.quantity}`])} empty={t("none")} />
            <TopList title={t("top.cities")} rows={s.cities.map((r) => [r.name, eur(r.sales), t("ordersCount", { count: r.orders })])} empty={t("none")} />
          </div>
        </>
      )}

      {data && (
        <section>
          <h3 className="font-display text-xl font-semibold text-ink">{t("orders.title")}</h3>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {(["all", ...STATUSES] as const).map((k) => (
              <button
                key={k}
                onClick={() => setStatus(k)}
                className={`h-11 shrink-0 rounded-full border px-4 text-[14px] font-semibold ${status === k ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink-soft"}`}
              >
                {t(`status.${k}`)} <span className="opacity-70">{k === "all" ? data.orders.length : statusCount(k)}</span>
              </button>
            ))}
          </div>
          <label className="mt-3 flex h-12 items-center gap-3 rounded-2xl border border-line bg-paper px-4">
            <SearchIcon className="h-5 w-5 text-ink-faint" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("orders.search")} className="h-full flex-1 bg-transparent text-[16px] outline-none" />
          </label>

          {orders.length === 0 ? (
            <p className="mt-4 text-[16px] text-ink-soft">{t("orders.empty")}</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {orders.map((o) => (
                <li key={o.id} className="rounded-2xl border border-line bg-paper">
                  <button onClick={() => setOpen(open === o.id ? null : o.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-semibold text-ink">{o.clinic}</span>
                      <span className="block truncate text-[13px] text-ink-soft">
                        {o.orderNumber} · {fmtDate(o.date)}{o.city ? ` · ${o.city}` : ""} · {o.source === "tablet" ? t("orders.tablet") : t("orders.website")}
                      </span>
                    </span>
                    <span className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold ${STATUS_STYLE[o.status] ?? "bg-mist"}`}>{t(`status.${o.status}`)}</span>
                    <span className="w-20 shrink-0 text-right text-[16px] font-semibold text-ink">{eur(o.total)}</span>
                  </button>
                  {open === o.id && (
                    <ul className="border-t border-line px-4 py-3 text-[14px]">
                      {o.items.length === 0 && <li className="text-ink-faint">{t("orders.noItems")}</li>}
                      {o.items.map((i, n) => (
                        <li key={n} className="flex justify-between gap-3 py-1">
                          <span className="text-ink">{i.quantity} × {i.name}</span>
                          <span className="text-ink-soft">{eur(i.price * i.quantity)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {online && (
        <button onClick={load} disabled={loading} className="text-[14px] text-ink-faint underline disabled:opacity-50">
          {loading ? t("loading") : t("refresh")}
        </button>
      )}
    </div>
  );
}

function Kpi({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${accent ? "border-accent bg-accent-pale" : "border-line bg-paper"}`}>
      <p className="text-[13px] font-medium text-ink-soft">{label}</p>
      <p className={`mt-1 font-display text-[26px] font-semibold ${accent ? "text-accent-deep" : "text-ink"}`}>{value}</p>
    </div>
  );
}

function TopList({ title, rows, empty }: { title: string; rows: [string, string, string][]; empty: string }) {
  return (
    <section className="rounded-2xl border border-line bg-paper p-4">
      <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-[14px] text-ink-faint">{empty}</p>
      ) : (
        <ol className="mt-2 space-y-1.5">
          {rows.map(([name, value, extra], i) => (
            <li key={i} className="flex items-baseline gap-2 text-[14px]">
              <span className="min-w-0 flex-1 truncate text-ink">{name}</span>
              <span className="shrink-0 text-ink-faint">{extra}</span>
              <span className="w-20 shrink-0 text-right font-semibold text-ink">{value}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
