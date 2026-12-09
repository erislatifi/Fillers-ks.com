'use client'

import React, { useEffect, useState } from 'react'

// Dashboard card "Njoftimet në telefon": turns on phone notifications for new orders on this device.
// Android/computer: works in Chrome/Edge/Firefox right away. iPhone: only from the admin added to the
// Home Screen (Safari → Share → Add to Home Screen), iOS 16.4+.

type State = 'loading' | 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on'

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

function deviceName() {
  const ua = navigator.userAgent
  const kind = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Pajisje'
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : ''
  return [kind, browser].filter(Boolean).join(' · ')
}

async function post(body: unknown) {
  const res = await fetch('/tools/push', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return res.json().catch(() => ({}))
}

async function registration() {
  return navigator.serviceWorker.register('/admin-sw.js', { scope: '/admin' })
}

export function PushToggle() {
  const [state, setState] = useState<State>('loading')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    if (!supported) {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
      setState(ios ? 'ios-install' : 'unsupported')
      return
    }
    if (Notification.permission === 'denied') return setState('denied')
    registration()
      .then((reg) => reg.pushManager.getSubscription())
      .then(async (sub) => {
        if (!sub) return setState('off')
        // Make sure the server still has this device (e.g. after a database restore).
        await post({ action: 'subscribe', subscription: sub.toJSON(), device: deviceName() })
        setState('on')
      })
      .catch(() => setState('unsupported'))
  }, [])

  async function enable() {
    setBusy(true)
    setMessage(null)
    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        setState(permission === 'denied' ? 'denied' : 'off')
        return
      }
      const reg = await registration()
      await navigator.serviceWorker.ready
      const { publicKey } = await fetch('/tools/push', { credentials: 'include' }).then((r) => r.json())
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) }))
      const res = await post({ action: 'subscribe', subscription: sub.toJSON(), device: deviceName() })
      if (!res.ok) throw new Error(res.error || 'error')
      setState('on')
      setMessage('✓ U aktivizua. Shtyp “Dërgo provë” për ta parë.')
    } catch {
      setMessage('✗ S’u aktivizua — provo prapë.')
    } finally {
      setBusy(false)
    }
  }

  async function disable() {
    setBusy(true)
    setMessage(null)
    try {
      const reg = await registration()
      const sub = await reg.pushManager.getSubscription()
      if (sub) {
        await post({ action: 'unsubscribe', endpoint: sub.endpoint })
        await sub.unsubscribe()
      }
      setState('off')
    } finally {
      setBusy(false)
    }
  }

  async function test() {
    setBusy(true)
    setMessage(null)
    const res = await post({ action: 'test' })
    setMessage(res.ok ? '✓ Njoftimi provë u dërgua.' : '✗ Njoftimi s’arriti — çaktivizoje dhe aktivizoje prapë.')
    setBusy(false)
  }

  if (state === 'loading') return null

  return (
    <section className={`fk-push fk-push--${state}`}>
      <div className="fk-push__text">
        <strong>🔔 Njoftimet për porosi të reja në këtë pajisje</strong>
        {state === 'on' && <span>Aktive — çdo porosi e re (nga faqja ose agjentët) të vjen si njoftim.</span>}
        {state === 'off' && <span>Merr njoftim në telefon sa herë vjen një porosi, pa e hapur faqen.</span>}
        {state === 'denied' && (
          <span>Njoftimet janë bllokuar për këtë faqe. Lejoji te cilësimet e shfletuesit (ikona e drynit pranë adresës → Njoftimet → Lejo), pastaj rifresko.</span>
        )}
        {state === 'ios-install' && (
          <span>
            Në iPhone: hape këtë faqe në Safari, shtyp <b>Share</b> → <b>Add to Home Screen</b>, pastaj hape adminin nga ikona e re dhe aktivizo këtu.
          </span>
        )}
        {state === 'unsupported' && <span>Ky shfletues s’i mbështet njoftimet. Përdor Chrome (Android) ose Safari nga Home Screen (iPhone).</span>}
        {message && <em>{message}</em>}
      </div>
      <div className="fk-push__actions">
        {state === 'off' && (
          <button type="button" className="fk-btn fk-btn--primary" disabled={busy} onClick={enable}>
            {busy ? 'Duke aktivizuar…' : 'Aktivizo njoftimet'}
          </button>
        )}
        {state === 'on' && (
          <>
            <button type="button" className="fk-btn fk-btn--primary" disabled={busy} onClick={test}>
              Dërgo provë
            </button>
            <button type="button" className="fk-btn fk-btn--ghost" disabled={busy} onClick={disable}>
              Çaktivizo
            </button>
          </>
        )}
      </div>
    </section>
  )
}

/** Admin-wide: lets phones add /admin to the Home Screen as an app (needed for iPhone notifications). */
export function AdminPwa({ children }: { children?: React.ReactNode }) {
  useEffect(() => {
    const add = (tag: string, attrs: Record<string, string>) => {
      const key = Object.entries(attrs)[0]
      if (document.head.querySelector(`${tag}[${key[0]}="${key[1]}"]`)) return
      const el = document.createElement(tag)
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
      document.head.appendChild(el)
    }
    add('link', { rel: 'manifest', href: '/admin.webmanifest' })
    add('link', { rel: 'apple-touch-icon', href: '/brand/icon-180.png' })
    add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' })
    add('meta', { name: 'apple-mobile-web-app-title', content: 'Fillers Admin' })
    add('meta', { name: 'theme-color', content: '#14121a' })
  }, [])
  return <>{children}</>
}
