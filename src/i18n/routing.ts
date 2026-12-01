import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["sq", "en"],
  defaultLocale: "sq",
  // Albanian lives at the root (fillers-ks.com/catalog), English under /en. Old /sq/… links
  // redirect to the address without the prefix.
  localePrefix: "as-needed",
  // Always open in Albanian — never switch to English because of the browser language or an old cookie.
  localeDetection: false,
});

export type AppLocale = (typeof routing.locales)[number];

/** Public path for a locale: "/catalog" in Albanian, "/en/catalog" in English ("" = homepage). */
export const localePath = (locale: string, path = "") =>
  locale === routing.defaultLocale ? path || "/" : `/${locale}${path}`;
