import { activePlugin, http, logPlugin } from "."

/**
 * Text updates by WhatsApp (Meta Cloud API) and SMS (Unifonic), sent next to
 * the emails in src/lib/notify when those plugins are on. Failures are logged
 * in Admin → Plugins and never block the action that triggered them.
 */
type Container = { resolve: (k: string) => any }
export type Audience = "customers" | "agents"

const GRAPH = () => process.env.WHATSAPP_API_URL || "https://graph.facebook.com/v21.0"
const UNIFONIC = () => process.env.UNIFONIC_API_URL || "https://el.cloud.unifonic.com"

/**
 * Digits only, international format. Saudi local numbers (05xxxxxxxx or
 * 5xxxxxxxx) get 966; numbers with a + or 00 keep their country code.
 */
export function normalisePhone(raw: string | null | undefined): string | null {
  if (!raw) return null
  const t = raw.trim()
  let d = t.replace(/\D/g, "")
  if (t.startsWith("+")) return d.length >= 8 ? d : null
  if (d.startsWith("00")) d = d.slice(2)
  else if (/^05\d{8}$/.test(d)) d = `966${d.slice(1)}`
  else if (/^5\d{8}$/.test(d)) d = `966${d}`
  return d.length >= 8 && d.length <= 15 ? d : null
}

// WhatsApp template variables can't hold new lines, tabs or long runs of spaces.
const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, " · ").replace(/ {4,}/g, " ").slice(0, 1000)

export async function sendWhatsApp(cfg: Record<string, any>, to: string, text: string) {
  const r = await http(`${GRAPH()}/${encodeURIComponent(cfg.phone_number_id)}/messages`, {
    method: "POST",
    headers: { authorization: `Bearer ${cfg.access_token}`, "content-type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: { name: cfg.template_name, language: { code: cfg.template_language || "ar" }, components: [{ type: "body", parameters: [{ type: "text", text: oneLine(text) }] }] },
    }),
  })
  if (!r.ok) throw new Error(r.json?.error?.message || `WhatsApp answered ${r.status}`)
  return (r.json?.messages?.[0]?.id as string | undefined) ?? null
}

export async function sendSms(cfg: Record<string, any>, to: string, text: string) {
  const body = new URLSearchParams({ AppSid: cfg.app_sid, SenderID: cfg.sender_id, Recipient: to, Body: text.slice(0, 600), responseType: "JSON" })
  const r = await http(`${UNIFONIC()}/rest/SMS/messages`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body })
  if (!r.ok || r.json?.success === false || r.json?.success === "false") throw new Error(r.json?.message || r.json?.errorCode || `Unifonic answered ${r.status}`)
  return (r.json?.data?.MessageID as string | number | undefined)?.toString() ?? null
}

/**
 * Send a short update by every messaging plugin that is on for this audience.
 * `en` / `ar` are the same message in each language; each channel uses the
 * language it is set up for.
 */
export async function textUpdate(
  container: Container,
  m: { audience: Audience; phone: string | null | undefined; en: string; ar: string; event: string; ref?: string | null }
) {
  const to = normalisePhone(m.phone)
  const [wa, sms] = await Promise.all([activePlugin(container, "whatsapp"), activePlugin(container, "unifonic")])
  const jobs: Promise<void>[] = []
  for (const [id, cfg, send, lang] of [
    ["whatsapp", wa, sendWhatsApp, String(wa?.template_language ?? "ar").startsWith("ar") ? "ar" : "en"],
    ["unifonic", sms, sendSms, sms?.language === "en" ? "en" : "ar"],
  ] as const) {
    if (!cfg || !(cfg.audience as string[] | undefined)?.includes(m.audience)) continue
    if (!to) {
      jobs.push(logPlugin(container, { plugin_id: id, event: m.event, status: "skipped", ref: m.ref, message: "No usable phone number" }))
      continue
    }
    const text = `Labayak: ${lang === "ar" ? m.ar : m.en}`
    jobs.push(
      send(cfg, to, lang === "ar" ? text.replace(/^Labayak:/, "لبيك:") : text)
        .then((external_id) => logPlugin(container, { plugin_id: id, event: m.event, status: "ok", ref: m.ref, message: `To +${to}`, external_id }))
        .catch((e: Error) => logPlugin(container, { plugin_id: id, event: m.event, status: "error", ref: m.ref, message: `To +${to}: ${e.message}` }))
    )
  }
  await Promise.all(jobs)
}
