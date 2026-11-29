import nodemailer from "nodemailer";
import { getPayloadClient } from "@/lib/payload";
import type { ContactMessage, Order } from "@/payload-types";
import { countryName } from "@/lib/countries";

// SMTP comes from Cilësimet e faqes → Email-i (admin-only password field); the host's env vars
// (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, ORDER_EMAIL_FROM) are a fallback. Without either,
// every function is a no-op and orders/messages are still saved in the admin.
// Callers run these inside `after()`.
type Mailer = { transporter: nodemailer.Transporter; from: string; inbox: string | null };

async function mailer(): Promise<Mailer | null> {
  const payload = await getPayloadClient();
  // Local API reads with overrideAccess, so the admin-only password is included.
  const s = await payload.findGlobal({ slug: "site-settings", locale: "sq" });
  const env = process.env;
  const host = s.smtpHost?.trim() || env.SMTP_HOST;
  const port = Number(s.smtpPort || env.SMTP_PORT || 465);
  const user = s.smtpUser?.trim() || env.SMTP_USER;
  const pass = s.smtpPass || env.SMTP_PASS;
  if (!host || !user || !pass) return null;
  const name = s.emailFromName?.trim() || "Fillers Kosovo";
  return {
    transporter: nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } }),
    from: env.ORDER_EMAIL_FROM && !s.smtpUser ? env.ORDER_EMAIL_FROM : `"${name.replace(/"/g, "")}" <${user}>`,
    inbox: s.orderNotificationEmail || s.contactEmail || env.ORDER_EMAIL_TO || null,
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

const eur = (n: number | null | undefined) => (n == null ? "konfirmohet nga ekipi" : `€${n.toFixed(2)}`);

export async function emailNewOrder(order: Order) {
  const m = await mailer();
  if (!m) return;
  const lines = order.items.map((i) => `- ${i.quantity} × ${i.name}${i.size ? ` (${i.size})` : ""} — €${(i.price * i.quantity).toFixed(2)}`);
  const summary = [
    `Porosia ${order.orderNumber}`,
    "",
    ...lines,
    "",
    `Produktet: €${order.subtotal.toFixed(2)}`,
    `Transporti: ${eur(order.shippingCost)}`,
    `Totali: ${eur(order.total)}`,
    "",
    `Marrja: ${order.deliveryMethod === "courier" ? `Korrier — ${order.deliveryAddress ?? ""}, ${order.city ?? ""}, ${countryName(order.country)}` : "Në zyrë"}`,
    `Pagesa: ${{ pickup: "Në zyrë", bank_transfer: "Transfer bankar", cash_on_delivery: "Cash te korrieri" }[order.paymentMethod]}`,
  ].join("\n");

  if (m.inbox) {
    await send(
      m,
      m.inbox,
      `Porosi e re ${order.orderNumber} — ${order.clinicName}`,
      `${summary}\n\nKlinika: ${order.clinicName}\nKontakti: ${order.contactName}, ${order.phone}, ${order.email}${
        order.needsInvoice ? `\nFaturë për: ${order.invoice?.companyName} (NUI ${order.invoice?.nui})` : ""
      }${order.notes ? `\nShënime: ${order.notes}` : ""}`,
      order.email,
    );
  }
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
