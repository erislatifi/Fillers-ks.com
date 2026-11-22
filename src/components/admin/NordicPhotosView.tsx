import React from "react";
import type { AdminViewServerProps } from "payload";
import { DefaultTemplate } from "@payloadcms/next/templates";
import { hasAdminRole } from "../../access/isAdmin";
import { NORDIC_PHOTOS } from "../../lib/catalog/nordicPhotos";
import { NordicPhotosRunner, type NordicRow } from "./NordicPhotosRunner";
import type { Media } from "../../payload-types";

const thumb = (m: unknown) => {
  if (!m || typeof m !== "object") return null;
  const media = m as Media;
  return media.sizes?.thumbnail?.url ?? media.url ?? null;
};

/** Katalogu → Fotot nga Nordic MS (/admin/fotot-nordic). Admins only. */
export async function NordicPhotosView(props: AdminViewServerProps) {
  const { initPageResult, searchParams, payload } = props;
  const user = props.user ?? initPageResult.req.user ?? undefined;
  const admin = hasAdminRole(user as { collection?: string; roles?: string[] } | undefined);

  let rows: NordicRow[] = [];
  let missing: { id: number; name: string; brand: string; hasPhoto: boolean }[] = [];
  if (admin) {
    const products = await payload.find({ collection: "products", limit: 1000, depth: 1, sort: "name", locale: "sq" });
    for (const p of products.docs) {
      const map = NORDIC_PHOTOS[p.slug];
      const images = p.images ?? [];
      const brand = typeof p.brand === "object" && p.brand ? p.brand.name : "";
      if (!map) {
        if (p.visible !== false) missing.push({ id: p.id, name: p.name, brand, hasPhoto: images.length > 0 });
        continue;
      }
      rows.push({
        slug: p.slug,
        id: p.id,
        name: p.name,
        brand,
        current: thumb(images[0]),
        currentCount: images.length,
        alreadyNordic: images.some((m) => typeof m === "object" && m?.filename?.startsWith("nordic-")),
        nordicName: map.nordicName,
        nordicLink: map.link,
        nordicImage: map.images[0],
        nordicCount: map.images.length,
        sure: map.sure,
      });
    }
    missing = missing.sort((a, b) => a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name));
  }

  return (
    <DefaultTemplate
      i18n={initPageResult.req.i18n}
      locale={initPageResult.locale}
      params={props.params}
      payload={payload}
      permissions={initPageResult.permissions}
      searchParams={searchParams}
      user={user}
      visibleEntities={initPageResult.visibleEntities}
    >
      <div className="fk-dash" style={{ padding: "32px var(--gutter-h, 48px)" }}>
        <header className="fk-dash__head">
          <div>
            <p className="fk-eyebrow">Katalogu</p>
            <h1 className="fk-dash__title">Fotot nga Nordic MS</h1>
            <p className="fk-dash__sub">
              Fotot zyrtare (800×800) nga furnitori, të përputhura me produktet tuaja sipas brendit, emrit dhe paketimit.
              Kontrollo krahasimin, lër tikun te ato që do t’i ndërrosh dhe kliko butonin. Fotot e vjetra s’fshihen — mbeten te Media.
            </p>
          </div>
        </header>

        {!admin ? (
          <p className="fk-empty">Vetëm administratori mund t’i ndërrojë fotot.</p>
        ) : (
          <NordicPhotosRunner rows={rows} missing={missing} />
        )}
      </div>
    </DefaultTemplate>
  );
}
