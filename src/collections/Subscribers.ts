import type { CollectionConfig } from 'payload'
import { hiddenForNonManagers, isAdmin, isSales } from '../access/isAdmin'

// Newsletter sign-ups from the footer and homepage forms (server action only).
export const Subscribers: CollectionConfig = {
  slug: 'subscribers',
  labels: { singular: 'Abonent', plural: 'Abonentët (newsletter)' },
  admin: {
    useAsTitle: 'email',
    group: 'Mesazhet',
    hidden: hiddenForNonManagers,
    defaultColumns: ['email', 'locale', 'createdAt'],
    description: 'Email-at që janë regjistruar për newsletter nga faqja.',
  },
  access: { read: isSales, create: isAdmin, update: isSales, delete: isAdmin },
  fields: [
    { name: 'email', type: 'email', required: true, unique: true, label: 'Email' },
    {
      name: 'locale',
      type: 'select',
      defaultValue: 'sq',
      label: 'Gjuha',
      admin: { position: 'sidebar' },
      options: [
        { label: 'Shqip', value: 'sq' },
        { label: 'English', value: 'en' },
      ],
    },
  ],
}
