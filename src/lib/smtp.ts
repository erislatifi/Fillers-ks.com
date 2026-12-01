import nodemailer from "nodemailer";
import type { SiteSetting } from "@/payload-types";

// SMTP from Cilësimet e faqes → Email-i, with the host's SMTP_* env vars as a fallback.
// No Payload import here: the Payload email adapter (src/lib/emailAdapter.ts) uses it too.
export function smtpFrom(s: Pick<SiteSetting, "smtpHost" | "smtpPort" | "smtpUser" | "smtpPass" | "emailFromName">) {
  const env = process.env;
  const host = s.smtpHost?.trim() || env.SMTP_HOST;
  const port = Number(s.smtpPort || env.SMTP_PORT || 465);
  const user = s.smtpUser?.trim() || env.SMTP_USER;
  const pass = s.smtpPass || env.SMTP_PASS;
  if (!host || !user || !pass) return null;
  const name = (s.emailFromName?.trim() || "Fillers Kosovo").replace(/"/g, "");
  return {
    transporter: nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } }),
    from: env.ORDER_EMAIL_FROM && !s.smtpUser ? env.ORDER_EMAIL_FROM : `"${name}" <${user}>`,
    fromAddress: user,
    fromName: name,
  };
}
