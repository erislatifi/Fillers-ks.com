import { staticPageMetadata } from "@/lib/seo";

// The cart page is a client component, so its metadata lives here.
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return staticPageMetadata((await params).locale, "/cart", "cart");
}

export default function CartLayout({ children }: { children: React.ReactNode }) {
  return children;
}
