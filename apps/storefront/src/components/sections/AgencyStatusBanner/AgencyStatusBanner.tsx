import { retrieveCustomer } from "@/lib/data/customer"
import { getT } from "@/i18n/server"
import { IS_AGENTS_SITE } from "@/lib/site"

/**
 * Agents site only: tells a signed-in agency that it can't book yet
 * (waiting for approval, not approved, or not an agency account at all).
 * The backend enforces the same rules at checkout and hotel quotes.
 */
export async function AgencyStatusBanner() {
  if (!IS_AGENTS_SITE) return null
  const customer = await retrieveCustomer().catch(() => null)
  if (!customer) return null
  const meta = (customer.metadata ?? {}) as Record<string, unknown>
  const { t } = await getT()

  let title: string | null = null
  let text = ""
  if (meta.account_type !== "agency") {
    title = t("site.notAgencyTitle")
    text = t("site.notAgencyText")
  } else if (meta.agency_status === "rejected") {
    title = t("site.agencyRejectedTitle")
    text = t("site.agencyRejectedText")
  } else if (meta.agency_status !== "approved") {
    title = t("site.agencyPendingTitle")
    text = t("site.agencyPendingText")
  }
  if (!title) return null

  return (
    <div className="bg-warning-secondary text-warning" role="status" data-testid="agency-status-banner">
      <div className="container py-3">
        <p className="label-md font-semibold">{title}</p>
        <p className="label-sm">{text}</p>
      </div>
    </div>
  )
}
