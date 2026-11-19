import { MedusaError } from "@medusajs/framework/utils"
import { activePlugin, logPlugin, pluginDef } from "."
import { testOdoo } from "./accounting"
import { normalisePhone, sendSms, sendWhatsApp } from "./messaging"
import { testMoyasar } from "./moyasar"

type Container = { resolve: (k: string) => any }

/** "Test" button in Admin → Plugins. The plugin must be saved and switched on. */
export async function runPluginTest(container: Container, id: string, input: { phone?: string }) {
  const def = pluginDef(id)
  if (!def?.testable) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This plugin has no test")
  const cfg = await activePlugin(container, id)
  if (!cfg) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `Switch ${def.name} on and fill in its keys first`)
  const to = def.test_needs === "phone" ? normalisePhone(input.phone) : null
  if (def.test_needs === "phone" && !to) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter a phone number to send the test to")
  try {
    let message: string
    if (id === "moyasar") message = await testMoyasar(cfg)
    else if (id === "odoo") message = await testOdoo(cfg)
    else if (id === "whatsapp") message = `Sent to +${to} (message ${(await sendWhatsApp(cfg, to!, "this is a test message from Labayak.")) ?? "queued"}).`
    else if (id === "unifonic") message = `Sent to +${to} (message ${(await sendSms(cfg, to!, cfg.language === "en" ? "Labayak: this is a test message." : "لبيك: هذه رسالة تجريبية.")) ?? "queued"}).`
    else throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This plugin has no test")
    await logPlugin(container, { plugin_id: id, event: "test", status: "ok", message })
    return { ok: true, message }
  } catch (e) {
    if (e instanceof MedusaError) throw e
    const message = (e as Error).message
    await logPlugin(container, { plugin_id: id, event: "test", status: "error", message })
    return { ok: false, message }
  }
}
