'use client'

import React, { useMemo, useState } from 'react'

export type NordicRow = {
  slug: string
  id: number
  name: string
  brand: string
  current: string | null
  currentCount: number
  alreadyNordic: boolean
  nordicName: string
  nordicLink: string
  nordicImage: string
  nordicCount: number
  sure: boolean
}

type Result = { status: 'updated' | 'error'; note?: string }

const box: React.CSSProperties = {
  width: 72,
  height: 72,
  borderRadius: 10,
  background: '#fff',
  border: '1px solid var(--theme-elevation-150)',
  objectFit: 'contain',
  padding: 4,
  display: 'block',
}

/** The comparison table + "Ndërro fotot" for Katalogu → Fotot nga Nordic MS. */
export function NordicPhotosRunner({ rows, missing }: { rows: NordicRow[]; missing: { id: number; name: string; brand: string; hasPhoto: boolean }[] }) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(rows.filter((r) => r.sure && !r.alreadyNordic).map((r) => r.slug)))
  const [results, setResults] = useState<Record<string, Result>>({})
  const [running, setRunning] = useState(false)
  const [done, setDone] = useState(0)

  const toCheck = rows.filter((r) => !r.sure)
  const total = selected.size
  const changed = useMemo(() => Object.values(results).filter((r) => r.status === 'updated').length, [results])
  const failed = useMemo(() => Object.values(results).filter((r) => r.status === 'error').length, [results])

  const toggle = (slug: string) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(slug)) n.delete(slug)
      else n.add(slug)
      return n
    })

  async function run() {
    const slugs = rows.filter((r) => selected.has(r.slug)).map((r) => r.slug)
    setRunning(true)
    setDone(0)
    for (let i = 0; i < slugs.length; i += 3) {
      const batch = slugs.slice(i, i + 3)
      try {
        const res = await fetch('/tools/nordic-photos', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slugs: batch }),
        })
        const json = await res.json().catch(() => ({ error: `Gabim ${res.status}` }))
        const lines: { status: Result['status']; note?: string }[] = json.lines ?? batch.map(() => ({ status: 'error', note: json.error }))
        setResults((r) => ({ ...r, ...Object.fromEntries(batch.map((slug, k) => [slug, lines[k] ?? { status: 'error' }])) }))
      } catch {
        setResults((r) => ({ ...r, ...Object.fromEntries(batch.map((slug) => [slug, { status: 'error' as const, note: 'Lidhja ra — provo prapë' }])) }))
      }
      setDone(Math.min(slugs.length, i + 3))
    }
    setRunning(false)
  }

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', margin: '8px 0 20px' }}>
        <span className="fk-note" style={{ margin: 0 }}>
          {rows.length} produkte me foto nga Nordic · {toCheck.length} për kontroll (pa tik) · {missing.length} pa foto nga Nordic (poshtë)
        </span>
        <button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => setSelected(new Set(rows.map((r) => r.slug)))} disabled={running}>
          Zgjidhi të gjitha
        </button>
        <button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => setSelected(new Set())} disabled={running}>
          Hiqi të gjitha
        </button>
        <button type="button" className="fk-btn" onClick={run} disabled={running || total === 0}>
          {running ? `Duke ndërruar… ${done}/${total}` : `Ndërro fotot e zgjedhura (${total})`}
        </button>
      </div>

      {Object.keys(results).length > 0 && !running && (
        <p className="fk-note" style={{ marginBottom: 16 }}>
          ✓ U ndërruan {changed} produkte{failed ? ` · ${failed} me problem (shih kolonën “Rezultati”)` : ''}. Bëj refresh në faqe për t’i parë.
        </p>
      )}

      <div className="fk-table-wrap">
        <table className="fk-table">
          <thead>
            <tr>
              <th style={{ width: 40 }} />
              <th>Produkti juaj</th>
              <th>Tani</th>
              <th>Nga Nordic</th>
              <th>Emri te Nordic</th>
              <th>Rezultati</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const res = results[r.slug]
              return (
                <tr key={r.slug} style={!r.sure ? { background: 'rgba(245, 158, 11, 0.08)' } : undefined}>
                  <td>
                    <input type="checkbox" checked={selected.has(r.slug)} disabled={running} onChange={() => toggle(r.slug)} style={{ width: 18, height: 18 }} />
                  </td>
                  <td>
                    <a href={`/admin/collections/products/${r.id}`} style={{ fontWeight: 600 }}>
                      {r.name}
                    </a>
                    <div style={{ fontSize: 12, color: 'var(--theme-elevation-500)' }}>{r.brand}</div>
                    {!r.sure && <div style={{ fontSize: 12, color: '#b45309', fontWeight: 600 }}>Kontrollo — jo plotësisht i njëjtë</div>}
                    {r.alreadyNordic && <div style={{ fontSize: 12, color: '#15803d' }}>Ka tashmë foto nga Nordic</div>}
                  </td>
                  <td>
                    {r.current ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.current} alt="" style={box} />
                    ) : (
                      <span style={{ ...box, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: 'var(--theme-elevation-500)' }}>pa foto</span>
                    )}
                  </td>
                  <td>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.nordicImage} alt="" style={box} loading="lazy" />
                    {r.nordicCount > 1 && <div style={{ fontSize: 11, color: 'var(--theme-elevation-500)' }}>+{r.nordicCount - 1} foto</div>}
                  </td>
                  <td>
                    <a href={r.nordicLink} target="_blank" rel="noreferrer">
                      {r.nordicName} ↗
                    </a>
                  </td>
                  <td style={{ fontWeight: 600, color: res ? (res.status === 'updated' ? '#15803d' : '#b91c1c') : 'var(--theme-elevation-500)' }}>
                    {res ? (res.status === 'updated' ? `✓ ${res.note ?? 'U ndërrua'}` : `✗ ${res.note ?? 'Gabim'}`) : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <h2 className="fk-dash__title" style={{ fontSize: 22, marginTop: 48 }}>
        Pa foto nga Nordic — ndreqi vetë ({missing.length})
      </h2>
      <p className="fk-note">
        Këto produkte s’janë në katalogun e Nordic MS (p.sh. Jeisys, Sunekos, Rejuran, Celmade). Kliko emrin dhe ngarko foton te
        “Fotot e produktit”.
      </p>
      <div className="fk-table-wrap">
        <table className="fk-table">
          <thead>
            <tr>
              <th>Brendi</th>
              <th>Produkti</th>
              <th>Foto tani</th>
            </tr>
          </thead>
          <tbody>
            {missing.map((m) => (
              <tr key={m.id}>
                <td>{m.brand}</td>
                <td>
                  <a href={`/admin/collections/products/${m.id}`} style={{ fontWeight: 600 }}>
                    {m.name}
                  </a>
                </td>
                <td style={{ color: m.hasPhoto ? '#15803d' : '#b91c1c', fontWeight: 600 }}>{m.hasPhoto ? 'Ka foto' : 'Pa foto'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
