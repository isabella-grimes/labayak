import type { MedusaContainer } from "@medusajs/framework/types"
import { notify } from "../lib/notify"
import { approvalState, daysLeft } from "../lib/provider-catalog/status"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../modules/provider-catalog"

/** Remind providers this many days before an approval runs out, and again on the last days. */
const REMIND_AT = [14, 3]

/**
 * Daily: tells providers (panel notification + email) when the approval for
 * one of their service types is about to run out, so they send updated
 * documents in time. Each reminder goes out once per approval end date.
 */
export default async function approvalExpiryReminders(container: MedusaContainer) {
  const svc: ProviderCatalogModuleService = container.resolve(PROVIDER_CATALOG_MODULE)
  const links = await svc.listProviderServiceTypes({ status: "approved" }, { take: 10000 })
  const soon = links.filter((l) => {
    const d = daysLeft(l)
    return approvalState(l) === "approved" && d !== null && d >= 0 && d <= REMIND_AT[0]
  })
  if (!soon.length) return
  const types = await svc.listServiceTypes({ id: [...new Set(soon.map((l) => l.service_type_id))] })
  const name = new Map(types.map((t) => [t.id, t.name]))
  for (const l of soon) {
    const d = daysLeft(l)!
    // One reminder per threshold: at 14 days, then again from 3 days.
    const stage = d <= REMIND_AT[1] ? "final" : "first"
    await notify
      .approvalExpiring(container, l.seller_id, `${l.id}:${stage}`, name.get(l.service_type_id) ?? "Service type", new Date(l.valid_until as any), d)
      .catch((e) => container.resolve("logger").warn(`[notify] expiry reminder failed: ${(e as Error).message}`))
  }
}

export const config = {
  name: "approval-expiry-reminders",
  // 06:00 UTC = 09:00 in Riyadh.
  schedule: "0 6 * * *",
}
