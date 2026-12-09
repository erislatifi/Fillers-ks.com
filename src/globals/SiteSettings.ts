import type { GlobalConfig } from 'payload'
import { hiddenForEditors, isAdmin, isAdminUser } from '../access/isAdmin'
import { countryOptions } from '../lib/countries'
import { panelOnly } from '../lib/commission'

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Cilësimet e faqes',
  admin: {
    group: 'Administrimi',
    hidden: hiddenForEditors,
    description: 'Të dhënat e kontaktit, bankës, rrjeteve sociale dhe SEO që përdoren në të gjithë faqen.',
  },
  access: {
    read: () => true,
    update: isAdmin,
  },
  hooks: {
    beforeChange: [
      ({ data, originalDoc }) => {
        // A new Instagram token counts from now; src/lib/instagram.ts renews it after 30 days.
        if (data.instagramAccessToken && data.instagramAccessToken !== originalDoc?.instagramAccessToken) {
          data.instagramTokenRefreshedAt = new Date().toISOString()
        }
        return data
      },
    ],
  },
  fields: [
    // Key pair for phone notifications (src/lib/push.ts makes it on first use). Server-only.
    { name: 'pushPublicKey', type: 'text', access: { read: () => false, update: () => false }, admin: { hidden: true } },
    { name: 'pushPrivateKey', type: 'text', access: { read: () => false, update: () => false }, admin: { hidden: true } },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Kontakti',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'contactPhone', type: 'text', label: 'Telefoni' },
                { name: 'contactEmail', type: 'text', label: 'Email' },
              ],
            },
            { name: 'address', type: 'text', localized: true, label: 'Adresa' },
            {
              type: 'row',
              fields: [
                {
                  name: 'whatsapp',
                  type: 'text',
                  label: 'WhatsApp',
                  admin: { description: 'Numri me prefiks, p.sh. +383 44 123 456. Bosh = s’shfaqet.' },
                },
                {
                  name: 'businessRegistrationNumber',
                  type: 'text',
                  label: 'NUIS (numri i regjistrimit të biznesit)',
                  admin: { description: 'Shfaqet në fund të faqes dhe te checkout si sinjal besimi.' },
                },
              ],
            },
            {
              name: 'openingHours',
              type: 'textarea',
              localized: true,
              label: 'Orari i punës',
              admin: { description: 'Një rresht për çdo ditë/periudhë, p.sh. "Hën–Pre: 09:00–17:00".' },
            },
            {
              name: 'showMap',
              type: 'checkbox',
              defaultValue: true,
              label: 'Shfaq hartën (Google Maps) te faqja e kontaktit',
              admin: { description: 'Harta gjendet automatikisht nga adresa më lart.' },
            },
          ],
        },
        {
          label: 'Komisionet',
          description: 'Si llogaritet komisioni i agjentëve të shitjes.',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'defaultCommissionRate',
                  type: 'number',
                  min: 0,
                  max: 100,
                  label: 'Komisioni standard (%)',
                  access: { read: panelOnly },
                  admin: { description: 'Kur as produkti as agjenti s’kanë përqindje të vetën.' },
                },
                {
                  name: 'commissionStatuses',
                  type: 'select',
                  hasMany: true,
                  defaultValue: ['fulfilled'],
                  label: 'Porositë që numërohen në raport',
                  access: { read: panelOnly },
                  admin: { description: 'Zakonisht vetëm "Dorëzuar" — porositë e anuluara s’numërohen kurrë.' },
                  options: [
                    { label: 'Në pritje', value: 'pending' },
                    { label: 'Konfirmuar', value: 'confirmed' },
                    { label: 'Gati', value: 'ready' },
                    { label: 'Dorëzuar', value: 'fulfilled' },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Dërgesa dhe porositë',
          description: 'Zonat dhe çmimet e korrierit, opsionet e checkout-it, njoftimet dhe të dhënat në faturë.',
          fields: [
            {
              name: 'shippingZones',
              type: 'array',
              label: 'Zonat e dërgesës',
              labels: { singular: 'Zonë', plural: 'Zonat' },
              admin: {
                initCollapsed: true,
                components: { RowLabel: './components/admin/ZoneRowLabel#ZoneRowLabel' },
                description:
                  'Checkout-i gjen zonën sipas shtetit dhe qytetit të klientit: së pari zona që e ka qytetin në listë, pastaj zona pa qytete (gjithë shteti).',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'name', type: 'text', required: true, localized: true, label: 'Emri', admin: { description: 'P.sh. Prishtinë, Kosova tjetër, Shqipëri.' } },
                    { name: 'country', type: 'select', required: true, defaultValue: 'XK', label: 'Shteti', options: countryOptions },
                  ],
                },
                {
                  name: 'cities',
                  type: 'textarea',
                  label: 'Qytetet',
                  admin: { description: 'Një qytet për rresht. Lëre bosh që zona të vlejë për gjithë shtetin.', rows: 4 },
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'price', type: 'number', required: true, min: 0, label: 'Çmimi (€)' },
                    { name: 'freeOver', type: 'number', min: 0, label: 'Falas mbi (€)', admin: { description: 'Bosh = asnjëherë falas.' } },
                    { name: 'deliveryTime', type: 'text', localized: true, label: 'Koha e dorëzimit', admin: { description: 'P.sh. 24 orë, 2–4 ditë.' } },
                  ],
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'courierFee',
                  type: 'number',
                  min: 0,
                  label: 'Çmimi standard i korrierit (€)',
                  admin: { description: 'Për adresat që s’bien në asnjë zonë. Bosh = "konfirmohet nga ekipi".' },
                },
                {
                  name: 'freeShippingThreshold',
                  type: 'number',
                  min: 0,
                  label: 'Falas mbi (€), standard',
                  admin: { description: 'Për adresat jashtë zonave. Bosh = asnjëherë falas.' },
                },
              ],
            },
            {
              name: 'checkoutOptions',
              type: 'group',
              label: 'Mënyrat e marrjes dhe pagesës në checkout',
              admin: { description: 'Hiq tikun për ta fshehur një opsion nga checkout.' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'pickupEnabled', type: 'checkbox', defaultValue: true, label: 'Marrje në zyrë' },
                    { name: 'courierEnabled', type: 'checkbox', defaultValue: true, label: 'Dërgesë me korrier' },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'officePaymentEnabled', type: 'checkbox', defaultValue: true, label: 'Pagesë në zyrë' },
                    { name: 'bankTransferEnabled', type: 'checkbox', defaultValue: true, label: 'Transfer bankar' },
                    { name: 'cashOnDeliveryEnabled', type: 'checkbox', defaultValue: true, label: 'Cash te korrieri' },
                  ],
                },
                {
                  name: 'minOrderAmount',
                  type: 'number',
                  min: 0,
                  label: 'Vlera minimale e porosisë (€)',
                  admin: { description: 'Bosh = pa minimum.' },
                },
              ],
            },
            {
              name: 'legalName',
              type: 'text',
              label: 'Emri ligjor i biznesit (në faturë)',
              admin: { description: 'P.sh. Alp Estetik SHPK.' },
            },
          ],
        },
        {
          label: 'Email-i',
          description:
            'Njoftimet me email: porosi e re dhe mesazh/kërkesë për ofertë vijnë te ju; klinika merr konfirmimin e porosisë. Për Titan (email-i i Hostinger-it, p.sh. info@fillers-ks.com): serveri smtp.titan.email, porti 465, përdoruesi = adresa e plotë, fjalëkalimi = fjalëkalimi i asaj adrese.',
          fields: [
            {
              name: 'orderNotificationEmail',
              type: 'email',
              label: 'Ku vijnë njoftimet (porositë dhe mesazhet)',
              admin: { description: 'Bosh = email-i i kontaktit. Mund të jetë edhe Gmail-i juaj.' },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'smtpHost',
                  type: 'text',
                  access: { read: ({ req }) => isAdminUser(req) },
                  label: 'Serveri SMTP',
                  admin: { placeholder: 'smtp.titan.email' },
                },
                {
                  name: 'smtpPort',
                  type: 'number',
                  access: { read: ({ req }) => isAdminUser(req) },
                  label: 'Porti',
                  admin: { placeholder: '465', description: '465 (SSL) ose 587.' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'smtpUser',
                  type: 'text',
                  access: { read: ({ req }) => isAdminUser(req) },
                  label: 'Përdoruesi (adresa nga dërgohet)',
                  admin: { placeholder: 'info@fillers-ks.com' },
                },
                {
                  name: 'smtpPass',
                  type: 'text',
                  label: 'Fjalëkalimi i email-it',
                  // Secret: only admins read it; never sent to the public site or API.
                  access: { read: ({ req }) => isAdminUser(req), update: ({ req }) => isAdminUser(req) },
                  admin: { components: { Field: './components/admin/PasswordField#PasswordField' } },
                },
              ],
            },
            {
              name: 'emailFromName',
              type: 'text',
              access: { read: ({ req }) => isAdminUser(req) },
              label: 'Emri i dërguesit',
              admin: { placeholder: 'Fillers Kosovo', description: 'Si shfaqet te marrësi. Bosh = Fillers Kosovo.' },
            },
            {
              type: 'collapsible',
              label: 'Porositë nga agjentët (tableti)',
              admin: { initCollapsed: false },
              fields: [
                {
                  name: 'agentOrderNotify',
                  type: 'select',
                  defaultValue: 'none',
                  label: 'Email për ju kur agjenti bën porosi',
                  admin: {
                    description:
                      'Porositë nga faqja vijnë gjithmonë te email-i i njoftimeve. Porositë e agjentëve shihen gjithmonë te Shitjet → Porositë.',
                  },
                  options: [
                    { label: 'Mos dërgo email (i shoh te admini)', value: 'none' },
                    { label: 'Dërgo te email-i i njoftimeve, si porositë e faqes', value: 'inbox' },
                    { label: 'Dërgo te një email tjetër', value: 'other' },
                  ],
                },
                {
                  name: 'agentOrderEmail',
                  type: 'email',
                  label: 'Email-i për porositë e agjentëve',
                  access: { read: ({ req }) => isAdminUser(req) },
                  admin: {
                    condition: (data) => data?.agentOrderNotify === 'other',
                    description: 'P.sh. email-i i menaxherit të shitjes.',
                  },
                },
                {
                  name: 'agentOrderClientEmail',
                  type: 'checkbox',
                  defaultValue: false,
                  label: 'Dërgo konfirmim te klinika edhe për porositë e agjentit',
                  admin: { description: 'Vetëm kur klinika ka email të vërtetë — klinikat pa email s’marrin asgjë.' },
                },
              ],
            },
            {
              name: 'emailTest',
              type: 'ui',
              admin: { components: { Field: './components/admin/EmailTestButton#EmailTestButton' } },
            },
          ],
        },
        {
          label: 'Tekstet e faqes',
          description: 'Tekstet që shfaqen në çdo faqe. Lëri bosh për të përdorur tekstin standard.',
          fields: [
            {
              name: 'announcement',
              type: 'group',
              label: 'Shiriti i njoftimeve (lart në faqe)',
              fields: [
                { name: 'enabled', type: 'checkbox', defaultValue: false, label: 'Shfaqe shiritin' },
                {
                  name: 'text',
                  type: 'text',
                  localized: true,
                  label: 'Teksti',
                  admin: { description: 'P.sh. "Dërgesë falas për porosi mbi 200€".' },
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'linkLabel', type: 'text', localized: true, label: 'Teksti i lidhjes (opsionale)' },
                    { name: 'linkHref', type: 'text', label: 'Lidhja', admin: { description: 'P.sh. /promotions' } },
                  ],
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'logo',
                  type: 'upload',
                  relationTo: 'media',
                  label: 'Logoja',
                  admin: {
                    description:
                      'Bosh = gjysmëhëna e Fillers + emri. Nëse ngarkon logo: PNG/SVG me sfond transparent dhe PA hapësirë bosh përreth (përndryshe del e vogël).',
                  },
                },
                {
                  name: 'favicon',
                  type: 'upload',
                  relationTo: 'media',
                  label: 'Ikona në tab-in e browser-it',
                  admin: {
                    description:
                      'Ikona e vogël lart në Chrome (favicon). Foto katrore, p.sh. 512×512 PNG. Bosh = gjysmëhëna e Fillers. Browser-i mund ta tregojë të renë pas disa minutash.',
                  },
                },
                {
                  name: 'englishEnabled',
                  type: 'checkbox',
                  defaultValue: true,
                  label: 'Shfaq zgjedhjen e gjuhës angleze (EN)',
                  admin: { description: 'Hiqe tikun për ta fshehur butonin SQ/EN. Faqja kryesore mbetet në shqip.' },
                },
                {
                  name: 'protectImages',
                  type: 'checkbox',
                  defaultValue: true,
                  label: 'Mbroj fotot nga kopjimi',
                  admin: {
                    description:
                      'Ndalon klikun e djathtë “Ruaj foton”, tërheqjen e fotove dhe mbajtjen e gjatë në telefon. (Screenshot-in s’e ndalon asnjë faqe.)',
                  },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'logoSize',
                  type: 'select',
                  defaultValue: 'medium',
                  label: 'Madhësia e logos',
                  options: [
                    { label: 'E vogël', value: 'small' },
                    { label: 'Mesatare', value: 'medium' },
                    { label: 'E madhe', value: 'large' },
                  ],
                  admin: { description: 'Lart në header dhe poshtë në footer.' },
                },
                {
                  name: 'logoText',
                  type: 'checkbox',
                  defaultValue: true,
                  label: 'Shfaq emrin dhe sloganin pranë gjysmëhënës',
                  admin: { description: 'Vlen kur s’ke ngarkuar logo. Hiqe tikun për vetëm gjysmëhënën.' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'brandName',
                  type: 'text',
                  label: 'Emri pranë logos',
                  admin: { description: 'Standard: "Fillers"' },
                },
                {
                  name: 'tagline',
                  type: 'text',
                  localized: true,
                  label: 'Slogani nën logo',
                  admin: { description: 'Standard: "Ndriço me ne!"' },
                },
              ],
            },
            {
              name: 'topBarNotice',
              type: 'text',
              localized: true,
              label: 'Teksti në shiritin e zi lart',
              admin: { description: 'Standard: "Vetëm për profesionistë të licencuar…"' },
            },
            { name: 'footerDescription', type: 'textarea', localized: true, label: 'Përshkrimi në footer (nën logo)' },
            {
              name: 'professionalNotice',
              type: 'textarea',
              localized: true,
              label: 'Njoftimi profesional në footer',
              admin: { description: 'Kutia me mburojë në fund të çdo faqeje.' },
            },
          ],
        },
        {
          label: 'Banka',
          description: 'Shfaqen klientëve që zgjedhin “Transfer bankar” në checkout.',
          fields: [
            {
              type: 'group',
              name: 'bankDetails',
              label: false,
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'bankName', type: 'text', label: 'Emri i bankës' },
                    { name: 'accountHolder', type: 'text', label: 'Pronari i llogarisë' },
                  ],
                },
                { name: 'iban', type: 'text', label: 'IBAN / Numri i llogarisë' },
                { name: 'swift', type: 'text', label: 'SWIFT/BIC (opsionale)' },
              ],
            },
          ],
        },
        {
          label: 'Rrjetet sociale',
          fields: [
            {
              name: 'socialLinks',
              type: 'array',
              label: 'Lidhjet',
              labels: { singular: 'Lidhje', plural: 'Lidhjet' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'platform',
                      type: 'select',
                      label: 'Platforma',
                      options: [
                        { label: 'Instagram', value: 'instagram' },
                        { label: 'Facebook', value: 'facebook' },
                        { label: 'LinkedIn', value: 'linkedin' },
                      ],
                    },
                    { name: 'url', type: 'text', label: 'Adresa (URL)' },
                  ],
                },
              ],
            },
            {
              name: 'instagramAccessToken',
              type: 'text',
              label: 'Tokeni i Instagram-it (postimet automatike)',
              // Secret: only admins ever read it; the public API never returns it.
              access: { read: ({ req }) => isAdminUser(req), update: ({ req }) => isAdminUser(req) },
              admin: {
                description:
                  'Me të, ballina shfaq vetë 6 postimet e fundit (rifreskohen çdo orë; tokeni rinovohet vetë çdo muaj). Merret nga Meta for Developers → aplikacioni → Instagram → “Generate token” për llogarinë Business/Creator. Bosh = fotot me dorë te Ballina → Instagram.',
              },
            },
            {
              name: 'instagramTokenRefreshedAt',
              type: 'date',
              label: 'Tokeni u rinovua më',
              access: { read: ({ req }) => isAdminUser(req) },
              admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
            },
          ],
        },
        {
          label: 'SEO',
          description: 'Si shfaqet faqja në Google dhe kur lidhja ndahet në WhatsApp/Facebook. Çdo produkt, brend, kategori dhe artikull ka edhe fushat e veta “SEO (Google)”.',
          fields: [
            {
              name: 'seoDefaultTitle',
              type: 'text',
              localized: true,
              label: 'Titulli i ballinës në Google',
              admin: { description: 'Bosh = teksti standard. Fjalët më të rëndësishme (Fillers, Kosovë) në fillim.' },
            },
            {
              name: 'seoDefaultDescription',
              type: 'textarea',
              localized: true,
              label: 'Përshkrimi i ballinës në Google',
              admin: { description: 'Rreth 140–160 shkronja. Bosh = teksti standard.' },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'seoSiteName',
                  type: 'text',
                  label: 'Emri i faqes',
                  admin: { description: 'Shtohet pas çdo titulli, p.sh. “Juvederm | Fillers Kosovo”. Bosh = Fillers Kosovo.' },
                },
                {
                  name: 'siteUrl',
                  type: 'text',
                  label: 'Adresa kryesore e faqes',
                  admin: { description: 'P.sh. https://fillers-ks.com (bosh = fillers-ks.com) — Google e merr si adresë zyrtare.' },
                },
              ],
            },
            {
              name: 'seoImage',
              type: 'upload',
              relationTo: 'media',
              label: 'Foto kur ndahet lidhja',
              admin: { description: 'Del kur dikush e dërgon lidhjen në WhatsApp/Facebook. Mirë 1200×630 px. Bosh = logoja.' },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'googleVerification',
                  type: 'text',
                  label: 'Kodi i Google Search Console',
                  admin: { description: 'Vetëm vlera brenda content="…" të meta tag-ut që jep Google (metoda “HTML tag”).' },
                },
                {
                  name: 'bingVerification',
                  type: 'text',
                  label: 'Kodi i Bing Webmaster',
                  admin: { description: 'Opsionale — vlera e msvalidate.01.' },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}
