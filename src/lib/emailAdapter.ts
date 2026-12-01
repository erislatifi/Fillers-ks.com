import type { EmailAdapter } from "payload";
import { smtpFrom } from "./smtp";

// Payload's own emails (the admin's "Forgot password", password resets) go through the SMTP
// set in Cilësimet e faqes → Email-i, read at send time so changes apply without a redeploy.
export const fkEmailAdapter: EmailAdapter = ({ payload }) => ({
  name: "fk-smtp",
  defaultFromAddress: process.env.SMTP_USER || "info@fillers-ks.com",
  defaultFromName: "Fillers Kosovo",
  sendEmail: async (message) => {
    const settings = await payload.findGlobal({ slug: "site-settings", depth: 0 });
    const smtp = smtpFrom(settings);
    if (!smtp) {
      payload.logger.warn(`Email "${String(message.subject)}" not sent: SMTP is not set in Cilësimet e faqes → Email-i`);
      return;
    }
    return smtp.transporter.sendMail({ ...message, from: smtp.from });
  },
});
