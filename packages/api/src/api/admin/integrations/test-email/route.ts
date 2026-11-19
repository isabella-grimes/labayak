import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { sendEmail, smtpConfigured } from "../../../../lib/notify/email"
import type { AdminTestEmailType } from "../../../validators/integrations"

/** POST /admin/integrations/test-email { to } — send a test email with the server's SMTP settings. */
export async function POST(req: AuthenticatedMedusaRequest<AdminTestEmailType>, res: MedusaResponse) {
  if (!smtpConfigured()) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The server has no SMTP details yet: add them to the keys file and run the server update")
  }
  const result = await sendEmail(req.scope, {
    to: req.validatedBody.to,
    subject: "Labayak test email",
    subject_ar: "رسالة تجريبية من لبيك",
    en: { heading: "Emails are working", lines: ["This is a test email from Labayak. Booking and payment emails will look like this."] },
    ar: { heading: "البريد يعمل", lines: ["هذه رسالة تجريبية من لبيك. ستظهر رسائل الحجز والدفع بهذا الشكل."] },
  })
  if (!result.sent) throw new MedusaError(MedusaError.Types.INVALID_DATA, `The email was not sent: ${result.reason}`)
  res.json({ sent: true })
}
