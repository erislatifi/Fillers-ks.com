'use client'

import { useState } from 'react'

// Cilësimet e faqes → Email-i: sends a test email with the saved SMTP settings.
export function EmailTestButton() {
  const [state, setState] = useState<{ busy?: boolean; ok?: boolean; text?: string }>({})

  async function send() {
    setState({ busy: true })
    try {
      const res = await fetch('/tools/test-email', { method: 'POST' })
      const json = (await res.json()) as { ok?: boolean; to?: string; error?: string }
      setState(json.ok ? { ok: true, text: `U dërgua te ${json.to}. Kontrolloni inbox-in (edhe Spam).` } : { ok: false, text: json.error })
    } catch {
      setState({ ok: false, text: 'S’u lidh me serverin. Provoni prapë.' })
    }
  }

  return (
    <div style={{ margin: '8px 0 24px' }}>
      <button type="button" className="btn btn--style-primary btn--size-medium" style={{ margin: 0 }} disabled={state.busy} onClick={send}>
        {state.busy ? 'Duke dërguar…' : 'Dërgo email provë'}
      </button>
      <p style={{ margin: '8px 0 0', fontSize: 13, opacity: 0.75 }}>Ruani cilësimet para provës — prova përdor vlerat e ruajtura.</p>
      {state.text && (
        <p style={{ margin: '10px 0 0', fontSize: 14, fontWeight: 500, color: state.ok ? 'var(--theme-success-500, #16a34a)' : 'var(--theme-error-500, #dc2626)' }}>
          {state.text}
        </p>
      )}
    </div>
  )
}
