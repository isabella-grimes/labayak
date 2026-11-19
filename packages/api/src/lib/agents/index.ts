import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createCustomerAccountWorkflow, deleteCustomersWorkflow } from "@medusajs/medusa/core-flows"
import { WALLET_MODULE, WalletModuleService } from "../../modules/wallet"
import { UMRAH_PACKAGE_MODULE } from "../../modules/umrah-package"
import { syncAgencyGroup } from "../accounts/agency-group"
import { notify } from "../notify"

/**
 * Agents (agencies) are Medusa customers with metadata.account_type "agency".
 * Each one belongs to the team that created it
 * (metadata.agency_department_id): only that team can suspend, reset
 * or delete it and approve its wallet top-ups. The admin only monitors.
 */
export const DEPARTMENT_KEY = "agency_department_id"

type Container = MedusaContainer
type Customer = { id: string; email: string; company_name: string | null; first_name: string | null; last_name: string | null; phone: string | null; metadata: Record<string, unknown> | null; created_at: Date | string }

export type AgentRow = {
  id: string
  email: string
  company_name: string | null
  first_name: string | null
  last_name: string | null
  phone: string | null
  created_at: Date | string
  status: "approved" | "suspended"
  department_id: string | null
}

const n = (v: unknown) => Number(v ?? 0) || 0

function toRow(c: Customer): AgentRow {
  const m = (c.metadata ?? {}) as Record<string, unknown>
  return {
    id: c.id,
    email: c.email,
    company_name: c.company_name,
    first_name: c.first_name,
    last_name: c.last_name,
    phone: c.phone,
    created_at: c.created_at,
    // "rejected" and "pending" are from the old sign-up flow: both can't log in.
    status: m.agency_status === "approved" ? "approved" : "suspended",
    department_id: (m[DEPARTMENT_KEY] as string | undefined) ?? null,
  }
}

/** Every agent, or one team's agents. Agent counts are small: filtered in memory. */
export async function listAgents(container: Container, departmentId?: string): Promise<AgentRow[]> {
  const customers = (await container.resolve(Modules.CUSTOMER).listCustomers(
    { has_account: true },
    { select: ["id", "email", "first_name", "last_name", "company_name", "phone", "metadata", "created_at"], order: { created_at: "DESC" }, take: 5000 }
  )) as unknown as Customer[]
  return customers
    .filter((c) => (c.metadata as any)?.account_type === "agency")
    .map(toRow)
    .filter((a) => departmentId === undefined || a.department_id === departmentId)
}

/** One agent, checked against the team asking (when given). */
export async function getAgent(container: Container, id: string, departmentId?: string) {
  const c = (await container
    .resolve(Modules.CUSTOMER)
    .retrieveCustomer(id, { select: ["id", "email", "first_name", "last_name", "company_name", "phone", "metadata", "created_at"] })
    .catch(() => null)) as unknown as Customer | null
  if (!c || (c.metadata as any)?.account_type !== "agency") {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Agent not found")
  }
  const row = toRow(c)
  if (departmentId !== undefined && row.department_id !== departmentId) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Agent not found")
  }
  return { row, customer: c }
}

/** Wallet, purchases and customer sales per agent, for the monitoring tables. */
export async function agentStats(container: Container, ids: string[]) {
  const out = new Map<string, { wallet_balance: number; pending_topups: number; purchases: number; purchases_total: number; sales: number; sales_revenue: number; profit: number; live_packages: number }>()
  if (!ids.length) return out
  for (const id of ids) out.set(id, { wallet_balance: 0, pending_topups: 0, purchases: 0, purchases_total: 0, sales: 0, sales_revenue: 0, profit: 0, live_packages: 0 })
  const wallet: WalletModuleService = container.resolve(WALLET_MODULE)
  const pkg: any = container.resolve(UMRAH_PACKAGE_MODULE)
  const [wallets, topups, purchases, bookings, packages] = await Promise.all([
    wallet.listWallets({ customer_id: ids }),
    wallet.listTopupRequests({ customer_id: ids, status: "pending" as any }),
    pkg.listPackagePurchases({ agency_customer_id: ids }, { select: ["agency_customer_id", "cost_total", "status"], take: 10000 }),
    pkg.listPackageBookings({ agency_customer_id: ids, payment_status: "confirmed" }, { select: ["agency_customer_id", "total", "agency_profit", "status"], take: 10000 }),
    pkg.listUmrahPackages({ agency_customer_id: ids, status: "published" }, { select: ["agency_customer_id"], take: 10000 }),
  ])
  for (const w of wallets) out.get(w.customer_id)!.wallet_balance = n(w.balance)
  for (const t of topups) out.get(t.customer_id)!.pending_topups += 1
  for (const p of purchases as any[]) {
    if (p.status === "cancelled" || p.status === "pending") continue
    const s = out.get(p.agency_customer_id)!
    s.purchases += 1
    s.purchases_total += n(p.cost_total)
  }
  for (const b of bookings as any[]) {
    if (b.status === "cancelled") continue
    const s = out.get(b.agency_customer_id)!
    s.sales += 1
    s.sales_revenue += n(b.total)
    s.profit += n(b.agency_profit)
  }
  for (const p of packages as any[]) out.get(p.agency_customer_id)!.live_packages += 1
  return out
}

export async function createAgent(
  container: Container,
  input: { email: string; password: string; company_name: string; first_name?: string; last_name?: string | null; phone?: string | null },
  by: { departmentId: string; memberId: string }
) {
  const auth = container.resolve(Modules.AUTH)
  const email = input.email.trim().toLowerCase()
  const taken = await auth.listProviderIdentities({ provider: "emailpass", entity_id: email })
  if (taken.length) {
    throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "An account with this email already exists")
  }
  const { success, authIdentity, error } = await auth.register("emailpass", { body: { email, password: input.password } } as any)
  if (!success || !authIdentity) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, error || "Could not create the login")
  }
  try {
    const { result: customer } = await createCustomerAccountWorkflow(container).run({
      input: {
        authIdentityId: authIdentity.id,
        customerData: {
          email,
          company_name: input.company_name,
          first_name: input.first_name,
          last_name: input.last_name ?? undefined,
          phone: input.phone ?? undefined,
          metadata: {
            account_type: "agency",
            agency_status: "approved",
            [DEPARTMENT_KEY]: by.departmentId,
            agency_created_by: by.memberId,
            agency_reviewed_at: new Date().toISOString(),
          },
        },
      },
    })
    await syncAgencyGroup(container, customer.id, true)
    notify.agencyCreated(container, { email, company_name: input.company_name })
    return customer
  } catch (e) {
    // Don't leave a login behind without its account.
    await auth.deleteAuthIdentities([authIdentity.id]).catch(() => undefined)
    throw e
  }
}

export async function setAgentStatus(container: Container, customer: Customer, status: "approved" | "suspended", note: string | null) {
  await container.resolve(Modules.CUSTOMER).updateCustomers(customer.id, {
    metadata: { ...(customer.metadata ?? {}), agency_status: status, agency_note: note, agency_reviewed_at: new Date().toISOString() },
  })
  await syncAgencyGroup(container, customer.id, status === "approved")
}

/** The admin moves an agent to another team (that team then reviews its top-ups). */
export async function setAgentTeam(container: Container, customer: Customer, teamId: string) {
  await container.resolve(Modules.CUSTOMER).updateCustomers(customer.id, {
    metadata: { ...(customer.metadata ?? {}), [DEPARTMENT_KEY]: teamId },
  })
}

export async function setAgentPassword(container: Container, customer: Customer, password: string) {
  const { success, error } = await container.resolve(Modules.AUTH).updateProvider("emailpass", { entity_id: customer.email, password })
  if (!success) throw new MedusaError(MedusaError.Types.INVALID_DATA, error || "Could not change the password")
}

/** Why an agent can't be deleted yet (empty when it can). */
export async function deleteBlockers(container: Container, customerId: string) {
  const s = (await agentStats(container, [customerId])).get(customerId)!
  const pkg: any = container.resolve(UMRAH_PACKAGE_MODULE)
  const [openPurchases, openBookings] = await Promise.all([
    pkg.listPackagePurchases({ agency_customer_id: customerId, status: ["pending", "paid", "assigned", "in_progress"] }, { select: ["id"], take: 1 }),
    pkg.listPackageBookings({ agency_customer_id: customerId, status: { $nin: ["completed", "cancelled"] } }, { select: ["id"], take: 1 }),
  ])
  const reasons: string[] = []
  if (s.wallet_balance !== 0) reasons.push("its wallet balance isn't zero")
  if (s.pending_topups) reasons.push("it has top-ups waiting for your review")
  if (s.live_packages) reasons.push("it has packages live on the customer site")
  if (openPurchases.length) reasons.push("it has purchases still in progress")
  if (openBookings.length) reasons.push("customers' bookings of its packages are still open")
  return reasons
}

/**
 * Delete an agent: its login is removed (the email can be used again) and the
 * customer record is soft-deleted. Purchases, bookings and the wallet ledger
 * keep the agency's name, so history and reports stay intact.
 */
export async function deleteAgent(container: Container, customer: Customer) {
  const reasons = await deleteBlockers(container, customer.id)
  if (reasons.length) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `This agent can't be deleted yet: ${reasons.join("; ")}. Suspend it instead, or settle these first.`)
  }
  const auth = container.resolve(Modules.AUTH)
  const identities = await auth.listProviderIdentities({ provider: "emailpass", entity_id: customer.email })
  await syncAgencyGroup(container, customer.id, false)
  await deleteCustomersWorkflow(container).run({ input: { ids: [customer.id] } })
  const authIds = [...new Set(identities.map((i: any) => i.auth_identity_id).filter(Boolean))] as string[]
  if (authIds.length) await auth.deleteAuthIdentities(authIds)
}
