import type nodemailer from "nodemailer";
import { smtpFrom } from "@/lib/smtp";
import { getPayloadClient } from "@/lib/payload";
import type { ContactMessage, Order, SiteSetting } from "@/payload-types";
import { NO_EMAIL_DOMAIN } from "@/lib/agentApp/server";
import { countryName } from "@/lib/countries";

// SMTP comes from Cilësimet e faqes → Email-i (admin-only password field); the host's env vars
// (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, ORDER_EMAIL_FROM) are a fallback. Without either,
// every function is a no-op and orders/messages are still saved in the admin.
// Callers run these inside `after()`.
type Mailer = { transporter: nodemailer.Transporter; from: string; inbox: string | null; settings: SiteSetting };

async function mailer(): Promise<Mailer | null> {
  const payload = await getPayloadClient();
  // Local API reads with overrideAccess, so the admin-only password is included.
  const s = await payload.findGlobal({ slug: "site-settings", locale: "sq" });
  const smtp = smtpFrom(s);
  if (!smtp) return null;
  return {
    transporter: smtp.transporter,
    from: smtp.from,
    inbox: s.orderNotificationEmail || s.contactEmail || process.env.ORDER_EMAIL_TO || null,
    settings: s,
  };
}

async function send(m: Mailer, to: string, subject: string, text: string, replyTo?: string) {
  try {
    await m.transporter.sendMail({ from: m.from, to, subject, text, replyTo });
  } catch (err) {
    console.error(`Email "${subject}" to ${to} failed`, err);
  }
}

/** "Dërgo email provë" in the admin: sends to the notifications inbox and reports what happened. */
export async function sendTestEmail(): Promise<{ ok: boolean; to?: string; error?: string }> {
  const m = await mailer();
  if (!m) return { ok: false, error: "Plotësoni dhe ruani serverin SMTP, përdoruesin dhe fjalëkalimin." };
  if (!m.inbox) return { ok: false, error: "Vendosni email-in ku vijnë njoftimet (ose email-in e kontaktit)." };
  try {
    await m.transporter.sendMail({
      from: m.from,
      to: m.inbox,
      subject: "Provë — njoftimet nga faqja Fillers Kosovo punojnë",
      text: "Ky është një email provë nga Cilësimet e faqes → Email-i.\n\nKëtu do të vijnë porositë e reja dhe mesazhet nga forma e kontaktit.",
    });
    return { ok: true, to: m.inbox };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const hint = /auth|535|credentials|login/i.test(msg)
      ? "Përdoruesi ose fjalëkalimi s’janë të saktë."
      : /ENOTFOUND|getaddrinfo/i.test(msg)
        ? "Serveri SMTP s’u gjet — kontrolloni emrin (p.sh. smtp.titan.email)."
        : /timeout|ETIMEDOUT|ECONNREFUSED/i.test(msg)
          ? "S’u lidh me serverin — kontrolloni portin (465 ose 587)."
          : "Dërgimi dështoi.";
    return { ok: false, error: `${hint} (${msg.slice(0, 160)})` };
  }
}

/** Clinics added on the tablet without an email get a placeholder address that must never be mailed. */
const isRealEmail = (email: string | null | undefined) =>
  !!email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !email.toLowerCase().endsWith(NO_EMAIL_DOMAIN);

/**
 * Who hears about a new order. Website orders: the notifications inbox + the clinic.
 * Agent (tablet) orders follow Cilësimet e faqes → Email-i → "Porositë nga agjentët":
 * by default no email to staff (they are in the admin) and no confirmation to the clinic.
 */
function orderRecipients(order: Order, m: Mailer) {
  if (order.source !== "agent_tablet") return { staff: m.inbox, client: isRealEmail(order.email) };
  const s = m.settings;
  const staff = s.agentOrderNotify === "inbox" ? m.inbox : s.agentOrderNotify === "other" ? s.agentOrderEmail || null : null;
  return { staff, client: Boolean(s.agentOrderClientEmail) && isRealEmail(order.email) };
}

async function agentName(order: Order) {
  if (!order.agent) return null;
  if (typeof order.agent === "object") return order.agent.fullName || order.agent.email;
  const payload = await getPayloadClient();
  const user = await payload.findByID({ collection: "users", id: order.agent, depth: 0 }).catch(() => null);
  return user ? user.fullName || user.email : null;
}

const eur = (n: number | null | undefined) => (n == null ? "konfirmohet nga ekipi" : `€${n.toFixed(2)}`);

export async function emailNewOrder(order: Order) {
  const m = await mailer();
  if (!m) return;
  const to = orderRecipients(order, m);
  if (!to.staff && !to.client) return;
  const fromAgent = order.source === "agent_tablet" ? await agentName(order) : null;
  const lines = order.items.map((i) => `- ${i.quantity} × ${i.name}${i.size ? ` (${i.size})` : ""} — €${(i.price * i.quantity).toFixed(2)}`);
  const summary = [
    `Porosia ${order.orderNumber}`,
    "",
    ...lines,
    "",
    `Produktet: €${order.subtotal.toFixed(2)}`,
    ...(order.discountAmount ? [`Zbritja${order.discountPercent ? ` (${order.discountPercent}%)` : ""}: −€${order.discountAmount.toFixed(2)}`] : []),
    `Transporti: ${eur(order.shippingCost)}`,
    `Totali: ${eur(order.total)}`,
    "",
    `Marrja: ${order.deliveryMethod === "courier" ? `Korrier — ${order.deliveryAddress ?? ""}, ${order.city ?? ""}, ${countryName(order.country)}` : "Në zyrë"}`,
    `Pagesa: ${{ pickup: "Në zyrë", bank_transfer: "Transfer bankar", cash_on_delivery: "Cash te korrieri" }[order.paymentMethod]}`,
  ].join("\n");

  if (to.staff) {
    await send(
      m,
      to.staff,
      `${fromAgent ? `Porosi nga agjenti ${fromAgent}` : "Porosi e re"} ${order.orderNumber} — ${order.clinicName}`,
      `${summary}${fromAgent ? `\nAgjenti: ${fromAgent} (tableti)` : ""}\n\nKlinika: ${order.clinicName}\nKontakti: ${order.contactName}, ${order.phone}, ${order.email}${
        order.needsInvoice ? `\nFaturë për: ${order.invoice?.companyName} (NUI ${order.invoice?.nui})` : ""
      }${order.notes ? `\nShënime: ${order.notes}` : ""}`,
      isRealEmail(order.email) ? order.email : undefined,
    );
  }
  if (!to.client) return;
  await send(
    m,
    order.email,
    `Porosia juaj ${order.orderNumber} u pranua — Fillers Kosovo`,
    `Përshëndetje ${order.contactName},\n\nFaleminderit për porosinë! Ekipi ynë do t'ju kontaktojë brenda 1 dite pune për konfirmim.\n\n${summary}\n\nFillers Kosovo`,
  );
}

export async function emailContactMessage(msg: Pick<ContactMessage, "name" | "clinicName" | "email" | "phone" | "message">) {
  const m = await mailer();
  if (!m?.inbox) return;
  await send(
    m,
    m.inbox,
    `Mesazh i ri nga ${msg.name}${msg.clinicName ? ` (${msg.clinicName})` : ""}`,
    `${msg.message}\n\n— ${msg.name}, ${msg.email}${msg.phone ? `, ${msg.phone}` : ""}`,
    msg.email,
  );
}

/** Staff reply to a contact message, sent from the admin. Unlike the others it reports failure, so the admin can show it. */
export async function emailContactReply(input: { to: string; reply: string; original: string; name: string }): Promise<{ ok: boolean; error?: string }> {
  const m = await mailer();
  if (!m) return { ok: false, error: "Email-i nuk është vendosur: plotësoni Cilësimet e faqes → Email-i." };
  if (!isRealEmail(input.to)) return { ok: false, error: "Ky mesazh s'ka email të vlefshëm." };
  const quoted = input.original.split("\n").map((l) => `> ${l}`).join("\n");
  try {
    await m.transporter.sendMail({
      from: m.from,
      to: input.to,
      subject: "Përgjigje nga Fillers Kosovo",
      text: `Përshëndetje ${input.name},\n\n${input.reply}\n\nFillers Kosovo\n\n— Mesazhi juaj:\n${quoted}`,
      replyTo: m.inbox ?? undefined,
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: `Email-i s'u dërgua (${(err instanceof Error ? err.message : String(err)).slice(0, 160)})` };
  }
}

/** "Kam harruar fjalëkalimin" for a clinic: the link to choose a new password (valid 1 hour). */
export async function emailPasswordReset(to: string, url: string, locale: "sq" | "en") {
  const m = await mailer();
  if (!m) {
    console.warn("Password reset email not sent: SMTP is not set in Cilësimet e faqes → Email-i");
    return;
  }
  const sq = locale === "sq";
  await send(
    m,
    to,
    sq ? "Rivendos fjalëkalimin — Fillers Kosovo" : "Reset your password — Fillers Kosovo",
    sq
      ? `Përshëndetje,

Kërkuat të rivendosni fjalëkalimin e llogarisë suaj. Klikoni lidhjen për të zgjedhur një fjalëkalim të ri (vlen 1 orë):

${url}

Nëse s'e keni kërkuar ju, injorojeni këtë email — fjalëkalimi mbetet i njëjtë.

Fillers Kosovo`
      : `Hello,

You asked to reset your account password. Open this link to choose a new one (valid for 1 hour):

${url}

If you didn't ask for this, ignore this email — your password stays the same.

Fillers Kosovo`,
  );
}
