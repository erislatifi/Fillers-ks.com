'use client'

import { useState } from 'react'
import { FieldLabel, useField } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'

// A text field shown as dots (the SMTP password), with a "Shfaq" toggle.
export const PasswordField: TextFieldClientComponent = ({ field, path }) => {
  const { value, setValue } = useField<string>({ path: path ?? field.name })
  const [visible, setVisible] = useState(false)
  return (
    <div className="field-type text" style={{ flex: 1 }}>
      <FieldLabel label={field.label} path={path} />
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          type={visible ? 'text' : 'password'}
          autoComplete="new-password"
          value={value ?? ''}
          onChange={(e) => setValue(e.target.value)}
          style={{ flex: 1 }}
        />
        <button type="button" className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }} onClick={() => setVisible((v) => !v)}>
          {visible ? 'Fshih' : 'Shfaq'}
        </button>
      </div>
    </div>
  )
}
