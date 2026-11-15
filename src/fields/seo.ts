import type { GroupField } from 'payload'

/**
 * "SEO (Google)" — optional title/description that replace the automatic ones in Google
 * and when a link is shared. Empty = the page builds them itself (src/lib/seo.ts).
 */
export const seoField = (hint: string): GroupField => ({
  name: 'seo',
  type: 'group',
  label: 'SEO (Google)',
  admin: {
    description: `Si duket kjo faqe në Google. Lëre bosh — faqja i krijon vetë nga emri dhe përshkrimi. ${hint}`,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: 'Titulli në Google',
      admin: { description: 'Rreth 50–60 shkronja. “| Fillers Kosovo” shtohet vetë në fund.' },
    },
    {
      name: 'description',
      type: 'textarea',
      localized: true,
      label: 'Përshkrimi në Google',
      admin: { description: 'Rreth 140–160 shkronja: çka është, për kë, pse te ne.' },
    },
  ],
})
