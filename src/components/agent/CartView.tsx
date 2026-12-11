"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { MinusIcon, PlusIcon, TrashIcon } from "@/components/icons";
import type { DeliveryMethod, PaymentMethod } from "@/lib/checkout";
import type { AgentBootstrap, AgentClinic } from "@/lib/agentApp/types";
import { SignaturePad } from "./SignaturePad";
import { clinicKey, eur, lineKey, type CartLine } from "./store";

export type OrderDetails = {
  clinic: AgentClinic;
  discountPercent: number;
  deliveryMethod: DeliveryMethod;
  paymentMethod: PaymentMethod;
  requestedDeliveryDate: string | null;
  notes: string | null;
  signature: string | null;
  signedBy: string | null;
};

type Props = {
  data: AgentBootstrap;
  cart: CartLine[];
  clinics: AgentClinic[];
  /** Clinic of the visit in progress; otherwise the agent picks one. */
  visitClinic: AgentClinic | null;
  presentation: boolean;
  onQuantity: (key: string, quantity: number) => void;
  onPrice: (key: string, price: number | undefined) => void;
  onClear: () => void;
  onSubmit: (details: OrderDetails) => void;
};

/** The order being built for a clinic: quantities, discount (up to the agent's limit), delivery, signature. */
export function CartView({ data, cart, clinics, visitClinic, presentation, onQuantity, onPrice, onClear, onSubmit }: Props) {
  const t = useTranslations("agentApp.cart");
  const max = data.agent.maxDiscountPercent;
  const [clinicId, setClinicId] = useState<string>(visitClinic ? clinicKey(visitClinic) : "");
  const [discount, setDiscount] = useState(0);
  const [delivery, setDelivery] = useState<DeliveryMethod>(data.checkout.deliveries[0] ?? "pickup");
  const [payment, setPayment] = useState<PaymentMethod>(data.checkout.payments[data.checkout.deliveries[0] ?? "pickup"][0] ?? "pickup");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [signature, setSignature] = useState<string | null>(null);
  const [signedBy, setSignedBy] = useState("");
  const [error, setError] = useState<string | null>(null);

  const clinic = visitClinic ?? clinics.find((c) => clinicKey(c) === clinicId) ?? null;
  const lines = cart
    .map((l) => ({ ...l, product: data.products.find((p) => p.id === l.productId) }))
    .filter((l): l is typeof l & { product: NonNullable<typeof l.product> } => Boolean(l.product))
    // The agreed price for this clinic, else the catalogue price ("Kërko ofertë" has none until set).
    .map((l) => {
      const byPiece = l.unit === "piece";
      const list = byPiece ? l.product.piecePrice : l.product.quoteOnly ? null : l.product.price;
      return { ...l, key: lineKey(l), byPiece, list, unitPrice: l.price ?? list };
    });
  const subtotal = lines.reduce((s, l) => s + (l.unitPrice ?? 0) * l.quantity, 0);

  // What this clinic paid for a product last time (from the order history), to reuse the same price.
  const lastPrice = (productId: number, byPiece: boolean): number | null => {
    if (!clinic?.id) return null;
    for (const o of data.orders) {
      if (o.customerId !== clinic.id) continue;
      const item = o.items.find((i) => i.productId === productId && (i.unit === "piece") === byPiece);
      if (item) return item.price;
    }
    return null;
  };
  const discountAmount = Math.round(subtotal * discount) / 100;
  const total = subtotal - discountAmount;

  if (lines.length === 0) return <p className="rounded-2xl border border-dashed border-line bg-paper p-10 text-center text-[17px] text-ink-soft">{t("empty")}</p>;

  const payments = data.checkout.payments[delivery] ?? [];

  function submit() {
    if (!clinic) return setError(t("clinic"));
    if (delivery === "courier" && (!clinic.city || !clinic.address)) return setError(t("needAddress"));
    const missing = lines.find((l) => l.unitPrice === null || (l.list === null && !(l.unitPrice > 0)));
    if (missing) return setError(t("needPrice", { name: missing.product.name }));
    setError(null);
    onSubmit({
      clinic,
      discountPercent: Math.min(max, Math.max(0, discount)),
      deliveryMethod: delivery,
      paymentMethod: payments.includes(payment) ? payment : payments[0],
      requestedDeliveryDate: date || null,
      notes: notes.trim() || null,
      signature,
      signedBy: signedBy.trim() || null,
    });
  }

  return (
    <div className="grid gap-6 pb-6 lg:grid-cols-[1.3fr_1fr]">
      <div className="space-y-3">
        {lines.map((l) => (
          <div key={l.key} className="flex items-center gap-4 rounded-2xl border border-line bg-paper p-3">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-mist">
              {l.product.images[0] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={l.product.images[0]} alt="" draggable={false} className="h-full w-full bg-white object-contain p-1.5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold uppercase tracking-wider text-accent-deep">{l.product.brandName}</p>
              <p className="truncate text-[16px] font-semibold text-ink">
                {l.product.name}
                {l.product.sellByPiece && (
                  <span className={`ml-2 rounded-full px-2 py-0.5 text-[12px] font-semibold ${l.byPiece ? "bg-accent-pale text-accent-deep" : "bg-mist text-ink-soft"}`}>
                    {l.byPiece ? t("unitPiece") : t("unitBox", { count: l.product.piecesPerBox ?? 0 })}
                  </span>
                )}
              </p>
              <PriceEditor
                line={l}
                last={lastPrice(l.productId, l.byPiece)}
                onChange={(price) => onPrice(l.key, price)}
              />
            </div>
            <div className="flex h-12 items-center rounded-xl border border-line">
              <button onClick={() => onQuantity(l.key, l.quantity - 1)} className="flex h-12 w-12 items-center justify-center" aria-label="-"><MinusIcon className="h-5 w-5" /></button>
              <span className="w-8 text-center text-[17px] font-semibold">{l.quantity}</span>
              <button onClick={() => onQuantity(l.key, l.quantity + 1)} className="flex h-12 w-12 items-center justify-center" aria-label="+"><PlusIcon className="h-5 w-5" /></button>
            </div>
            <button onClick={() => onQuantity(l.key, 0)} className="flex h-12 w-12 items-center justify-center text-ink-faint" aria-label={t("remove")}>
              <TrashIcon className="h-5 w-5" />
            </button>
          </div>
        ))}
        <button onClick={onClear} className="text-[14px] font-medium text-ink-faint underline">{t("clear")}</button>
      </div>

      <div className="space-y-5 rounded-2xl border border-line bg-paper p-5">
        <Field label={t("clinic")}>
          {visitClinic ? (
            <p className="text-[18px] font-semibold text-ink">{visitClinic.clinicName}</p>
          ) : (
            <select value={clinicId} onChange={(e) => setClinicId(e.target.value)} className="h-14 w-full rounded-xl border border-line bg-paper px-3 text-[17px]">
              <option value="">—</option>
              {clinics.map((c) => <option key={clinicKey(c)} value={clinicKey(c)}>{c.clinicName}</option>)}
            </select>
          )}
        </Field>

        <Field label={t("delivery")}>
          <div className="grid grid-cols-2 gap-2">
            {data.checkout.deliveries.map((d) => (
              <Toggle key={d} active={delivery === d} onClick={() => { setDelivery(d); setPayment(data.checkout.payments[d][0]); }}>{t(d)}</Toggle>
            ))}
          </div>
        </Field>
        <Field label={t("payment")}>
          <div className="grid grid-cols-2 gap-2">
            {payments.map((p) => <Toggle key={p} active={payment === p} onClick={() => setPayment(p)}>{t(`pay_${p}`)}</Toggle>)}
          </div>
        </Field>

        <Field label={`${t("discount")} ${max > 0 ? `(${t("discountMax", { max })})` : ""}`}>
          {max > 0 ? (
            <div className="flex items-center gap-3">
              <button onClick={() => setDiscount((d) => Math.max(0, d - 1))} className="flex h-12 w-12 items-center justify-center rounded-xl border border-line"><MinusIcon className="h-5 w-5" /></button>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={max}
                value={discount}
                onChange={(e) => setDiscount(Math.min(max, Math.max(0, Math.round(Number(e.target.value) || 0))))}
                className="h-12 w-20 rounded-xl border border-line text-center text-[18px] font-semibold"
              />
              <span className="text-[17px] font-semibold">%</span>
              <button onClick={() => setDiscount((d) => Math.min(max, d + 1))} className="flex h-12 w-12 items-center justify-center rounded-xl border border-line"><PlusIcon className="h-5 w-5" /></button>
            </div>
          ) : (
            <p className="text-[14px] text-ink-faint">{t("noDiscount")}</p>
          )}
        </Field>

        <Field label={t("date")}>
          <input type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} className="h-14 w-full rounded-xl border border-line px-3 text-[17px]" />
        </Field>
        <Field label={t("notes")}>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full rounded-xl border border-line p-3 text-[16px]" />
        </Field>
        <Field label={t("signature")}>
          <SignaturePad value={signature} onChange={setSignature} clearLabel={t("clearSignature")} />
          <input value={signedBy} onChange={(e) => setSignedBy(e.target.value)} placeholder={t("signedBy")} className="mt-2 h-12 w-full rounded-xl border border-line px-3 text-[16px]" />
        </Field>

        <div className="space-y-1 border-t border-line pt-4 text-[16px]">
          <Row label={t("subtotal")} value={eur(subtotal)} />
          {discount > 0 && <Row label={`${t("discount")} ${discount}%`} value={`−${eur(discountAmount)}`} />}
          <Row label={t("total")} value={eur(total)} strong />
          <p className="pt-1 text-[13px] text-ink-faint">{t("shippingNote")}</p>
        </div>

        {error && <p className="rounded-xl bg-accent-pale px-4 py-3 text-[15px] text-accent-deep">{error}</p>}
        <button onClick={submit} className="h-16 w-full rounded-2xl bg-accent-deep text-[18px] font-semibold text-white active:bg-ink">
          {t("submit")}
        </button>
      </div>
    </div>
  );
}

/**
 * Price of one line for this clinic: the catalogue price, or what the agent agreed (e.g. €45 instead
 * of €47). Only this order changes — the product's price in the catalogue stays the same.
 */
function PriceEditor({
  line,
  last,
  onChange,
}: {
  line: { list: number | null; quantity: number; unitPrice: number | null; price?: number };
  last: number | null;
  onChange: (price: number | undefined) => void;
}) {
  const t = useTranslations("agentApp.cart");
  const list = line.list;
  const [text, setText] = useState(line.price !== undefined ? String(line.price) : "");
  const changed = line.price !== undefined && line.price !== list;
  const missing = line.unitPrice === null;

  function commit(value: string) {
    const n = Math.round(Number(value.replace(",", ".")) * 100) / 100;
    if (value.trim() === "" || !Number.isFinite(n) || n < 0) {
      setText("");
      onChange(undefined);
    } else {
      setText(String(n));
      onChange(list !== null && n === list ? undefined : n);
    }
  }

  return (
    <div className="mt-1">
      <div className="flex flex-wrap items-center gap-2 text-[14px] text-ink-soft">
        <label className="flex items-center gap-1">
          <span className="text-[13px] text-ink-faint">{t("price")}</span>
          <span className="relative">
            <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[15px] text-ink-faint">€</span>
            <input
              type="text"
              inputMode="decimal"
              value={text}
              placeholder={list !== null ? list.toFixed(2) : t("pricePlaceholder")}
              onChange={(e) => setText(e.target.value)}
              onBlur={(e) => commit(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              className={`h-10 w-28 rounded-lg border pl-6 pr-2 text-[16px] font-semibold text-ink ${missing ? "border-accent bg-accent-pale" : "border-line"}`}
            />
          </span>
        </label>
        <span>× {line.quantity} = <strong>{line.unitPrice !== null ? eur(line.unitPrice * line.quantity) : "—"}</strong></span>
      </div>
      {changed && list !== null && (
        <p className="mt-1 text-[12px] text-ink-faint">
          {t("listPrice")} <span className="line-through">{eur(list)}</span>
          <button type="button" onClick={() => { setText(""); onChange(undefined); }} className="ml-2 underline">{t("resetPrice")}</button>
        </p>
      )}
      {missing && <p className="mt-1 text-[12px] font-medium text-accent-deep">{t("quotePrice")}</p>}
      {last !== null && last !== line.unitPrice && (
        <button type="button" onClick={() => commit(String(last))} className="mt-1 rounded-full bg-mist px-3 py-1 text-[12px] font-medium text-ink">
          {t("lastPrice", { price: eur(last) })}
        </button>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-ink-faint">{label}</p>
      {children}
    </div>
  );
}

function Toggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`min-h-12 rounded-xl border px-3 py-2 text-[15px] font-medium ${active ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink"}`}>
      {children}
    </button>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "text-[20px] font-semibold text-ink" : "text-ink-soft"}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
