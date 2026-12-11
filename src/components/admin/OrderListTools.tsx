'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth, useSelection } from '@payloadcms/ui'
import type { DefaultCellComponentProps } from 'payload'
import { hasSalesRole } from '../../access/isAdmin'

/** Order statuses in the order they happen, with the colours used across the admin. */
export const ORDER_STATUSES = [
  { value: 'pending', label: 'Në pritje', tone: 'amber' },
  { value: 'confirmed', label: 'Konfirmuar', tone: 'teal' },
  { value: 'ready', label: 'Gati', tone: 'purple' },
  { value: 'fulfilled', label: 'Dorëzuar', tone: 'green' },
  { value: 'cancelled', label: 'Anuluar', tone: 'red' },
] as const

/** Where an order came from: the website's shop (ordinary customers) or an agent's tablet. */
export const ORDER_SOURCES = [
  { value: 'website', label: 'Nga faqja', hint: 'klientët online' },
  { value: 'agent_tablet', label: 'Nga agjentët', hint: 'tableti' },
] as const

const LIST = '/admin/collections/orders'

/** List URL for a status and source filter (either may be empty). */
function listHref(status: string | null, source: string | null) {
  const q = new URLSearchParams()
  if (source) q.set('where[source][equals]', source)
  if (status) q.set('where[status][equals]', status)
  const s = q.toString()
  return s ? `${LIST}?${s}` : LIST
}

const statusOf = (value: unknown) => ORDER_STATUSES.find((s) => s.value === value) ?? ORDER_STATUSES[0]

async function setStatus(query: string, status: string) {
  const res = await fetch(`/api/orders${query}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  })
  if (!res.ok) throw new Error(String(res.status))
}

function useCanChange() {
  const { user } = useAuth()
  return hasSalesRole(user as Parameters<typeof hasSalesRole>[0])
}

/**
 * Above the orders table: status tabs with counts (click to filter) and, once orders are ticked,
 * a bar with big buttons that move them all to a status at once.
 */
export function OrderQuickBar() {
  const router = useRouter()
  const params = useSearchParams()
  const { count, getQueryParams, toggleAll } = useSelection()
  const canChange = useCanChange()
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [sourceCounts, setSourceCounts] = useState<Record<string, number>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const active = params.get('where[status][equals]')
  const source = params.get('where[source][equals]')

  useEffect(() => {
    let alive = true
    const total = async (query: string) => {
      const res = await fetch(`/api/orders?${query}&limit=1&depth=0&select[id]=true`, { credentials: 'include' })
      const json = res.ok ? await res.json() : { totalDocs: 0 }
      return (json.totalDocs ?? 0) as number
    }
    const inSource = source ? `where[source][equals]=${source}&` : ''
    Promise.all([
      Promise.all(ORDER_STATUSES.map(async (s) => [s.value, await total(`${inSource}where[status][equals]=${s.value}`)] as const)),
      // Waiting orders per source, so a new agent order is visible from the website tab too.
      Promise.all(
        ORDER_SOURCES.map(async (s) => [s.value, await total(`where[source][equals]=${s.value}&where[status][equals]=pending`)] as const),
      ),
    ]).then(([statusRows, sourceRows]) => {
      if (!alive) return
      setCounts(Object.fromEntries(statusRows))
      setSourceCounts(Object.fromEntries(sourceRows))
    })
    return () => {
      alive = false
    }
  }, [params, message, source])

  async function apply(status: string) {
    const target = statusOf(status)
    if (status === 'cancelled' && !window.confirm(`Anulo ${count} ${count === 1 ? 'porosi' : 'porosi'}? Stoku kthehet mbrapsht.`)) return
    setBusy(status)
    setMessage(null)
    try {
      // One order at a time: Payload's bulk update (PATCH ?where[id][in]) wiped the products of
      // some orders in production. The ticked ids come from the selection query string.
      const query = getQueryParams()
      let ids = [...new URLSearchParams(query.replace(/^\?/, '')).entries()]
        .filter(([key]) => key.startsWith('where[id][in]'))
        .map(([, value]) => value)
      if (!ids.length) {
        // "Select all" across pages: the selection is a filter, so look up the matching ids.
        const sep = query.includes('?') ? '&' : '?'
        const res = await fetch(`/api/orders${query}${sep}limit=1000&depth=0&select[id]=true`, { credentials: 'include' })
        const json = res.ok ? await res.json() : { docs: [] }
        ids = (json.docs ?? []).map((d: { id: number | string }) => String(d.id))
      }
      if (!ids.length) throw new Error('no selection')
      for (const id of ids) await setStatus(`/${id}`, status)
      setMessage(`✓ ${count} ${count === 1 ? 'porosi kaloi' : 'porosi kaluan'} te “${target.label}”.`)
      toggleAll()
      router.refresh()
    } catch {
      setMessage('✗ Ndryshimi s’u ruajt — provo prapë.')
    } finally {
      setBusy(null)
    }
  }

  const tab = (value: string | null, label: string, n?: number, tone?: string) => (
    <Link
      key={value ?? 'all'}
      href={listHref(value, source)}
      className={`fk-otab${active === value ? ' fk-otab--active' : ''}`}
    >
      {tone && <i className={`fk-dot fk-dot--${tone}`} />}
      {label}
      {n !== undefined && <span className="fk-otab__n">{n}</span>}
    </Link>
  )

  return (
    <div className="fk-oqb">
      <nav className="fk-osources" aria-label="Filtro sipas burimit">
        <Link href={listHref(active, null)} className={`fk-osource${!source ? ' fk-osource--active' : ''}`}>
          <strong>Të gjitha porositë</strong>
        </Link>
        {ORDER_SOURCES.map((s) => (
          <Link
            key={s.value}
            href={listHref(active, s.value)}
            className={`fk-osource fk-osource--${s.value}${source === s.value ? ' fk-osource--active' : ''}`}
          >
            <strong>{s.label}</strong>
            <small>{s.hint}</small>
            {(sourceCounts[s.value] ?? 0) > 0 && <span className="fk-osource__n">{sourceCounts[s.value]} në pritje</span>}
          </Link>
        ))}
      </nav>
      <nav className="fk-otabs" aria-label="Filtro sipas statusit">
        {tab(null, 'Të gjitha')}
        {ORDER_STATUSES.map((s) => tab(s.value, s.label, counts[s.value], s.tone))}
      </nav>

      {canChange && count > 0 ? (
        <div className="fk-obulk" role="region" aria-label="Ndrysho statusin e porosive të zgjedhura">
          <span className="fk-obulk__count">
            {count} {count === 1 ? 'porosi e zgjedhur' : 'porosi të zgjedhura'} — kaloji te:
          </span>
          <div className="fk-obulk__buttons">
            {ORDER_STATUSES.map((s) => (
              <button
                key={s.value}
                type="button"
                className={`fk-obtn fk-obtn--${s.tone}`}
                disabled={busy !== null}
                onClick={() => apply(s.value)}
              >
                {busy === s.value ? 'Duke ruajtur…' : s.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        canChange && <p className="fk-oqb__hint">Shëno porositë me katrorin majtas për t’ua ndërruar statusin të gjithave me një klik — ose ndërroje te kolona “Statusi”.</p>
      )}
      {message && <p className="fk-oqb__msg">{message}</p>}
    </div>
  )
}

/** "Statusi" column: a coloured pill that changes the status right from the list. */
export function OrderStatusCell({ cellData, rowData }: DefaultCellComponentProps) {
  const router = useRouter()
  const canChange = useCanChange()
  const [value, setValue] = useState(String(cellData ?? 'pending'))
  const [saving, setSaving] = useState(false)
  const current = statusOf(value)

  useEffect(() => setValue(String(cellData ?? 'pending')), [cellData])

  if (!canChange) return <span className={`fk-pill fk-pill--${current.tone}`}>{current.label}</span>

  return (
    <select
      className={`fk-status-select fk-pill fk-pill--${current.tone}`}
      value={value}
      disabled={saving}
      aria-label="Statusi i porosisë"
      onClick={(e) => e.stopPropagation()}
      onChange={async (e) => {
        const next = e.target.value
        if (next === 'cancelled' && !window.confirm('Ta anuloj këtë porosi? Stoku kthehet mbrapsht.')) return
        const before = value
        setValue(next)
        setSaving(true)
        try {
          await setStatus(`/${rowData.id}`, next)
          router.refresh()
        } catch {
          setValue(before)
          window.alert('Statusi s’u ruajt — provo prapë.')
        } finally {
          setSaving(false)
        }
      }}
    >
      {ORDER_STATUSES.map((s) => (
        <option key={s.value} value={s.value}>
          {s.label}
        </option>
      ))}
    </select>
  )
}

/** "Printo" column: proforma invoice and packing slip, each in a new tab. */
export function OrderPrintCell({ rowData }: DefaultCellComponentProps) {
  return (
    <span className="fk-print-cell">
      <a href={`/print/order/${rowData.id}`} target="_blank" rel="noreferrer" title="Printo faturën proforma">
        Fatura
      </a>
      <a href={`/print/order/${rowData.id}?type=packing`} target="_blank" rel="noreferrer" title="Printo fletën e paketimit">
        Paketimi
      </a>
    </span>
  )
}

type AgentRef = { id?: number | string; fullName?: string | null; email?: string | null; agentCode?: string | null } | number | string | null

/** "Agjenti" column: who brought the order in, and whether it came from the tablet. */
export function OrderAgentCell({ cellData, rowData }: DefaultCellComponentProps) {
  const agent = cellData as AgentRef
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

  const tablet = (rowData as { source?: string }).source === 'agent_tablet'
  if (!agent) return <span className="fk-agent-cell fk-agent-cell--none">Faqja</span>
  return (
    <span className="fk-agent-cell">
      <strong>{name ?? '…'}</strong>
      {tablet && <small>tableti</small>}
    </span>
  )
}
