import { APIError, type CollectionConfig } from 'payload'
import { emailContactReply } from '../lib/email'
import { hiddenForNonManagers, isAdmin, isSales } from '../access/isAdmin'

// Messages from the public contact form. Created only by the server action (Local API),
// so REST create stays admin-only and can't be used to spam the inbox.
export const ContactMessages: CollectionConfig = {
  slug: 'contact-messages',
  labels: { singular: 'Mesazh', plural: 'Mesazhet' },
  admin: {
    useAsTitle: 'name',
    group: 'Mesazhet',
    hidden: hiddenForNonManagers,
    defaultColumns: ['name', 'clinicName', 'phone', 'status', 'contactActions', 'createdAt'],
    description: 'Mesazhet nga forma e kontaktit në faqe. Ndrysho statusin kur t’i përgjigjesh.',
  },
  access: { read: isSales, create: isAdmin, update: isSales, delete: isAdmin },
  hooks: {
    // "Dërgo përgjigjen me email" ticked + a reply written → the email goes to the sender, the message
    // becomes "U përgjigj". If the email can't be sent the save fails, so nothing is marked replied by mistake.
    beforeChange: [
      async ({ data, originalDoc, operation }) => {
        if (operation !== 'update' || !data.sendReply) return data
        const text = String(data.replyText ?? '').trim()
        if (!text) throw new APIError('Shkruani përgjigjen para se ta dërgoni.', 400)
        const to = data.email ?? originalDoc?.email
        const result = await emailContactReply({ to, reply: text, original: String(data.message ?? originalDoc?.message ?? ''), name: String(data.name ?? originalDoc?.name ?? '') })
        if (!result.ok) throw new APIError(result.error ?? 'Email-i s’u dërgua.', 400)
        return { ...data, sendReply: false, status: 'replied', repliedAt: new Date().toISOString() }
      },
    ],
  },
  fields: [
    {
      name: 'status',
      type: 'select',
      defaultValue: 'new',
      label: 'Statusi',
      admin: { position: 'sidebar' },
      options: [
        { label: 'I ri', value: 'new' },
        { label: 'I lexuar', value: 'read' },
        { label: 'U përgjigj', value: 'replied' },
      ],
    },
    {
      name: 'contactActions',
      type: 'ui',
      label: 'Kontakto',
      admin: { components: { Field: './components/admin/ContactReplyButtons#ContactReplyButtons', Cell: './components/admin/ContactReplyButtons#ContactReplyCell' } },
    },
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', required: true, label: 'Emri' },
        { name: 'clinicName', type: 'text', label: 'Klinika' },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'email', type: 'email', required: true, label: 'Email' },
        { name: 'phone', type: 'text', label: 'Telefoni' },
      ],
    },
    { name: 'message', type: 'textarea', required: true, label: 'Mesazhi', admin: { rows: 8 } },
    {
      type: 'collapsible',
      label: 'Përgjigju nga këtu (email i dërguar nga faqja) — opsionale',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'replyText',
          type: 'textarea',
          label: 'Përgjigjja',
          admin: { rows: 6, description: 'Shkruani përgjigjen, vendosni tikun poshtë dhe shtypni Ruaj. Klienti e merr në email; kur ai t’ju përgjigjet, përgjigjja vjen te email-i i njoftimeve.' },
        },
        { name: 'sendReply', type: 'checkbox', defaultValue: false, label: 'Dërgo përgjigjen me email te klienti kur ta ruaj' },
        { name: 'repliedAt', type: 'date', label: 'U përgjigj më', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
      ],
    },
  ],
}
