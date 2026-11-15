import { getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/ComingSoon";
import { staticPageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return staticPageMetadata((await params).locale, "/wishlist", "wishlist");
}

export default async function WishlistPage() {
  const t = await getTranslations("wishlistPage");
  return <ComingSoon title={t("title")} description={t("description")} />;
}
