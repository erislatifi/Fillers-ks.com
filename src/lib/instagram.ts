import { getPayloadClient } from "@/lib/payload";

// Latest posts for the homepage "Na ndiq" section, through the Instagram API with
// Instagram Login (Business/Creator accounts). The token lives in Cilësimet e faqes →
// Rrjetet sociale (admin-only field). Long-lived tokens expire after 60 days, so once a
// token is 30+ days old it is renewed here and saved back.

export type InstagramPost = { id: string; image: string; href: string; alt: string };

const API = "https://graph.instagram.com";
const RENEW_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

type MediaItem = {
  id: string;
  media_type?: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  caption?: string;
};

async function renewIfOld(token: string, refreshedAt: string | null | undefined) {
  const age = refreshedAt ? Date.now() - new Date(refreshedAt).getTime() : Infinity;
  if (age < RENEW_AFTER_MS) return;
  try {
    const res = await fetch(`${API}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const json = (await res.json()) as { access_token?: string };
    if (!json.access_token) return;
    const payload = await getPayloadClient();
    await payload.updateGlobal({
      slug: "site-settings",
      data: { instagramAccessToken: json.access_token, instagramTokenRefreshedAt: new Date().toISOString() },
    });
  } catch (err) {
    console.error("[instagram] token renewal failed", err);
  }
}

/** Up to `limit` latest posts, or null when there is no token or Instagram fails. */
export async function getInstagramPosts(limit = 6): Promise<InstagramPost[] | null> {
  const payload = await getPayloadClient();
  // Local API reads with overrideAccess, so the admin-only token field is included.
  const settings = await payload.findGlobal({ slug: "site-settings", depth: 0 });
  const token = settings.instagramAccessToken?.trim();
  if (!token) return null;

  try {
    const fields = "id,media_type,media_url,thumbnail_url,permalink,caption";
    const res = await fetch(`${API}/me/media?fields=${fields}&limit=${limit}&access_token=${encodeURIComponent(token)}`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      console.error("[instagram] media request failed", res.status, (await res.text()).slice(0, 300));
      return null;
    }
    const json = (await res.json()) as { data?: MediaItem[] };
    void renewIfOld(token, settings.instagramTokenRefreshedAt);
    const posts = (json.data ?? [])
      .map((m) => ({
        id: m.id,
        image: (m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url) ?? "",
        href: m.permalink ?? "",
        alt: (m.caption ?? "").replace(/\s+/g, " ").trim().slice(0, 120),
      }))
      .filter((p) => p.image && p.href);
    return posts.length ? posts.slice(0, limit) : null;
  } catch (err) {
    console.error("[instagram] media request failed", err);
    return null;
  }
}
