import { redirect } from "next/navigation"
import { retrieveCustomer } from "@/lib/data/customer"
import { getT } from "@/i18n/server"
import { IS_AGENTS_SITE } from "@/lib/site"

/**
 * Agents site only: pages render for approved agency accounts and nobody
 * else. Accounts are created by a Labayak admin, so there is no sign-up.
 * The proxy already sends visitors without a session to /login; this also
 * stops customer accounts and suspended agencies. The API enforces the same
 * rule on every agent route.
 */
export async function AgentGate({ children }: { children: React.ReactNode }) {
  if (!IS_AGENTS_SITE) return <>{children}</>
  const customer = await retrieveCustomer().catch(() => null)
  if (!customer) redirect("/login?sessionRequired=true")
  const meta = (customer.metadata ?? {}) as Record<string, unknown>
  if (meta.account_type === "agency" && meta.agency_status === "approved") return <>{children}</>

  const { t } = await getT()
  const text = meta.account_type !== "agency"
    ? t("site.notAgencyText")
    : meta.agency_status === "rejected" ? t("site.agencyRejectedText") : t("site.agencyPendingText")
  return (
    <main className="container py-16" data-testid="agent-gate">
      <div className="mx-auto max-w-xl rounded-sm border p-8 text-center">
        <h1 className="heading-md text-primary">{t("site.lockedTitle")}</h1>
        <p className="label-md mt-3 text-secondary">{text}</p>
      </div>
    </main>
  )
}
