import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/PageHero";
import { ResetPasswordForm } from "@/components/AccountForms";
import { pageMetadata } from "@/lib/seo";
import type { AppLocale } from "@/i18n/routing";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string }>;
};

export async function generateMetadata({ params }: Props) {
  const locale = (await params).locale as AppLocale;
  const t = await getTranslations({ locale, namespace: "account" });
  return pageMetadata({ locale, path: "/account/reset", title: t("resetTitle"), noindex: true });
}

export default async function ResetPage({ params, searchParams }: Props) {
  const locale = (await params).locale as AppLocale;
  const t = await getTranslations({ locale, namespace: "account" });
  const token = String((await searchParams).token ?? "");

  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t("resetTitle")} description={t("resetDescription")} />
      <section className="bg-paper py-14 sm:py-20">
        <div className="mx-auto max-w-md px-6">
          <ResetPasswordForm token={token} />
        </div>
      </section>
    </>
  );
}
