import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/PageHero";
import { ForgotPasswordForm } from "@/components/AccountForms";
import { pageMetadata } from "@/lib/seo";
import type { AppLocale } from "@/i18n/routing";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props) {
  const locale = (await params).locale as AppLocale;
  const t = await getTranslations({ locale, namespace: "account" });
  return pageMetadata({ locale, path: "/account/forgot", title: t("forgotTitle"), noindex: true });
}

export default async function ForgotPage({ params }: Props) {
  const locale = (await params).locale as AppLocale;
  const t = await getTranslations({ locale, namespace: "account" });

  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t("forgotTitle")} description={t("forgotDescription")} />
      <section className="bg-paper py-14 sm:py-20">
        <div className="mx-auto max-w-md px-6">
          <ForgotPasswordForm />
        </div>
      </section>
    </>
  );
}
