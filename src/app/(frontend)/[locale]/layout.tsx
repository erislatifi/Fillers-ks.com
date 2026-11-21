import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CartProvider } from "@/contexts/CartContext";
import { getBrands, getCategories, getSiteSettings } from "@/lib/payload";
import { getFooterPages } from "@/lib/pages";
import { getMenus } from "@/lib/navigation";
import { AnnouncementBar } from "@/components/AnnouncementBar";
import { ImageGuard } from "@/components/ImageGuard";
import { logoUrl as originalLogoUrl } from "@/components/media";
import "../globals.css";
import { getSeoContext } from "@/lib/seo";
import { OrganizationJsonLd } from "@/components/SeoJsonLd";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const appLocale = (await params).locale as AppLocale;
  const [{ settings, siteUrl, siteName, indexable }, t] = await Promise.all([
    getSeoContext(appLocale),
    getTranslations({ locale: appLocale, namespace: "seo" }),
  ]);
  return {
    metadataBase: new URL(siteUrl),
    applicationName: siteName,
    title: { default: settings.seoDefaultTitle || t("homeTitle"), template: `%s | ${siteName}` },
    description: settings.seoDefaultDescription || t("homeDescription"),
    // Only the official domain is indexed; the test copy (shop-fillers-ks.com) stays out of Google.
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
    verification: {
      ...(settings.googleVerification ? { google: settings.googleVerification.trim() } : {}),
      ...(settings.bingVerification ? { other: { "msvalidate.01": settings.bingVerification.trim() } } : {}),
    },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function RootLayout({ children, params }: Props) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const messages = await getMessages();
  const appLocale = locale as AppLocale;
  const [brands, categories, siteSettings, footerPages, menus] = await Promise.all([
    getBrands(appLocale),
    getCategories(appLocale),
    getSiteSettings(appLocale),
    getFooterPages(appLocale),
    getMenus(appLocale),
  ]);
  const { contactPhone, contactEmail, tagline, topBarNotice, englishEnabled } = siteSettings;
  const logoUrl = originalLogoUrl(siteSettings.logo);

  return (
    <html
      lang={locale}
      className={`${inter.variable} ${manrope.variable} h-full antialiased`}
    >
      <body
        className="min-h-full flex flex-col bg-paper text-ink"
        data-protect-images={siteSettings.protectImages !== false ? "" : undefined}
      >
        {siteSettings.protectImages !== false && <ImageGuard />}
        <NextIntlClientProvider locale={locale} messages={messages}>
          <CartProvider>
            <OrganizationJsonLd locale={appLocale} />
            <AnnouncementBar announcement={siteSettings.announcement} />
            <Header brands={brands} categories={categories} menu={{ items: menus.header, showWishlist: menus.showWishlist }} contact={{ contactPhone, contactEmail, tagline, topBarNotice, englishEnabled, logoUrl, logoSize: siteSettings.logoSize, logoText: siteSettings.logoText, brandName: siteSettings.brandName }} />
            <main className="flex-1 flex flex-col">{children}</main>
            <Footer brands={brands} categories={categories} siteSettings={siteSettings} footerPages={footerPages} companyLinks={menus.footer} />
          </CartProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
