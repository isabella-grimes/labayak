import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

/**
 * GET /admin/agencies?status=pending|approved|rejected
 * Agency accounts (registered on the agents site). Agency count is small, so
 * this filters in memory; move to a metadata index if it grows large.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const customers = await req.scope.resolve(Modules.CUSTOMER).listCustomers(
    { has_account: true },
    { select: ["id", "email", "first_name", "last_name", "company_name", "phone", "metadata", "created_at"], order: { created_at: "DESC" }, take: 5000 }
  )
  const status = req.query.status as string | undefined
  const agencies = customers
    .filter((c) => (c.metadata as any)?.account_type === "agency")
    .filter((c) => !status || (c.metadata as any)?.agency_status === status)
    .map((c) => ({
      id: c.id,
      email: c.email,
      first_name: c.first_name,
      last_name: c.last_name,
      company_name: c.company_name,
      phone: c.phone,
      created_at: c.created_at,
      agency_status: (c.metadata as any)?.agency_status ?? "pending",
      agency_note: (c.metadata as any)?.agency_note ?? null,
    }))
  res.json({ agencies, count: agencies.length })
}
