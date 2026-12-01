'use client'

import { useState } from 'react'

// Above the product list: one click puts the products in brand order (admin list + Shop).
export function SortByBrandButton() {
  const [state, setState] = useState<{ busy?: boolean; ok?: boolean; text?: string }>({})

  async function run() {
    if (!window.confirm('T’i rendis të gjitha produktet sipas brendit (A→Z)? Renditja aktuale me dorë zëvendësohet; brenda çdo brendi ruhet radha që kanë tash.')) return
    setState({ busy: true })
    try {
      const res = await fetch('/tools/sort-products-by-brand', { method: 'POST' })
      const json = (await res.json()) as { ok?: boolean; count?: number; brands?: number; error?: string }
      if (!json.ok) return setState({ ok: false, text: json.error || 'Renditja dështoi.' })
      setState({ ok: true, text: `U renditën ${json.count} produkte në ${json.brands} brende. Po rifreskohet…` })
      setTimeout(() => window.location.reload(), 900)
    } catch {
      setState({ ok: false, text: 'S’u lidh me serverin. Provoni prapë.' })
    }
  }

  return (
    <div className="fk-sort-brand" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', margin: '0 0 16px' }}>
      <button type="button" className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }} disabled={state.busy} onClick={run}>
        {state.busy ? 'Duke renditur…' : 'Rendit sipas brendit'}
      </button>
      <span style={{ fontSize: 13, opacity: 0.7 }}>Pastaj mund t’i lëvizësh me dorezën ⠿ — Shop-i ndjek të njëjtën radhë.</span>
      {state.text && (
        <span style={{ fontSize: 13, fontWeight: 500, color: state.ok ? 'var(--theme-success-500, #16a34a)' : 'var(--theme-error-500, #dc2626)' }}>
          {state.text}
        </span>
      )}
    </div>
  )
}
