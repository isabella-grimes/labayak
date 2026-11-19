import nodemailer, { type Transporter } from "nodemailer"
import { loadSettings } from "../settings"

/**
 * Sends Labayak's emails over SMTP. The SMTP details stay in the server's
 * .env (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE, EMAIL_FROM);
 * the admin switches emails on or off and sets the sender name in
 * Admin → Integrations. Without SMTP details nothing is sent: each email is
 * written to the server log instead, so the flows still work.
 *
 * Every email carries the same message in English and Arabic.
 */

type Container = { resolve: (k: string) => any }

export type EmailPart = {
  heading: string
  lines: string[]
  button?: { label: string; url: string }
}

export type Email = {
  to: string | string[] | null | undefined
  subject: string
  subject_ar?: string
  en: EmailPart
  ar: EmailPart
}

let transport: Transporter | null = null
let transportKey = ""

function smtp() {
  const host = process.env.SMTP_HOST
  const from = process.env.EMAIL_FROM
  if (!host || !from) return null
  const port = Number(process.env.SMTP_PORT || 587)
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465
  const key = [host, port, secure, process.env.SMTP_USER].join("|")
  if (!transport || key !== transportKey) {
    transport = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } : undefined,
    })
    transportKey = key
  }
  return { transport, from }
}

export const smtpConfigured = () => Boolean(process.env.SMTP_HOST && process.env.EMAIL_FROM)

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)

function block(part: EmailPart, dir: "ltr" | "rtl") {
  const align = dir === "rtl" ? "right" : "left"
  const lines = part.lines.map((l) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#334155">${esc(l)}</p>`).join("")
  const button = part.button
    ? `<p style="margin:20px 0 4px"><a href="${esc(part.button.url)}" style="display:inline-block;background:#1e3a5f;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;font-size:15px">${esc(part.button.label)}</a></p>`
    : ""
  return `<div dir="${dir}" style="text-align:${align};font-family:${dir === "rtl" ? "Tahoma,Arial" : "Helvetica,Arial"},sans-serif">
  <h2 style="margin:0 0 14px;font-size:20px;color:#0f172a">${esc(part.heading)}</h2>${lines}${button}</div>`
}

export function renderEmail(email: Email) {
  const html = `<!doctype html><html><body style="margin:0;background:#f1f5f9;padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:10px;overflow:hidden">
<tr><td style="background:#0f172a;padding:18px 28px;color:#e7c873;font:bold 20px Helvetica,Arial,sans-serif;letter-spacing:2px">LABAYAK <span style="font-weight:normal;font-size:16px">لبيك</span></td></tr>
<tr><td style="padding:28px">${block(email.en, "ltr")}</td></tr>
<tr><td style="padding:0 28px"><hr style="border:none;border-top:1px solid #e2e8f0;margin:0"></td></tr>
<tr><td style="padding:28px">${block(email.ar, "rtl")}</td></tr>
<tr><td style="padding:16px 28px;background:#f8fafc;color:#94a3b8;font:12px Helvetica,Arial,sans-serif">Labayak · Powered by GraceLink</td></tr>
</table></td></tr></table></body></html>`
  const plain = (p: EmailPart) => [p.heading, "", ...p.lines, p.button ? `${p.button.label}: ${p.button.url}` : ""].join("\n")
  return { html, text: `${plain(email.en)}\n\n----\n\n${plain(email.ar)}` }
}

/** Sends one email. Never throws: a failed email must not break a booking. */
export async function sendEmail(container: Container, email: Email): Promise<{ sent: boolean; reason?: string }> {
  const logger = container.resolve("logger")
  const to = (Array.isArray(email.to) ? email.to : [email.to]).filter((x): x is string => Boolean(x && x.includes("@")))
  if (!to.length) return { sent: false, reason: "no recipient" }
  const subject = email.subject_ar ? `${email.subject} | ${email.subject_ar}` : email.subject
  try {
    const s = await loadSettings(container)
    if (!s.email.enabled) return { sent: false, reason: "emails are switched off" }
    const conn = smtp()
    if (!conn) {
      logger.info(`[email not sent: no SMTP set up] to ${to.join(", ")}: ${subject}`)
      return { sent: false, reason: "SMTP is not set up on the server" }
    }
    const { html, text } = renderEmail(email)
    await conn.transport.sendMail({
      from: s.email.from_name ? { name: s.email.from_name, address: conn.from } : conn.from,
      to,
      subject,
      html,
      text,
    })
    return { sent: true }
  } catch (e) {
    logger.warn(`[email failed] to ${to.join(", ")}: ${subject}: ${(e as Error).message}`)
    return { sent: false, reason: (e as Error).message }
  }
}
