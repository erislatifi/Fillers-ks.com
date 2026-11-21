import type { CollectionConfig } from 'payload'
import { publicReadAdminWrite, hiddenForAgents } from '../access/isAdmin'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Foto', plural: 'Fotot' },
  admin: {
    group: 'Media',
    hidden: hiddenForAgents,
    description: 'Biblioteka e fotove — ngarko këtu një herë, pastaj zgjidhi te produktet, brendet dhe artikujt.',
  },
  access: publicReadAdminWrite,
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
      localized: true,
      label: 'Përshkrimi i fotos',
      admin: { description: 'Shkruaj shkurt çfarë shihet në foto — ndihmon Google-in dhe përdoruesit me lexues ekrani.' },
    },
  ],
  upload: {
    staticDir: '../public/media',
    imageSizes: [
      { name: 'thumbnail', width: 400, height: 400, position: 'centre' },
      { name: 'card', width: 800, height: 1000, position: 'centre' },
      { name: 'hero', width: 1600, height: 2000, position: 'centre' },
      // Product photos: the whole picture (never cropped, never enlarged), max 1400 px.
      { name: 'product', width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true },
    ],
    mimeTypes: ['image/*'],
  },
}
