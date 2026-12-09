import type { CollectionConfig } from 'payload'
import { hiddenForEditors, isAdmin } from '../access/isAdmin'

// Phones/computers where an admin or manager turned on "Njoftimet në telefon" (Paneli → Aktivizo).
// Rows are created by /tools/push/subscribe and removed when the browser says the subscription is gone.
export const PushSubscriptions: CollectionConfig = {
  slug: 'push-subscriptions',
  labels: { singular: 'Pajisje për njoftime', plural: 'Pajisjet për njoftime' },
  admin: {
    group: 'Administrimi',
    hidden: hiddenForEditors,
    useAsTitle: 'device',
    defaultColumns: ['device', 'user', 'createdAt'],
    description: 'Telefonat ku janë aktivizuar njoftimet për porositë e reja. Fshije një rresht që ajo pajisje të mos marrë më njoftime.',
  },
  access: { read: isAdmin, create: () => false, update: () => false, delete: isAdmin },
  fields: [
    { name: 'device', type: 'text', label: 'Pajisja', admin: { readOnly: true } },
    { name: 'user', type: 'relationship', relationTo: 'users', label: 'Përdoruesi', admin: { readOnly: true } },
    { name: 'endpoint', type: 'text', required: true, unique: true, index: true, admin: { hidden: true } },
    { name: 'p256dh', type: 'text', required: true, admin: { hidden: true } },
    { name: 'auth', type: 'text', required: true, admin: { hidden: true } },
  ],
}
