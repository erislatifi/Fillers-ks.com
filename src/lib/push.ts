import webpush from "web-push";
import type { Payload } from "payload";
import { hasSalesRole } from "../access/isAdmin";
import type { Order } from "../payload-types";

// Phone notifications for new orders (Web Push). The VAPID key pair is made once and kept in the
// site settings (hidden fields), so nothing has to be set up on the server.

type Keys = { publicKey: string; privateKey: string };
let cached: Keys | null = null;

export async function vapidKeys(payload: Payload): Promise<Keys> {
  if (cached) return cached;
  const settings = await payload.findGlobal({ slug: "site-settings", depth: 0 });
  if (settings.pushPublicKey && settings.pushPrivateKey) {
    cached = { publicKey: settings.pushPublicKey, privateKey: settings.pushPrivateKey };
    return cached;
  }
  const keys = webpush.generateVAPIDKeys();
  await payload.updateGlobal({ slug: "site-settings", data: { pushPublicKey: keys.publicKey, pushPrivateKey: keys.privateKey } });
  cached = keys;
  return keys;
}

export type PushMessage = { title: string; body: string; url: string; tag?: string };

/** Sends to the given subscriptions; forgets the ones the browser says are gone. Returns how many arrived. */
async function deliver(payload: Payload, subs: { id: number; endpoint: string; p256dh: string; auth: string }[], msg: PushMessage) {
  if (!subs.length) return 0;
  const keys = await vapidKeys(payload);
  const options = { vapidDetails: { subject: "https://fillers-ks.com", ...keys }, TTL: 60 * 60 * 24, urgency: "high" as const };
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), options);
        sent++;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await payload.delete({ collection: "push-subscriptions", id: s.id }).catch(() => {});
        else console.error("push failed", code, (err as Error).message);
      }
    }),
  );
  return sent;
}

/** Everyone who should hear about new orders: admins and managers with notifications on. */
export async function notifySales(payload: Payload, msg: PushMessage) {
  const res = await payload.find({ collection: "push-subscriptions", limit: 500, depth: 1, pagination: false });
  const subs = res.docs.filter((s) => s.user && typeof s.user === "object" && hasSalesRole(s.user as { collection?: string; roles?: string[] }));
  return deliver(payload, subs, msg);
}

export async function notifyUser(payload: Payload, userId: number, msg: PushMessage) {
  const res = await payload.find({ collection: "push-subscriptions", where: { user: { equals: userId } }, limit: 50, depth: 0, pagination: false });
  return deliver(payload, res.docs, msg);
}

export async function notifyNewMessage(payload: Payload, msg: { id: number; name: string; clinicName?: string | null; message: string }) {
  return notifySales(payload, {
    title: `Mesazh i ri · ${msg.clinicName || msg.name}`,
    body: msg.message.length > 140 ? `${msg.message.slice(0, 140)}…` : msg.message,
    url: `/admin/collections/contact-messages/${msg.id}`,
    tag: `message-${msg.id}`,
  });
}

const eur = (n: number | null | undefined) => `€${(n ?? 0).toFixed(2)}`;

export async function notifyNewOrder(payload: Payload, order: Order) {
  let by = "nga faqja";
  const agentId = typeof order.agent === "object" ? order.agent?.id : order.agent;
  if (agentId) {
    const agent = await payload.findByID({ collection: "users", id: agentId, depth: 0 }).catch(() => null);
    const name = agent?.fullName || agent?.email || "agjenti";
    by = order.source === "agent_tablet" ? `nga ${name} (tableti)` : `nga faqja · agjenti ${name}`;
  }
  const count = (order.items ?? []).reduce((n, i) => n + (i.quantity ?? 0), 0);
  return notifySales(payload, {
    title: `Porosi e re · ${order.clinicName}`,
    body: `${eur(order.total ?? order.subtotal)} · ${count} copë · ${by}\n${order.orderNumber ?? ""}`,
    url: `/admin/collections/orders/${order.id}`,
    tag: `order-${order.id}`,
  });
}
