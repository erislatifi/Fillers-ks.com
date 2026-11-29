import { headers } from "next/headers";
import { getPayloadClient } from "@/lib/payload";
import { hasAdminRole } from "@/access/isAdmin";
import { sendTestEmail } from "@/lib/email";

// Cilësimet e faqes → Email-i → "Dërgo email provë". Admins only.
export async function POST() {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: await headers() });
  if (!hasAdminRole(user as { collection?: string; roles?: string[] } | null)) {
    return Response.json({ error: "Vetëm administratori mund ta bëjë provën." }, { status: 403 });
  }
  return Response.json(await sendTestEmail());
}
