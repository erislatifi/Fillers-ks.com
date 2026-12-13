'use client'

import React from 'react'
import { useDocumentInfo, useField, useFormFields } from '@payloadcms/ui'

// Kosovo numbers: "044 123 456", "+383 44 123 456", "0044…" → 38344123456 (what wa.me needs).
export function whatsappNumber(phone?: string | null) {
  let d = String(phone ?? '').replace(/\D/g, '')
  if (d.length < 6) return null
  if (d.startsWith('00')) d = d.slice(2)
  else if (d.startsWith('0')) d = `383${d.slice(1)}`
  else if (d.length <= 9) d = `383${d}`
  return d
}

type Msg = { name?: string; clinicName?: string; email?: string; phone?: string; message?: string }

function links(m: Msg) {
  const hello = `Përshëndetje ${m.name ?? ''}, faleminderit që na kontaktuat — Fillers Kosovo.`.replace('  ', ' ')
  const wa = whatsappNumber(m.phone)
  return {
    wa: wa ? `https://wa.me/${wa}?text=${encodeURIComponent(hello)}` : null,
    tel: m.phone ? `tel:${String(m.phone).replace(/[^\d+]/g, '')}` : null,
    mail: m.email
      ? `mailto:${m.email}?subject=${encodeURIComponent('Përgjigje nga Fillers Kosovo')}&body=${encodeURIComponent(`${hello}\n\n\n— Mesazhi juaj:\n${m.message ?? ''}`)}`
      : null,
  }
}

/** On a message: three big buttons (WhatsApp / call / email). Tapping one also marks the message "U përgjigj". */
export function ContactReplyButtons() {
  const { id } = useDocumentInfo()
  const name = useFormFields(([f]) => f.name?.value as string | undefined)
  const email = useFormFields(([f]) => f.email?.value as string | undefined)
  const phone = useFormFields(([f]) => f.phone?.value as string | undefined)
  const message = useFormFields(([f]) => f.message?.value as string | undefined)
  const { setValue: setStatus } = useField<string>({ path: 'status' })
  const l = links({ name, email, phone, message })

  async function markReplied() {
    setStatus('replied')
    if (id) {
      await fetch(`/api/contact-messages/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: 'replied' }),
      }).catch(() => {})
    }
  }

  const btn = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 48, padding: '0 22px', fontSize: 16, fontWeight: 600, borderRadius: 10, textDecoration: 'none' } as const
  return (
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '4px 0 24px' }}>
      {l.wa && (
        <a href={l.wa} target="_blank" rel="noreferrer" onClick={markReplied} style={{ ...btn, background: '#25D366', color: '#fff' }}>
          Përgjigju në WhatsApp
        </a>
      )}
      {l.tel && (
        <a href={l.tel} onClick={markReplied} className="btn btn--style-secondary" style={{ ...btn, margin: 0 }}>
          Telefono
        </a>
      )}
      {l.mail && (
        <a href={l.mail} onClick={markReplied} className="btn btn--style-secondary" style={{ ...btn, margin: 0 }}>
          Përgjigju me email
        </a>
      )}
    </div>
  )
}

/** In the list: quick WhatsApp / email links per row. */
export function ContactReplyCell({ rowData }: { rowData?: Msg }) {
  const l = links(rowData ?? {})
  const stop = (e: React.MouseEvent) => e.stopPropagation()
  return (
    <span style={{ display: 'inline-flex', gap: 10 }}>
      {l.wa && (
        <a href={l.wa} target="_blank" rel="noreferrer" onClick={stop}>
          WhatsApp
        </a>
      )}
      {l.mail && (
        <a href={l.mail} onClick={stop}>
          Email
        </a>
      )}
    </span>
  )
}
