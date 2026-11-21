'use client'

import React, { useEffect, useState } from 'react'
import { useFormFields } from '@payloadcms/ui'
import { LEVEL_COLOR, seoChecks, seoLevel, type ProductLike } from '../../lib/productHealth'

// Product list columns (photo, stock, SEO) and product sidebar panels (SEO checklist,
// margin). Registered on the Products collection.

type MediaLike = { id?: number; url?: string | null; sizes?: { thumbnail?: { url?: string | null } } }

const thumbCache = new Map<number, Promise<string | null>>()
function thumbFor(id: number) {
  if (!thumbCache.has(id)) {
    thumbCache.set(
      id,
      fetch(`/api/media/${id}?depth=0`, { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((m: MediaLike | null) => m?.sizes?.thumbnail?.url ?? m?.url ?? null)
        .catch(() => null),
    )
  }
  return thumbCache.get(id)!
}

type CellLinkProps = { collectionSlug?: string; linkURL?: string; rowData?: { id?: number | string } }

// Payload only links the FIRST column to the document; the photo and the name both open the
// product here, whatever order the columns are in.
const docHref = ({ collectionSlug, linkURL, rowData }: CellLinkProps) =>
  linkURL ?? (rowData?.id != null ? `/admin/collections/${collectionSlug ?? 'products'}/${rowData.id}` : undefined)

/** List: product name, always a link to edit the product. */
export function ProductNameCell(props: CellLinkProps & { cellData?: string }) {
  const href = docHref(props)
  const name = props.cellData || '—'
  return href ? (
    <a href={href} style={{ fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: 3 }}>
      {name}
    </a>
  ) : (
    <span>{name}</span>
  )
}

/** List: first product photo (opens the product). */
export function ProductThumbCell(props: CellLinkProps & { rowData?: { id?: number | string; images?: (number | MediaLike)[] | null } }) {
  const href = docHref(props)
  return href ? (
    <a href={href} aria-label="Hap produktin" style={{ display: 'inline-block' }}>
      <ProductThumb images={props.rowData?.images} />
    </a>
  ) : (
    <ProductThumb images={props.rowData?.images} />
  )
}

function ProductThumb({ images }: { images?: (number | MediaLike)[] | null }) {
  const rowData = { images }
  const first = rowData?.images?.[0]
  const direct = first && typeof first === 'object' ? first.sizes?.thumbnail?.url ?? first.url ?? null : null
  const [url, setUrl] = useState<string | null>(direct)
  useEffect(() => {
    if (!direct && typeof first === 'number') thumbFor(first).then(setUrl)
  }, [first, direct])
  const box: React.CSSProperties = { width: 48, height: 48, borderRadius: 10, background: 'var(--theme-elevation-100)', overflow: 'hidden', display: 'block' }
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" style={{ ...box, objectFit: 'cover' }} />
  ) : (
    <span style={{ ...box, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: 'var(--theme-elevation-500)' }}>pa foto</span>
  )
}

const STOCK: Record<string, { label: string; bg: string; fg: string }> = {
  in_stock: { label: 'Në stok', bg: '#dcfce7', fg: '#166534' },
  low_stock: { label: 'Pak në stok', bg: '#fef3c7', fg: '#92400e' },
  out_of_stock: { label: 'Pa stok', bg: '#fee2e2', fg: '#991b1b' },
  preorder: { label: 'Me porosi', bg: '#e0e7ff', fg: '#3730a3' },
}

/** List: stock status as a coloured chip, with the quantity when it is tracked. */
export function StockCell({ cellData, rowData }: { cellData?: string; rowData?: { stockQuantity?: number | null } }) {
  const s = STOCK[cellData ?? 'in_stock'] ?? STOCK.in_stock
  const qty = rowData?.stockQuantity
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', borderRadius: 999, background: s.bg, color: s.fg, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }}>
      {s.label}
      {typeof qty === 'number' && <span style={{ fontWeight: 500, opacity: 0.85 }}>· {qty} copë</span>}
    </span>
  )
}

/** List: green / orange / red dot with what's missing on hover. */
export function SeoCell({ rowData }: { rowData?: ProductLike }) {
  const checks = seoChecks(rowData ?? {})
  const { score, level } = seoLevel(checks)
  const missing = checks.filter((c) => !c.ok).map((c) => `✗ ${c.label}`)
  return (
    <span title={missing.length ? missing.join('\n') : 'Gjithçka në rregull'} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
      <span style={{ width: 12, height: 12, borderRadius: 999, background: LEVEL_COLOR[level], boxShadow: `0 0 0 3px ${LEVEL_COLOR[level]}22` }} />
      {score}%
    </span>
  )
}

/** Product sidebar: live SEO / readiness checklist. */
export function SeoChecklist() {
  const fields = useFormFields(([f]) => ({
    name: f.name?.value as string | undefined,
    description: f.description?.value as string | undefined,
    images: f.images?.value as unknown[] | undefined,
    price: f.price?.value as number | undefined,
    quoteOnly: f.quoteOnly?.value as boolean | undefined,
    sku: f.sku?.value as string | undefined,
    seoTitle: f['seo.title']?.value as string | undefined,
    seoDescription: f['seo.description']?.value as string | undefined,
  }))
  const checks = seoChecks({ ...fields, seo: { title: fields.seoTitle, description: fields.seoDescription } })
  const { score, level } = seoLevel(checks)
  return (
    <div style={{ border: '1px solid var(--theme-elevation-150)', borderRadius: 12, padding: 14, margin: '0 0 20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <strong style={{ fontSize: 14 }}>Gatishmëria dhe SEO</strong>
        <span style={{ color: LEVEL_COLOR[level], fontWeight: 700 }}>{score}%</span>
      </div>
      <div style={{ height: 6, borderRadius: 99, background: 'var(--theme-elevation-100)', overflow: 'hidden', marginBottom: 12 }}>
        <div style={{ width: `${score}%`, height: '100%', background: LEVEL_COLOR[level] }} />
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
        {checks.map((c) => (
          <li key={c.label} style={{ fontSize: 13, lineHeight: 1.35 }}>
            <span style={{ color: c.ok ? LEVEL_COLOR.good : LEVEL_COLOR.bad, fontWeight: 700, marginRight: 6 }}>{c.ok ? '✓' : '✗'}</span>
            {c.label}
            {!c.ok && c.tip && <div style={{ color: 'var(--theme-elevation-500)', fontSize: 12, marginLeft: 18 }}>{c.tip}</div>}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Product sidebar: margin from the selling and purchase price. */
export function MarginInfo() {
  const price = useFormFields(([f]) => f.price?.value as number | undefined)
  const cost = useFormFields(([f]) => f.costPrice?.value as number | undefined)
  if (!price || !cost) return null
  const profit = price - cost
  const margin = Math.round((profit / price) * 1000) / 10
  const color = margin >= 30 ? LEVEL_COLOR.good : margin >= 10 ? LEVEL_COLOR.ok : LEVEL_COLOR.bad
  return (
    <p style={{ margin: '-8px 0 20px', fontSize: 13 }}>
      Fitimi për copë: <strong>€{profit.toFixed(2)}</strong> · Marzha: <strong style={{ color }}>{margin}%</strong>
    </p>
  )
}
