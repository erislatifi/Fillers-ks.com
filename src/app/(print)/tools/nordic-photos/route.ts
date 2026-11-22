import { headers } from "next/headers";
import { getPayloadClient } from "@/lib/payload";
import { hasAdminRole } from "@/access/isAdmin";
import { applyNordicPhotos } from "@/lib/catalog/nordicImport";

// Katalogu → Fotot nga Nordic MS: replaces the photos of a few products per call. Admins only.
export const maxDuration = 300;

export async function POST(request: Request) {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: await headers() });
  if (!hasAdminRole(user as { collection?: string; roles?: string[] } | null)) {
    return Response.json({ error: "Vetëm administratori mund t'i ndërrojë fotot." }, { status: 403 });
  }
  const body = (await request.json().catch(() => ({}))) as { slugs?: unknown };
  const slugs = Array.isArray(body.slugs) ? body.slugs.filter((s): s is string => typeof s === "string").slice(0, 6) : [];
  if (!slugs.length) return Response.json({ error: "Asnjë produkt i zgjedhur." }, { status: 400 });
  return Response.json({ lines: await applyNordicPhotos(payload, slugs) });
}
