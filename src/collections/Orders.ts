import type { AccessResult, CollectionConfig, FieldAccess } from 'payload'
import { hiddenForNonSales, isAdmin, isAgentUser, isSales, isSalesUser } from '../access/isAdmin'
import { applyCommission, panelOnly } from '../lib/commission'
import { syncStockWithOrder } from '../lib/stock'
import { countryOptions } from '../lib/countries'
import { notifyNewOrder } from '../lib/push'

// Internal fields: a logged-in clinic can read its own orders, but never these.
const staffOnly: FieldAccess = ({ req }) => isSalesUser(req)

function generateOrderNumber() {
  const now = new Date()
  const y = now.getFullYear().toString().slice(-2)
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const rand = Math.floor(1000 + Math.random() * 9000)
  return `FK-${y}${m}${d}-${rand}`
}

export const Orders: CollectionConfig = {
  slug: 'orders',
  labels: { singular: 'Porosi', plural: 'Porositë' },
  admin: {
    useAsTitle: 'orderNumber',
    group: 'Shitjet',
    hidden: hiddenForNonSales,
    defaultColumns: ['orderNumber', 'clinicName', 'status', 'agent', 'total', 'printActions', 'deliveryMethod', 'paymentMethod', 'createdAt'],
    components: {
      // Status tabs with counts + big buttons to move the ticked orders to a status at once.
      beforeListTable: ['./components/admin/OrderListTools#OrderQuickBar'],
    },
    description: 'Kërkesat që dërgojnë klinikat nga shporta. Hapi një porosi për ta konfirmuar dhe për të ndryshuar statusin.',
  },
  access: {
    // Orders are created only by server code (checkout action, agent tablet sync) through the Local API,
    // which skips this check. Closing it here stops anyone from POSTing fake orders to /api/orders.
    create: () => false,
    // Order contents include clinic contact details — staff see all, a customer only their own.
    read: ({ req }): AccessResult => {
      if (isSalesUser(req)) return true
      // A sales agent sees only the orders credited to them.
      if (isAgentUser(req)) return { agent: { equals: req.user!.id } }
      if (req.user?.collection === 'customers') return { customer: { equals: req.user.id } }
      return false
    },
    update: isSales,
    // Deleting an order stays with the administrator.
    delete: isAdmin,
  },
  hooks: {
    // Record every status change (and the initial "pending") with who made it and when.
    beforeChange: [
      ({ data, originalDoc, operation, req }) => {
        const status = data.status ?? originalDoc?.status ?? 'pending'
        if (operation === 'update' && status === originalDoc?.status) return data
        const history = data.statusHistory ?? originalDoc?.statusHistory ?? []
        data.statusHistory = [
          ...history,
          { status, changedAt: new Date().toISOString(), changedBy: req.user?.email ?? 'checkout' },
        ]
        return data
      },
      applyCommission,
    ],
    afterChange: [
      syncStockWithOrder,
      // Phone notification to admins/managers (Paneli → Njoftimet). Never blocks or breaks the order.
      ({ doc, operation, req }) => {
        if (operation === 'create') {
          void notifyNewOrder(req.payload, doc).catch((err) => console.error('order push failed', err))
        }
        return doc
      },
    ],
  },
  fields: [
    {
      // Top of the order page: invoice-like overview with status buttons and print links.
      name: 'summary',
      type: 'ui',
      admin: { components: { Field: './components/admin/OrderSummary#OrderSummary' }, disableListColumn: true },
    },
    {
      // List column only: "Fatura" / "Paketimi" links on every row.
      name: 'printActions',
      type: 'ui',
      label: 'Printo',
      admin: { components: { Field: false, Cell: './components/admin/OrderListTools#OrderPrintCell' } },
    },
    {
      name: 'printButtons',
      type: 'ui',
      admin: { position: 'sidebar', components: { Field: './components/admin/OrderPrintButtons#OrderPrintButtons' } },
    },
    {
      name: 'orderNumber',
      type: 'text',
      unique: true,
      label: 'Numri i porosisë',
      admin: { readOnly: true, position: 'sidebar' },
      hooks: {
        beforeValidate: [
          ({ value }) => value || generateOrderNumber(),
        ],
      },
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'pending',
      label: 'Statusi',
      admin: {
        position: 'sidebar',
        description: 'Në pritje → Konfirmuar → Gati (e paketuar, pret marrjen/korrierin) → Dorëzuar.',
        components: { Cell: './components/admin/OrderListTools#OrderStatusCell' },
      },
      options: [
        { label: 'Në pritje', value: 'pending' },
        { label: 'Konfirmuar', value: 'confirmed' },
        { label: 'Gati', value: 'ready' },
        { label: 'Dorëzuar', value: 'fulfilled' },
        { label: 'Anuluar', value: 'cancelled' },
      ],
    },
    {
      name: 'deliveryMethod',
      type: 'select',
      required: true,
      defaultValue: 'pickup',
      label: 'Mënyra e marrjes',
      admin: { position: 'sidebar' },
      options: [
        { label: 'Merret në zyrën tonë', value: 'pickup' },
        { label: 'Dërgesë me korrier', value: 'courier' },
      ],
    },
    {
      // `pickup` predates deliveryMethod and now means "paid at our office"; the value
      // is kept so older orders stay valid.
      name: 'paymentMethod',
      type: 'select',
      required: true,
      defaultValue: 'pickup',
      label: 'Mënyra e pagesës',
      admin: { position: 'sidebar' },
      options: [
        { label: 'Pagesë në zyrë', value: 'pickup' },
        { label: 'Transfer bankar', value: 'bank_transfer' },
        { label: 'Cash te korrieri', value: 'cash_on_delivery' },
      ],
    },
    {
      type: 'row',
      admin: { position: 'sidebar' },
      fields: [
        { name: 'subtotal', type: 'number', required: true, label: 'Produktet (€)' },
        {
          name: 'shippingCost',
          type: 'number',
          min: 0,
          label: 'Transporti (€)',
          admin: { description: 'Bosh = konfirmohet nga ekipi.' },
        },
      ],
    },
    {
      type: 'row',
      admin: { position: 'sidebar' },
      fields: [
        {
          name: 'discountPercent',
          type: 'number',
          min: 0,
          max: 100,
          label: 'Zbritja (%)',
          admin: { description: 'E dhënë nga agjenti (deri në kufirin e tij).' },
        },
        { name: 'discountAmount', type: 'number', min: 0, label: 'Zbritja (€)', admin: { readOnly: true } },
      ],
    },
    {
      name: 'total',
      type: 'number',
      label: 'Totali për pagesë (€)',
      admin: { position: 'sidebar', description: 'Produktet − zbritja + transporti.' },
    },
    {
      name: 'source',
      type: 'select',
      defaultValue: 'website',
      label: 'Burimi',
      admin: { position: 'sidebar', readOnly: true },
      options: [
        { label: 'Faqja (shporta)', value: 'website' },
        { label: 'Tableti i agjentit', value: 'agent_tablet' },
      ],
    },
    {
      name: 'visit',
      type: 'relationship',
      relationTo: 'visits',
      label: 'Vizita',
      access: { read: panelOnly },
      admin: { position: 'sidebar', readOnly: true, condition: (data) => Boolean(data?.visit) },
    },
    {
      type: 'row',
      admin: { position: 'sidebar', condition: (data) => Boolean(data?.signature) },
      fields: [
        { name: 'signature', type: 'upload', relationTo: 'media', label: 'Nënshkrimi i klinikës', admin: { readOnly: true } },
        { name: 'signedBy', type: 'text', label: 'Nënshkroi', admin: { readOnly: true } },
      ],
    },
    {
      // Set by the agent's tablet so an order synced twice (offline retries) is stored once.
      name: 'clientId',
      type: 'text',
      unique: true,
      index: true,
      admin: { hidden: true },
    },
    {
      // Set server-side at checkout when the clinic is logged in; empty for guest orders.
      name: 'customer',
      type: 'relationship',
      relationTo: 'customers',
      label: 'Llogaria e klientit',
      admin: { position: 'sidebar', description: 'Bosh nëse porosia u bë pa llogari.' },
    },
    {
      // Credited sales agent: from the clinic's assigned agent or the agent's link at checkout;
      // an admin can set or change it. Changing it re-applies that agent's rates.
      name: 'agent',
      type: 'relationship',
      relationTo: 'users',
      label: 'Agjenti i shitjes',
      filterOptions: { roles: { in: ['agent'] } },
      access: { read: panelOnly, update: ({ req }) => isSalesUser(req), create: ({ req }) => isSalesUser(req) },
      admin: {
        position: 'sidebar',
        description: 'Kujt i llogaritet komisioni për këtë porosi.',
        components: { Cell: './components/admin/OrderListTools#OrderAgentCell' },
      },
    },
    {
      name: 'commissionTotal',
      type: 'number',
      label: 'Komisioni (€)',
      access: { read: panelOnly },
      admin: { position: 'sidebar', readOnly: true, description: 'Llogaritet vetë nga përqindjet e artikujve.' },
    },
    {
      type: 'collapsible',
      label: 'Klinika dhe kontakti',
      admin: { initCollapsed: true },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'clinicName', type: 'text', required: true, label: 'Klinika' },
            { name: 'contactName', type: 'text', required: true, label: 'Personi kontaktues' },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'email', type: 'email', required: true, label: 'Email' },
            { name: 'phone', type: 'text', required: true, label: 'Telefoni' },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Dorëzimi',
      admin: { initCollapsed: true },
      fields: [
        // City and address are only required for courier delivery — checked at checkout.
        {
          type: 'row',
          fields: [
            { name: 'country', type: 'select', defaultValue: 'XK', label: 'Shteti', options: countryOptions },
            { name: 'city', type: 'text', label: 'Qyteti' },
            {
              name: 'requestedDeliveryDate',
              type: 'date',
              label: 'Data e kërkuar e dorëzimit',
              admin: { description: 'Bosh = sa më shpejt.' },
            },
          ],
        },
        { name: 'deliveryAddress', type: 'textarea', label: 'Adresa e dorëzimit' },
        { name: 'notes', type: 'textarea', label: 'Shënime nga klienti' },
        {
          type: 'row',
          fields: [
            { name: 'shippingZone', type: 'text', label: 'Zona e dërgesës', admin: { readOnly: true, description: 'E gjetur automatikisht nga adresa.' } },
            { name: 'courierName', type: 'text', label: 'Korrieri', admin: { description: 'P.sh. PostaExpress' } },
            { name: 'trackingNumber', type: 'text', label: 'Numri i gjurmimit' },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Shënime të brendshme dhe historiku',
      admin: { initCollapsed: false },
      fields: [
        {
          name: 'internalNotes',
          type: 'textarea',
          label: 'Shënime të brendshme',
          access: { read: staffOnly },
          admin: { description: 'Vetëm për ekipin — klienti nuk i sheh kurrë.' },
        },
        {
          name: 'statusHistory',
          type: 'array',
          label: 'Historiku i statusit',
          labels: { singular: 'Ndryshim', plural: 'Ndryshimet' },
          access: { read: staffOnly },
          admin: { readOnly: true, initCollapsed: true },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'status',
                  type: 'select',
                  label: 'Statusi',
                  options: [
                    { label: 'Në pritje', value: 'pending' },
                    { label: 'Konfirmuar', value: 'confirmed' },
                    { label: 'Gati', value: 'ready' },
                    { label: 'Dorëzuar', value: 'fulfilled' },
                    { label: 'Anuluar', value: 'cancelled' },
                  ],
                },
                { name: 'changedAt', type: 'date', label: 'Kur', admin: { date: { pickerAppearance: 'dayAndTime' } } },
                { name: 'changedBy', type: 'text', label: 'Nga' },
              ],
            },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Faturimi për biznes',
      admin: { initCollapsed: true },
      fields: [
        { name: 'needsInvoice', type: 'checkbox', defaultValue: false, label: 'Kërkon faturë për biznes' },
        {
          name: 'invoice',
          type: 'group',
          label: false,
          admin: { condition: (data) => Boolean(data?.needsInvoice) },
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'companyName', type: 'text', label: 'Emri i biznesit' },
                { name: 'nui', type: 'text', label: 'NUI' },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'fiscalNumber', type: 'text', label: 'Numri fiskal' },
                { name: 'vatNumber', type: 'text', label: 'Numri i TVSH-së' },
              ],
            },
            { name: 'address', type: 'textarea', label: 'Adresa e faturimit' },
          ],
        },
      ],
    },
    {
      // The overview at the top shows the products; open this to correct them.
      type: 'collapsible',
      label: 'Artikujt (për korrigjime)',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'items',
          type: 'array',
          required: true,
          // Required for new orders. Old orders whose products were lost (bulk update bug,
          // 2026-12-08) must still save, so updates may keep an empty list.
          validate: (value: unknown, { operation }: { operation?: string }) =>
            (Array.isArray(value) && value.length > 0) || operation === 'update' ? true : 'Shto të paktën një produkt.',
          label: 'Artikujt e porosisë',
          labels: { singular: 'Artikull', plural: 'Artikujt' },
          fields: [
            { name: 'product', type: 'relationship', relationTo: 'products', label: 'Produkti (lidhja)' },
            {
              type: 'row',
              fields: [
                { name: 'name', type: 'text', required: true, label: 'Emri' },
                { name: 'brandName', type: 'text', label: 'Brendi' },
                { name: 'size', type: 'text', label: 'Madhësia' },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'price', type: 'number', required: true, label: 'Çmimi (€)' },
                { name: 'quantity', type: 'number', required: true, min: 1, label: 'Sasia' },
                {
                  // Products sold both ways (cannulas, needles): a whole box or single pieces.
                  name: 'unit',
                  type: 'select',
                  defaultValue: 'box',
                  label: 'Njësia',
                  options: [
                    { label: 'Kuti / copë e plotë', value: 'box' },
                    { label: 'Copë (nga kutia)', value: 'piece' },
                  ],
                },
                {
                  // Catalogue price when the order was made; differs from "Çmimi" when the agent agreed
                  // another price with the clinic. Empty for "Kërko ofertë" products.
                  name: 'listPrice',
                  type: 'number',
                  label: 'Çmimi i katalogut (€)',
                  access: { read: panelOnly },
                  admin: { readOnly: true },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'commissionRate',
                  type: 'number',
                  min: 0,
                  max: 100,
                  label: 'Komisioni (%)',
                  access: { read: panelOnly, update: ({ req }) => isSalesUser(req) },
                  admin: { description: 'Vendoset vetë; mund ta ndryshosh për këtë porosi.' },
                },
                {
                  name: 'commission',
                  type: 'number',
                  label: 'Komisioni (€)',
                  access: { read: panelOnly },
                  admin: { readOnly: true },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}
