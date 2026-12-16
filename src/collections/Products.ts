import type { CollectionConfig, FieldAccess, Where } from 'payload'
import { hiddenForAgents, isAdminUser, isSalesUser, isStaffUser, publicReadAdminWrite } from '../access/isAdmin'
import { panelOnly } from '../lib/commission'
import { seoField } from '../fields/seo'
import { statusForQuantity } from '../lib/productHealth'

// Internal product data: purchase price only for admins; LOT/expiry for staff (admins + editors).
const adminOnly: FieldAccess = ({ req }) => isAdminUser(req)
const staffOnly: FieldAccess = ({ req }) => isStaffUser(req)

export const Products: CollectionConfig = {
  slug: 'products',
  labels: { singular: 'Produkt', plural: 'Produktet' },
  // Drag and drop in the list (handle on the left) sets the order in the shop.
  orderable: true,
  admin: {
    useAsTitle: 'name',
    group: 'Katalogu',
    hidden: hiddenForAgents,
    defaultColumns: ['thumb', 'name', 'brand', 'price', 'stockStatus', 'seoScore', 'visible'],
    // The whole catalogue on one page, so drag-and-drop works across all products.
    pagination: { defaultLimit: 500, limits: [50, 100, 200, 500] },
    components: { beforeListTable: ['./components/admin/SortByBrandButton#SortByBrandButton'] },
    description: 'Çdo produkt që shfaqet në katalog, në faqen e brendit dhe në kërkim. Tërhiqi me dorezën majtas për t’i renditur në Shop.',
  },
  versions: { maxPerDoc: 10 },
  hooks: {
    // With a tracked quantity the status follows it (0 → Pa stok, ≤ kufiri → Pak në stok).
    // "Me porosi" is a manual choice and is never overwritten.
    beforeChange: [
      ({ data, originalDoc }) => {
        const qty = data.stockQuantity !== undefined ? data.stockQuantity : originalDoc?.stockQuantity
        const status = data.stockStatus ?? originalDoc?.stockStatus
        if (typeof qty === 'number' && status !== 'preorder') {
          data.stockStatus = statusForQuantity(qty, data.lowStockThreshold ?? originalDoc?.lowStockThreshold)
        }
        return data
      },
      // A product that had no price and gets one leaves "Kërko ofertë" by itself — the office
      // kept forgetting to untick "Vetëm me ofertë" and the price never showed on the website.
      ({ data, originalDoc, operation }) => {
        const hadPrice = typeof originalDoc?.price === 'number' && originalDoc.price > 0
        const gotPrice = typeof data.price === 'number' && data.price > 0
        if (operation === 'update' && !hadPrice && gotPrice && originalDoc?.quoteOnly === true && data.quoteOnly !== false) {
          data.quoteOnly = false
        }
        return data
      },
    ],
  },
  access: {
    ...publicReadAdminWrite,
    // Hidden products stay out of the public REST API; staff and managers still see them
    // (a manager saving an order with a hidden product would otherwise fail validation).
    read: ({ req }) =>
      isStaffUser(req) || isSalesUser(req)
        ? true
        : ({
            and: [
              { visible: { not_equals: false } },
              { agentOnly: { not_equals: true } },
              { 'brand.visible': { not_equals: false } },
              { 'category.visible': { not_equals: false } },
            ],
          } as Where),
  },
  fields: [
    {
      name: 'visible',
      type: 'checkbox',
      defaultValue: true,
      label: 'I dukshëm në faqe',
      admin: { position: 'sidebar', description: 'Hiqe tikun për ta fshehur pa e fshirë. Produktet “Vetëm në katalogun e agjentëve” dalin te tableti edhe pa këtë tik.' },
    },
    {
      name: 'readiness',
      type: 'ui',
      admin: { position: 'sidebar', components: { Field: './components/admin/ProductAdmin#SeoChecklist' } },
    },
    {
      name: 'commissionRate',
      type: 'number',
      min: 0,
      max: 100,
      label: 'Komisioni i agjentit (%)',
      // Internal: never sent to the public site or the REST API for visitors.
      access: { read: panelOnly, create: ({ req }) => isAdminUser(req), update: ({ req }) => isAdminUser(req) },
      admin: { position: 'sidebar', description: 'Bosh = vlen komisioni standard i agjentit.' },
    },
    {
      name: 'quoteOnly',
      type: 'checkbox',
      defaultValue: false,
      label: 'Vetëm me ofertë (pa çmim publik)',
      admin: { position: 'sidebar', description: 'Në vend të çmimit, klientët shohin “Kërko ofertë”. Hiqet vetë kur një produkti pa çmim i vendoset çmimi.' },
    },
    {
      name: 'bestSeller',
      type: 'checkbox',
      defaultValue: false,
      label: 'Më i shituri',
      admin: { position: 'sidebar', description: 'Shfaqet në seksionin “Më të shiturat” të Ballinës.' },
    },
    {
      name: 'newArrival',
      type: 'checkbox',
      defaultValue: false,
      label: 'Produkt i ri',
      admin: { position: 'sidebar', description: 'Shfaqet në seksionin “Të rejat” të Ballinës.' },
    },
    // Columns for the product list only (they store nothing).
    {
      name: 'thumb',
      type: 'ui',
      label: 'Foto',
      admin: { components: { Field: false, Cell: './components/admin/ProductAdmin#ProductThumbCell' } },
    },
    {
      name: 'seoScore',
      type: 'ui',
      label: 'SEO',
      admin: { components: { Field: false, Cell: './components/admin/ProductAdmin#SeoCell' } },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Bazë',
          fields: [
            {
              // Up top so the office sees them at once: where the product is sold and how.
              type: 'collapsible',
              label: 'Agjentët: ku shitet dhe si shitet',
              admin: { initCollapsed: false },
              fields: [
                {
                  // Shown in the agents' tablet catalogue (/agjent) but never on the website.
                  name: 'agentOnly',
                  type: 'checkbox',
                  defaultValue: false,
                  label: 'Vetëm në katalogun e agjentëve',
                  admin: { description: 'Me tik: produkti NUK del në faqe — vetëm te tableti i agjentëve (fillers-ks.com/agjent).' },
                },
                {
                  // Price shown and used only on the agents' tablet — e.g. a "Kërko ofertë" product that has
                  // no price on the website. Never sent to the website or the public API.
                  name: 'agentPrice',
                  type: 'number',
                  min: 0,
                  label: 'Çmimi në katalogun e agjentëve (€)',
                  access: { read: panelOnly },
                  admin: { description: 'Del vetëm te tableti. Bosh = i njëjti çmim si në faqe. Për produktet pa çmim në faqe (Kërko ofertë), shkruaje këtu.' },
                },
                {
                  // Cannulas, needles…: the agent can sell a whole box or single pieces.
                  type: 'row',
                  fields: [
                    {
                      name: 'sellByPiece',
                      type: 'checkbox',
                      defaultValue: false,
                      label: 'Shitet edhe me copë (jo vetëm me kuti)',
                      admin: { description: 'P.sh. kanyla, gjilpëra: agjenti zgjedh “Kuti” ose “Copë”. Çmimi te “Çmimi dhe stoku” vlen për kutinë.' },
                    },
                    {
                      name: 'piecesPerBox',
                      type: 'number',
                      min: 1,
                      label: 'Copë në një kuti',
                      admin: { condition: (data) => Boolean(data?.sellByPiece) },
                    },
                    {
                      name: 'piecePrice',
                      type: 'number',
                      min: 0,
                      label: 'Çmimi për copë (€)',
                      admin: { condition: (data) => Boolean(data?.sellByPiece), description: 'Bosh = çmimi i kutisë ÷ copët në kuti.' },
                    },
                  ],
                },
              ],
            },
            {
              name: 'name',
              type: 'text',
              required: true,
              label: 'Emri i produktit',
              admin: { components: { Cell: './components/admin/ProductAdmin#ProductNameCell' } },
            },
            {
              name: 'slug',
              type: 'text',
              required: true,
              unique: true,
              index: true,
              label: 'Adresa në lidhje (slug)',
              admin: {
                description: 'Pjesa e lidhjes, p.sh. juvederm-voluma. Vetëm shkronja të vogla, numra dhe viza — pa hapësira.',
              },
            },
            {
              type: 'row',
              fields: [
                { name: 'brand', type: 'relationship', relationTo: 'brands', required: true, label: 'Brendi' },
                { name: 'category', type: 'relationship', relationTo: 'categories', required: true, label: 'Kategoria' },
                {
                  name: 'size',
                  type: 'text',
                  label: 'Madhësia / doza',
                  admin: { description: 'P.sh. 1 ml, 2 × 1.1 ml, 50 gjilpëra.' },
                },
              ],
            },
            {
              name: 'description',
              type: 'textarea',
              required: true,
              localized: true,
              label: 'Përshkrimi i shkurtër',
              admin: {
                description:
                  'Dy-tre fjali që dalin pranë çmimit. Teksti i gjatë dhe specifikat shkojnë te skeda “Detajet”. Shkruaje veç për shqip dhe veç për anglisht (ndërro gjuhën lart djathtas).',
              },
            },
            {
              name: 'images',
              type: 'upload',
              relationTo: 'media',
              hasMany: true,
              label: 'Fotot e produktit',
              admin: { description: 'Foto e parë është ajo kryesore. Ngarko foto të qarta, me sfond të pastër.' },
            },
          ],
        },
        {
          label: 'Detajet',
          description:
            'Del në faqen e produktit nën foto, te “Detajet e produktit”. Shkruaje veç për shqip dhe veç për anglisht (ndërro gjuhën lart djathtas) — nëse anglishtja mbetet bosh, del teksti shqip.',
          fields: [
            {
              name: 'details',
              type: 'richText',
              localized: true,
              label: 'Përshkrimi i plotë',
              admin: {
                description:
                  'Teksti i gjatë: çka është, për çka përdoret, rezultatet, si aplikohet, përmbajtja e paketimit. Mund të vendosësh tituj, lista, tekst të trashë dhe lidhje.',
              },
            },
            {
              name: 'specs',
              type: 'array',
              label: 'Specifikat',
              labels: { singular: 'Specifikë', plural: 'Specifikat' },
              admin: {
                description: 'Tabela e shkurtër poshtë tekstit. P.sh. Përbërësi → Acid hialuronik · Përqendrimi → 20 mg/ml · Lidokaina → Po 0.3%.',
                initCollapsed: false,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'label', type: 'text', required: true, localized: true, label: 'Emërtimi', admin: { width: '40%' } },
                    { name: 'value', type: 'text', required: true, localized: true, label: 'Vlera', admin: { width: '60%' } },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Çmimi dhe stoku',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'price',
                  type: 'number',
                  defaultValue: 0,
                  label: 'Çmimi (€)',
                  admin: { description: 'Lëre 0 nëse produkti shitet vetëm me ofertë.' },
                },
                {
                  name: 'compareAtPrice',
                  type: 'number',
                  min: 0,
                  label: 'Çmimi i vjetër (€)',
                  admin: { description: 'Për zbritje: shfaqet i vizatuar mbi çmimin e ri. Bosh = pa zbritje.' },
                },
                {
                  name: 'costPrice',
                  type: 'number',
                  min: 0,
                  label: 'Çmimi i blerjes (€)',
                  access: { read: adminOnly, create: adminOnly, update: adminOnly },
                  admin: { description: 'Vetëm për ty — nuk del askund në faqe. Llogarit marzhën.' },
                },
              ],
            },
            { name: 'margin', type: 'ui', admin: { components: { Field: './components/admin/ProductAdmin#MarginInfo' } } },
            {
              type: 'row',
              fields: [
                {
                  name: 'stockQuantity',
                  type: 'number',
                  label: 'Sasia në stok (copë)',
                  admin: { description: 'Bosh = nuk numërohet. Me sasi, statusi ndryshon vetë dhe çdo porosi e zbret. Për produktet me copë: numëro kutitë (copët zbresin pjesë kutie).' },
                },
                {
                  name: 'lowStockThreshold',
                  type: 'number',
                  min: 0,
                  defaultValue: 5,
                  label: '“Pak në stok” kur mbeten',
                  admin: { description: 'P.sh. 5 copë ose më pak.' },
                },
                {
                  name: 'stockStatus',
                  type: 'select',
                  defaultValue: 'in_stock',
                  label: 'Statusi i stokut',
                  admin: {
                    description: 'Vendoset vetë kur ka sasi; “Me porosi” mbetet siç e zgjedh.',
                    components: { Cell: './components/admin/ProductAdmin#StockCell' },
                  },
                  options: [
                    { label: 'Në stok', value: 'in_stock' },
                    { label: 'Pak në stok', value: 'low_stock' },
                    { label: 'Pa stok', value: 'out_of_stock' },
                    { label: 'Me porosi (vjen së shpejti)', value: 'preorder' },
                  ],
                },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'sku', type: 'text', label: 'Kodi (SKU)', admin: { description: 'Kodi i brendshëm ose i prodhuesit.' } },
                { name: 'barcode', type: 'text', label: 'Barkodi (EAN)', admin: { description: 'Numri nën barkodin e kutisë.' } },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'lotNumber',
                  type: 'text',
                  label: 'LOT aktual',
                  access: { read: staffOnly },
                  admin: { description: 'Numri i serisë që po shitet tani (i brendshëm).' },
                },
                {
                  name: 'expiryDate',
                  type: 'date',
                  label: 'Skadon më',
                  access: { read: staffOnly },
                  admin: {
                    date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' },
                    description: 'Skadenca e LOT-it aktual (e brendshme).',
                  },
                },
              ],
            },
          ],
        },
        {
          label: 'SEO (Google)',
          fields: [seoField('P.sh. “Juvederm Voluma 2×1ml — filler për volum, çmimi në Kosovë”.')],
        },
      ],
    },
  ],
}
