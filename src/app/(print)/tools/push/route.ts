import { headers } from "next/headers";
import { getPayloadClient } from "@/lib/payload";
import { hasSalesRole } from "@/access/isAdmin";
import { notifyUser, vapidKeys } from "@/lib/push";

// "Njoftimet në telefon" on the admin dashboard (admins and managers):
//   GET                         → the public key the browser needs to subscribe
//   POST {action:"subscribe", subscription, device}
//   POST {action:"unsubscribe", endpoint}
//   POST {action:"test"}        → a test notification to this user's devices
async function staff() {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: await headers() });
  const ok = hasSalesRole(user as { collection?: string; roles?: string[] } | null);
  return { payload, user: ok ? (user as { id: number }) : null };
}

const forbidden = () => Response.json({ error: "Vetëm administratori ose menaxheri." }, { status: 403 });

export async function GET() {
  const { payload, user } = await staff();
  if (!user) return forbidden();
  const { publicKey } = await vapidKeys(payload);
  return Response.json({ publicKey });
}

export async function POST(request: Request) {
  const { payload, user } = await staff();
  if (!user) return forbidden();
  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    endpoint?: string;
    device?: string;
    subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  };

  if (body.action === "subscribe") {
    const s = body.subscription;
    if (!s?.endpoint?.startsWith("https://") || !s.keys?.p256dh || !s.keys?.auth) {
      return Response.json({ error: "Abonim i pavlefshëm." }, { status: 400 });
    }
    const data = { endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth, user: user.id, device: (body.device || "Pajisje").slice(0, 120) };
    const existing = await payload.find({ collection: "push-subscriptions", where: { endpoint: { equals: s.endpoint } }, limit: 1, depth: 0 });
    if (existing.docs[0]) await payload.update({ collection: "push-subscriptions", id: existing.docs[0].id, data });
    else await payload.create({ collection: "push-subscriptions", data });
    return Response.json({ ok: true });
  }

  if (body.action === "unsubscribe" && body.endpoint) {
    await payload.delete({ collection: "push-subscriptions", where: { endpoint: { equals: body.endpoint }, user: { equals: user.id } } });
    return Response.json({ ok: true });
  }

  if (body.action === "test") {
    const sent = await notifyUser(payload, user.id, {
      title: "Njoftimet punojnë ✓",
      body: "Kështu do të të vijë çdo porosi e re.",
      url: "/admin/collections/orders",
      tag: "test",
    });
    return Response.json({ ok: sent > 0, sent });
  }

  return Response.json({ error: "Veprim i panjohur." }, { status: 400 });
}
