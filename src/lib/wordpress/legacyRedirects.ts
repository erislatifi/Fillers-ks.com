// 301 redirects from the old WordPress shop's addresses (fillers-ks.com/sq/produkt/<slug>/ …)
// to this app. Google already ranks those addresses; when the domain fillers-ks.com moves to
// this app, the redirects carry that ranking over instead of leaving 404s.
// WordPress slug → product slug here, built 2026-11-09 from the Store API + PRODUCT_MAP ids.
import type { NextConfig } from "next";

type Redirects = Awaited<ReturnType<NonNullable<NextConfig["redirects"]>>>;

const PRODUCTS: Record<string, string> = {
  "1885": "clinisept-skin-490ml",
  "1895": "teosyal-rha-1-lidocaine",
  "sunekos-cell-15ml": "sunekos-cell-15ml",
  "sunekos-body-10ml": "sunekos-body-10ml",
  "tri-beam-premium": "jeisys-tri-beam-premium",
  "edge-one-co_2": "jeisys-edge-one-co2",
  "cellec-v-pigmentuese": "jeisys-cellec-v",
  "linearz-liftingun-ultratinguj-hifu": "jeisys-linearz-hifu",
  "density-high-power": "jeisys-density",
  "lipocel-hifu": "jeisys-lipocel-hifu",
  "potenza-jeisys": "jeisys-potenza",
  "restylane-vital-sb-lidocaine-1ml": "restylane-vital-sb-lidocaine-1ml",
  "profhilo-structura-2ml": "profhilo-structura-2ml",
  "sunekos-1200-2x1-5ml-vials": "sunekos-1200",
  "sunekos": "sunekos-performa",
  "celmade-1-time-filler-xxl-1x1ml": "celmade-1-time-filler-xxl",
  "bd-micro-fine-penkanyle-1ml-29g": "bd-micro-fine-1ml-29g",
  "jbp-nano-cannula-25g-x-50mm": "jbp-nano-cannula-25g-50mm",
  "jbp-nano-cannula-23g-x-50mm": "jbp-nano-cannula-23g-50mm",
  "jbp-nano-cannula-22g-x-50mm-cope": "jbp-nano-cannula-22g-50mm",
  "neauvia-intense-rheology-1x1ml": "neauvia-intense-rheology",
  "wiqo-p-solution-300ml": "wiqo-p-solution-300ml",
  "clinisept-skin-100ml": "clinisept-skin-100ml",
  "jbp-nano-cannula-27g-x-40mm-cope": "jbp-nano-cannula-27g-40mm",
  "clinisoothe-skin-purifier-100ml": "clinisoothe-skin-purifier-100ml",
  "clinisoothe-skin-purifier-250ml": "clinisoothe-skin-purifier-250ml",
  "neauvia-intense-flux-1x1ml": "neauvia-intense-flux",
  "aquashine-ptx-2ml": "aquashine-ptx-2ml",
  "fillmed-nctf-135ha-3ml": "fillmed-nctf-135ha-3ml",
  "juvederm-voluma-lidocaine-1ml": "juvederm-voluma",
  "neauvia-stimulate-man-1ml": "neauvia-stimulate-man",
  "rrs-hyalift-75-proactive-3ml": "rrs-hyalift-75-proactive-3ml",
  "restylane-defyne-lidocaine": "restylane-defyne",
  "restylane-lyft-lidocaine": "restylane-lyft",
  "restylane-kysse-lidocaine": "restylane-kysse",
  "nucleofill-soft-plus": "nucleofill-soft-plus",
  "rejuran-s-1ml": "rejuran-s-1ml",
  "rejuran-i-1ml": "rejuran-i-1ml",
  "rejuran-healer-2ml": "rejuran-healer-2ml",
  "ejal-mask": "ejal-mask",
  "jbp-nanoneedle-30g-x-13mm": "jbp-nanoneedle-30g-13mm",
  "jbp-nanoneedle-30g-x-8mm": "jbp-nanoneedle-30g-8mm",
  "jbp-nanoneedle-27g-x-13mm": "jbp-nanoneedle-27g-13mm",
  "jbp-nanoneedle-33g-x-4mm-mesotherapy": "jbp-nanoneedle-33g-4mm",
  "rrs-ha-eyes-15ml": "rrs-ha-eyes-1-5ml",
  "rrs-ha-long-lasting-3ml": "rrs-ha-long-lasting-3ml",
  "teosyal-rha-4-lidocaine-12ml": "teosyal-rha4",
  "ejal-40-bio-revitalising-gel": "ejal-40-2ml",
  "seventy-hyal-2000-2ml": "seventy-hyal-2000-2ml",
  "harmonyca-lidocaine-125ml": "harmonyca-product",
  "test-100-copy": "celmade-1-time-filler-xl",
  "test-100": "celmade-1-time-filler-l",
  "profhilo-hl-2ml": "profhilo-h",
  "neauvia-intense-lips": "neauvia-intense-lips",
  "lumi-pro-lips-lip-booster-1-1ml": "lumi-pro-lips-booster-1-1ml",
  "lumifil-max-with-lidocaine": "lumifil-max-1ml",
  "lumi-pro-eyes-pn-skin-booster-1x1ml-per-pack-polynucleotide-5-mg-ml": "lumi-pro-eyes-pn-1ml",
  "lumifil-lite-lidocaine-1ml": "lumifil-lite-1ml",
  "lumifil-kiss-lidocaine-1ml": "lumifil-kiss-1ml",
  "lumi-pro-2ml": "lumi-fill-2",
  "alidya-5x10ml340mg": "alidya-5x10ml",
  "juvederm-volift-lidocaine-1ml": "juvederm-volift-1ml",
  "neauvia-intense-sxt-1x1ml": "neauvia-intense-sxt",
  "neauvia-organic-hydro-deluxe-2x25ml": "neauvia-organic-hydro-deluxe",
  "neauvia-organic-stimulate-1x1ml": "neauvia-organic-stimulate",
  "neauvia-organic-intense-lv-1x1ml": "neauvia-organic-intense-lv",
  "radiesse-lidocaine-15ml-w-needle": "radiesse-plus",
  "sculptra-5ml": "sculptra-2x5ml",
  "nucleofill-25-15ml": "nucleofill-25-1-5ml",
  "revolax-sub-q-lidocaine-11ml": "revolax-sub-q",
  "revolax-fine-lidocaine-11ml": "revolax-fine",
  "revolax-deep-lidocaine-11ml": "revolax-deep",
  "teosyal-puresense-kiss-1ml": "teosyal-puresense-kiss",
  "teosyal-rha-3-lidocaine-1ml": "teosyal-rha-3",
  "teosyal-rha-2-lidocaine-1ml": "teosyal-rha-2",
  "juvederm-ultra-smile-lidocaine-055ml-2": "juvederm-ultra-3",
  "juvederm-ultra-smile-lidocaine-055ml": "juvederm-ultra-smile",
  "juvederm-ultra-4-lidocaine-1ml": "juvederm-ultra-4",
};

/** Old WordPress pages → their counterpart here (path after the locale). */
const PAGES: Record<string, string> = {
  home: "",
  shop: "/catalog",
  shfaq_katalogun: "/catalog",
  "contact-us": "/contact",
  "privacy-policy": "/privacy",
  "my-account": "/account",
  "home/my-account": "/account",
  registration: "/account/register",
  clarisu: "/brands/clarius",
  "kategori-produkti/llaseri": "/category/lasers-devices",
  "kategori-produkti/oferta": "/promotions",
};


export function legacyRedirects(): Redirects {
  const rules: Redirects = [];
  const add = (from: string, to: string) => {
    // Albanian has no prefix any more (src/i18n/routing.ts), English keeps /en.
    rules.push({ source: `/sq/${from}`, destination: to || "/", permanent: true });
    rules.push({ source: `/en/${from}`, destination: `/en${to}`, permanent: true });
    rules.push({ source: `/${from}`, destination: to || "/", permanent: true });
  };
  for (const [wp, slug] of Object.entries(PRODUCTS)) add(`produkt/${wp}`, `/products/${slug}`);
  for (const [wp, to] of Object.entries(PAGES)) add(wp, to);
  // Anything else from the old shop: the closest list page instead of a 404.
  add("produkt/:rest*", "/catalog");
  add("kategori-produkti/:rest*", "/catalog");
  return rules;
}
