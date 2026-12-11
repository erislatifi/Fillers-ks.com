'use client'

import React, { useEffect, useState } from 'react'
import { useAllFormFields, useAuth, useDocumentInfo, useField, useForm } from '@payloadcms/ui'
import { reduceFieldsToValues } from 'payload/shared'
import { hasSalesRole } from '../../access/isAdmin'
import { ORDER_STATUSES } from './OrderListTools'

type Item = {
  name?: string
  brandName?: string
  size?: string
  price?: number
  listPrice?: number | null
  quantity?: number
}

type OrderData = {
  orderNumber?: string
  createdAt?: string
  status?: string
  source?: string
  agent?: number | { id?: number; fullName?: string | null; email?: string | null } | null
  clinicName?: string
  contactName?: string
  phone?: string
  email?: string
  deliveryMethod?: string
  paymentMethod?: string
  city?: string
  deliveryAddress?: string
  requestedDeliveryDate?: string
  notes?: string
  items?: Item[]
  subtotal?: number
  discountPercent?: number
  discountAmount?: number
  shippingCost?: number | null
  total?: number
  needsInvoice?: boolean
  invoice?: { companyName?: string; nui?: string }
}

const eur = (n: number | null | undefined) => (n == null ? '—' : `€${Number(n).toFixed(2)}`)
const two = (n: number) => String(n).padStart(2, '0')
const when = (iso?: string) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}`
}
const day = (iso?: string) => (iso ? when(iso).slice(0, 10) : null)

const DELIVERY: Record<string, string> = { pickup: 'Merret në zyrë', courier: 'Me korrier' }
const PAYMENT: Record<string, string> = {
  pickup: 'Pagesë në zyrë',
  bank_transfer: 'Transfer bankar',
  cash_on_delivery: 'Cash te korrieri',
  card: 'Kartë',
}

/** The agent's name, read from the users collection when the form only holds the id. */
function useAgentName(agent: OrderData['agent']) {
  const [name, setName] = useState<string | null>(
    agent && typeof agent === 'object' ? agent.fullName || agent.email || null : null,
  )
  useEffect(() => {
    if (!agent || typeof agent === 'object') return
    let alive = true
    fetch(`/api/users/${agent}?depth=0`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((u) => alive && u && setName(u.fullName || u.email || `#${agent}`))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [agent])
  return name
}

/**
 * Top of an order: everything at a glance like the invoice — clinic, who sold it, the products with
 * the prices they were sold at, totals — plus big status buttons and the print links. The detailed
 * fields stay below (collapsed) for corrections.
 */
/** If the overview ever fails on an order, hide it and keep the order page working. */
class SummaryBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.error('[OrderSummary]', error)
  }
  render() {
    if (this.state.failed) return <p className="fk-osum__hint">Përmbledhja s’u shfaq për këtë porosi — të dhënat janë më poshtë.</p>
    return this.props.children
  }
}

export function OrderSummary() {
  return (
    <SummaryBoundary>
      <OrderSummaryInner />
    </SummaryBoundary>
  )
}

function OrderSummaryInner() {
  const { id } = useDocumentInfo()
  const [fields] = useAllFormFields()
  const { submit } = useForm()
  const { setValue } = useField<string>({ path: 'status' })
  const { user } = useAuth()
  const canChange = hasSalesRole(user as Parameters<typeof hasSalesRole>[0])
  const [saving, setSaving] = useState<string | null>(null)

  const o = reduceFieldsToValues(fields, true) as OrderData
  const fetchedName = useAgentName(o.agent)
  const me = user as { id?: number; fullName?: string | null; email?: string } | null
  // An agent can't read the users list, but it's their own order: use their own name.
  const agentName = fetchedName ?? (me && Number(me.id) === Number(typeof o.agent === 'object' ? o.agent?.id : o.agent) ? me.fullName || me.email || null : null)
  if (!id) return null

  const items = o.items ?? []
  const status = ORDER_STATUSES.find((s) => s.value === o.status) ?? ORDER_STATUSES[0]
  const changedPrices = items.some((i) => i.listPrice != null && i.price != null && i.listPrice !== i.price)

  async function move(next: string) {
    if (next === o.status) return
    if (next === 'cancelled' && !window.confirm('Ta anuloj këtë porosi? Stoku kthehet mbrapsht.')) return
    setSaving(next)
    try {
      setValue(next)
      await submit({ overrides: { status: next } })
    } finally {
      setSaving(null)
    }
  }

  return (
    <section className="fk-osum">
      <header className="fk-osum__head">
        <div>
          <p className="fk-osum__eyebrow">
            {o.source === 'agent_tablet' ? 'Porosi nga agjenti' : o.agent ? 'Porosi nga faqja (me lidhjen e agjentit)' : 'Porosi nga faqja'}
          </p>
          <h2 className="fk-osum__title">
            {o.orderNumber} <span className={`fk-pill fk-pill--${status.tone}`}>{status.label}</span>
          </h2>
          <p className="fk-osum__muted">{when(o.createdAt)}</p>
        </div>
        <div className="fk-osum__print">
          <a className="fk-obtn fk-obtn--dark" href={`/print/order/${id}`} target="_blank" rel="noreferrer">
            Printo faturën
          </a>
          <a className="fk-obtn fk-obtn--light" href={`/print/order/${id}?type=packing`} target="_blank" rel="noreferrer">
            Fletë paketimi
          </a>
        </div>
      </header>

      {canChange && (
        <div className="fk-osum__status" role="group" aria-label="Ndrysho statusin">
          {ORDER_STATUSES.map((s) => (
            <button
              key={s.value}
              type="button"
              disabled={saving !== null}
              aria-pressed={s.value === o.status}
              className={`fk-obtn fk-obtn--${s.tone}${s.value === o.status ? ' fk-obtn--current' : ''}`}
              onClick={() => move(s.value)}
            >
              {saving === s.value ? 'Duke ruajtur…' : s.value === o.status ? `✓ ${s.label}` : s.label}
            </button>
          ))}
        </div>
      )}

      <div className="fk-osum__grid">
        <div>
          <p className="fk-osum__label">Klinika</p>
          <p className="fk-osum__strong">{o.clinicName || '—'}</p>
          <p>{o.contactName}</p>
          {o.phone && (
            <p>
              <a href={`tel:${o.phone}`}>{o.phone}</a>
            </p>
          )}
          {o.email && !o.email.endsWith('@pa-email.fillers-ks.com') && <p className="fk-osum__muted">{o.email}</p>}
          {o.needsInvoice && o.invoice?.companyName && (
            <p className="fk-osum__muted">
              Faturë për: {o.invoice.companyName}
              {o.invoice.nui ? ` · NUI ${o.invoice.nui}` : ''}
            </p>
          )}
        </div>
        <div>
          <p className="fk-osum__label">Agjenti</p>
          <p className="fk-osum__strong">{o.agent ? agentName ?? '…' : '—'}</p>
          {o.source === 'agent_tablet' && <p className="fk-osum__muted">nga tableti</p>}
        </div>
        <div>
          <p className="fk-osum__label">Marrja dhe pagesa</p>
          <p className="fk-osum__strong">{DELIVERY[o.deliveryMethod ?? ''] ?? '—'}</p>
          <p>{PAYMENT[o.paymentMethod ?? ''] ?? '—'}</p>
          {o.deliveryMethod === 'courier' && (
            <p className="fk-osum__muted">{[o.deliveryAddress, o.city].filter(Boolean).join(', ')}</p>
          )}
          {day(o.requestedDeliveryDate) && <p className="fk-osum__muted">Dorëzimi: {day(o.requestedDeliveryDate)}</p>}
        </div>
      </div>

      <table className="fk-osum__items">
        <thead>
          <tr>
            <th>Produkti</th>
            <th className="num">Sasia</th>
            <th className="num">Çmimi</th>
            <th className="num">Gjithsej</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i, n) => {
            const changed = i.listPrice != null && i.price != null && i.listPrice !== i.price
            return (
              <tr key={n}>
                <td>
                  <strong>{i.name}</strong>
                  <span className="fk-osum__muted">{[i.brandName, i.size].filter(Boolean).join(' · ')}</span>
                </td>
                <td className="num fk-osum__qty">{i.quantity}</td>
                <td className="num">
                  {eur(i.price)}
                  {changed && <small className="fk-osum__list">katalogu {eur(i.listPrice)}</small>}
                  {i.listPrice == null && o.source === 'agent_tablet' && <small className="fk-osum__list">çmim i agjentit</small>}
                </td>
                <td className="num">{eur((i.price ?? 0) * (i.quantity ?? 0))}</td>
              </tr>
            )
          })}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>Produktet</td>
            <td className="num">{eur(o.subtotal)}</td>
          </tr>
          {(o.discountAmount ?? 0) > 0 && (
            <tr>
              <td colSpan={3}>Zbritja {o.discountPercent ? `${o.discountPercent}%` : ''}</td>
              <td className="num">−{eur(o.discountAmount)}</td>
            </tr>
          )}
          {o.shippingCost != null && (
            <tr>
              <td colSpan={3}>Transporti</td>
              <td className="num">{o.shippingCost === 0 ? 'Falas' : eur(o.shippingCost)}</td>
            </tr>
          )}
          <tr className="fk-osum__total">
            <td colSpan={3}>Totali</td>
            <td className="num">{eur(o.total ?? o.subtotal)}</td>
          </tr>
        </tfoot>
      </table>
      {items.length === 0 && (
        <p className="fk-osum__note">
          Kjo porosi s’ka asnjë produkt të ruajtur (u humbën më 08.12 gjatë ndryshimit të statusit në grup). Shtoji te “Artikujt (për korrigjime)” nëse i di.
        </p>
      )}
      {changedPrices && <p className="fk-osum__note">Agjenti e ka ndryshuar çmimin për disa produkte për këtë klinikë.</p>}
      {o.notes && (
        <p className="fk-osum__note">
          <strong>Shënim nga klienti/agjenti:</strong> {o.notes}
        </p>
      )}
      <p className="fk-osum__hint">Të dhënat e plota (për korrigjime) janë më poshtë.</p>
    </section>
  )
}
