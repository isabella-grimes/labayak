import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { pkgService, requireAgency } from "../../../../lib/packages"
import { WALLET_MODULE } from "../../../../modules/wallet"

const r2 = (n: number) => Math.round(n * 100) / 100

/**
 * GET /store/agent/dashboard — the agency's summary: wallet balance, sales
 * on the customer site (revenue and the profit credited to the wallet),
 * direct purchases, and its packages by status.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const agency = await requireAgency(req)
  const svc = pkgService(req)
  const [packages, bookings, purchases, wallets] = await Promise.all([
    svc.listUmrahPackages({ agency_customer_id: agency.id }, { select: ["id", "status", "seats_total", "seats_sold"], take: 1000 }),
    svc.listPackageBookings({ agency_customer_id: agency.id }, { take: 5000 }),
    svc.listPackagePurchases({ agency_customer_id: agency.id }, { take: 5000 }),
    (req.scope.resolve(WALLET_MODULE) as any).listWallets({ customer_id: agency.id }) as Promise<{ balance: unknown }[]>,
  ])
  const paid = bookings.filter((b) => b.payment_status === "confirmed" && b.status !== "cancelled")
  const bought = purchases.filter((p) => p.payment_status === "confirmed" && p.status !== "cancelled")
  const byMonth = new Map<string, { month: string; sales: number; revenue: number; profit: number }>()
  for (const b of paid) {
    const month = new Date(b.confirmed_at ?? b.created_at).toISOString().slice(0, 7)
    const m = byMonth.get(month) ?? { month, sales: 0, revenue: 0, profit: 0 }
    m.sales += b.travellers
    m.revenue = r2(m.revenue + Number(b.total))
    m.profit = r2(m.profit + Number(b.agency_profit ?? 0))
    byMonth.set(month, m)
  }
  const count = (s: string) => packages.filter((p) => p.status === s).length
  res.json({
    wallet_balance: Number(wallets[0]?.balance ?? 0),
    sales: {
      bookings: paid.length,
      travellers: paid.reduce((s, b) => s + b.travellers, 0),
      revenue: r2(paid.reduce((s, b) => s + Number(b.total), 0)),
      profit: r2(paid.reduce((s, b) => s + Number(b.agency_profit ?? 0), 0)),
      awaiting_payment: bookings.filter((b) => ["unpaid", "submitted"].includes(b.payment_status) && b.status !== "cancelled").length,
      by_month: [...byMonth.values()].sort((a, b) => b.month.localeCompare(a.month)).slice(0, 12),
    },
    purchases: {
      count: bought.length,
      travellers: bought.reduce((s, p) => s + p.travellers, 0),
      spent: r2(bought.reduce((s, p) => s + Number(p.cost_total), 0)),
      awaiting_payment: purchases.filter((p) => ["unpaid", "submitted"].includes(p.payment_status) && p.status !== "cancelled").length,
    },
    packages: {
      draft: count("draft"),
      published: count("published"),
      unpublished: count("unpublished"),
      seats_sold: packages.reduce((s, p) => s + (p.seats_sold ?? 0), 0),
    },
  })
}
