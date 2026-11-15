import { getLocale, getTranslations } from "next-intl/server";
import { MediaFrame, UploadedImage } from "@/components/media";
import { InstagramIcon } from "@/components/icons";
import { getHomepage, getSiteSettings } from "@/lib/payload";
import { getInstagramPosts } from "@/lib/instagram";
import type { SectionText } from "@/lib/homepage";
import type { Media } from "@/payload-types";
import type { AppLocale } from "@/i18n/routing";

const hues = [40, 30, 48, 36, 44, 28];
const DEFAULT_HANDLE = "fillers.kosovo";

/** "@fillers.kosovo", "instagram.com/fillers.kosovo/" or a full URL → "fillers.kosovo". */
function handleFrom(value: string | null | undefined) {
  const v = (value ?? "").trim();
  if (!v) return "";
  if (/instagram\.com|\//i.test(v)) {
    // A link: take the profile part; a bare "https://instagram.com" or a post link has none.
    const name = v.match(/instagram\.com\/([A-Za-z0-9._]+)/i)?.[1] ?? "";
    return ["p", "reel", "reels", "stories", "explore"].includes(name.toLowerCase()) ? "" : name;
  }
  const name = v.replace(/^@/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(name) ? name : "";
}

type Tile = { key: string; href: string; alt: string } & ({ src: string } | { media: Media } | { hue: number });

export async function InstagramFeed({ heading }: { heading?: SectionText } = {}) {
  const locale = (await getLocale()) as AppLocale;
  const [t, homepage, settings, live] = await Promise.all([
    getTranslations("instagram"),
    getHomepage(locale),
    getSiteSettings(locale),
    getInstagramPosts(6),
  ]);

  const socialUrl = settings.socialLinks?.find((l) => l.platform === "instagram")?.url;
  const handle = handleFrom(homepage.instagram?.handle) || handleFrom(socialUrl) || DEFAULT_HANDLE;
  const profileUrl = `https://www.instagram.com/${handle}/`;

  // Live posts → photos uploaded in Ballina → Instagram → soft placeholders linking to the profile.
  const manual = (homepage.instagram?.posts ?? []).filter(
    (p): p is typeof p & { image: Media } => typeof p.image === "object" && p.image !== null,
  );
  const tiles: Tile[] = live
    ? live.map((p) => ({ key: p.id, href: p.href, alt: p.alt || `@${handle}`, src: p.image }))
    : manual.length
      ? manual.slice(0, 6).map((p, i) => ({ key: p.id ?? String(i), href: p.link?.trim() || profileUrl, alt: p.image.alt || `@${handle}`, media: p.image }))
      : hues.map((hue, i) => ({ key: String(i), href: profileUrl, alt: `@${handle}`, hue }));

  return (
    <section className="bg-paper py-20 sm:py-28">
      <div className="mx-auto max-w-[1400px] px-6 lg:px-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
          <div>
            <span className="mb-3 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-accent-deep">
              <span className="h-px w-6 bg-accent-deep/60" />
              {heading?.eyebrow || t("eyebrow")}
            </span>
            <h2 className="font-display text-3xl sm:text-4xl tracking-tight text-ink">
              <a href={profileUrl} target="_blank" rel="noopener noreferrer" className="hover:text-accent-deep transition-colors">
                @{handle}
              </a>
            </h2>
          </div>
          <a
            href={profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm font-medium text-accent-deep"
          >
            <InstagramIcon className="h-4 w-4" />
            {t("viewOnInstagram")}
          </a>
        </div>

        <div className="mt-10 grid grid-cols-3 md:grid-cols-6 gap-2 sm:gap-3">
          {tiles.map((tile) => (
            <a
              key={tile.key}
              href={tile.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={tile.alt}
              className="group relative block"
            >
              <MediaFrame hue={"hue" in tile ? tile.hue : 40} className="aspect-square rounded-xl overflow-hidden">
                {"src" in tile && (
                  // Instagram CDN links expire, so they skip next/image and its cache.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={tile.src} alt={tile.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                )}
                {"media" in tile && <UploadedImage media={tile.media} />}
                <span className="absolute inset-0 flex items-center justify-center bg-ink/0 group-hover:bg-ink/30 transition-colors">
                  <InstagramIcon className="h-5 w-5 text-paper opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </MediaFrame>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
