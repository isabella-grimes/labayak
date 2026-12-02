import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listAgents } from "../../../lib/agents"
import { urls } from "../../../lib/notify"
import { pkgService } from "../../../lib/packages"

/**
 * GET /admin/overview — the numbers on the admin Dashboard.
 *
 * "Sales" are confirmed payments: customer package bookings (what the
 * customer paid) and agents' direct package purchases (what the agent paid).
 * Days, weeks and months are counted in Saudi time (UTC+3, no daylight
 * saving); a week runs Sunday to Saturday.
 */
const KSA_MS = 3 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

const num = (v: unknown) => Number((v as any)?.numeric ?? v ?? 0) || 0
/** Days since 1970-01-01 in Saudi time. */
const ksaDay = (d: Date) => Math.floor((d.getTime() + KSA_MS) / DAY_MS)
const ksaDate = (d: Date) => new Date(d.getTime() + KSA_MS)

type Sale = { amount: number; at: Date; agent: string | null; paid: boolean }

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc = pkgService(req)
  const [bookings, purchases, orders, packages, agents] = await Promise.all([
    svc.listPackageBookings({}, {
      select: ["id", "total", "payment_status", "status", "paid_at", "confirmed_at", "created_at", "agency_customer_id"],
      take: 50000,
    }),
    svc.listPackagePurchases({}, {
      select: ["id", "cost_total", "payment_status", "status", "paid_at", "confirmed_at", "created_at", "agency_customer_id"],
      take: 50000,
    }),
    svc.listDepartmentOrders({}, { select: ["id", "status"], take: 50000 }),
    svc.listUmrahPackages({ status: "published" }, {
      select: ["id", "title", "title_ar", "agency_name", "origin_city", "origin_country", "trip_type", "price_per_person", "currency_code", "seats_total", "seats_sold", "featured", "nights_makkah", "nights_madinah", "departure_date", "published_at"],
      order: { published_at: "DESC" },
      take: 200,
    }),
    listAgents(req.scope),
  ])

  // Every sale, paid or still awaiting payment (rejected and cancelled ones aside).
  const sales: Sale[] = [
    ...bookings
      .filter((b) => b.payment_status !== "rejected" && b.status !== "cancelled")
      .map((b) => ({
        amount: num(b.total),
        at: new Date((b.paid_at ?? b.confirmed_at ?? b.created_at) as any),
        agent: b.agency_customer_id,
        paid: b.payment_status === "confirmed",
      })),
    ...purchases
      .filter((p) => p.payment_status !== "rejected" && p.status !== "cancelled")
      .map((p) => ({
        amount: num(p.cost_total),
        at: new Date((p.paid_at ?? p.confirmed_at ?? p.created_at) as any),
        agent: p.agency_customer_id,
        paid: p.payment_status === "confirmed",
      })),
  ]
  const paid = sales.filter((s) => s.paid)

  // This week (Sunday → today) against the same days last week.
  const now = new Date()
  const today = ksaDay(now)
  const weekday = ksaDate(now).getUTCDay() // 0 = Sunday
  const weekStart = today - weekday
  const perDay = (start: number) =>
    Array.from({ length: 7 }, (_, i) => paid.filter((s) => ksaDay(s.at) === start + i).reduce((t, s) => t + s.amount, 0))
  const thisWeek = perDay(weekStart)
  const lastWeek = perDay(weekStart - 7)
  const soFar = thisWeek.slice(0, weekday + 1).reduce((a, b) => a + b, 0)
  const lastSoFar = lastWeek.slice(0, weekday + 1).reduce((a, b) => a + b, 0)

  // Month by month, this year and last year.
  const year = ksaDate(now).getUTCFullYear()
  const month = ksaDate(now).getUTCMonth()
  const byMonth = (y: number) =>
    Array.from({ length: 12 }, (_, m) =>
      paid
        .filter((s) => {
          const d = ksaDate(s.at)
          return d.getUTCFullYear() === y && d.getUTCMonth() === m
        })
        .reduce((t, s) => t + s.amount, 0)
    )
  const thisYear = byMonth(year)
  const lastYear = byMonth(year - 1)
  const avg = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0)

  // Team orders by stage. "Waiting" = paid sales not yet handed to a team.
  const waiting =
    purchases.filter((p) => p.status === "paid").length + bookings.filter((b) => b.status === "confirmed").length
  const stage = {
    completed: orders.filter((o) => o.status === "completed").length,
    in_progress: orders.filter((o) => o.status === "assigned" || o.status === "in_progress").length,
    waiting,
  }

  // Agents with the most sales this year.
  const yearSales = sales.filter((s) => ksaDate(s.at).getUTCFullYear() === year && s.agent)
  const agentName = new Map(
    agents.map((a) => [a.id, a.company_name || [a.first_name, a.last_name].filter(Boolean).join(" ") || a.email])
  )
  const byAgent = new Map<string, { paid: number; pending: number; sales: number }>()
  for (const s of yearSales) {
    const row = byAgent.get(s.agent!) ?? { paid: 0, pending: 0, sales: 0 }
    if (s.paid) row.paid += s.amount
    else row.pending += s.amount
    row.sales += 1
    byAgent.set(s.agent!, row)
  }
  const livePackages = new Map<string, number>()
  const allPackages = await svc.listUmrahPackages({ status: "published" }, { select: ["agency_customer_id"], take: 5000 })
  for (const p of allPackages) livePackages.set(p.agency_customer_id, (livePackages.get(p.agency_customer_id) ?? 0) + 1)
  const topAgents = [...byAgent.entries()]
    .filter(([id]) => agentName.has(id))
    .sort((a, b) => b[1].paid - a[1].paid || b[1].pending - a[1].pending)
    .slice(0, 3)
    .map(([id, r]) => ({
      id,
      name: agentName.get(id)!,
      paid: r.paid,
      pending: r.pending,
      sales: r.sales,
      live_packages: livePackages.get(id) ?? 0,
    }))

  // Live packages to show: featured first, then the newest.
  const showcase = [...packages]
    .sort((a, b) => Number(b.featured) - Number(a.featured))
    .slice(0, 3)
    .map((p) => ({
      id: p.id,
      title: p.title || p.title_ar || "Umrah package",
      agency_name: p.agency_name,
      origin_city: p.origin_city,
      trip_type: p.trip_type,
      nights: (p.nights_makkah ?? 0) + (p.nights_madinah ?? 0),
      price_per_person: p.price_per_person == null ? null : num(p.price_per_person),
      currency_code: p.currency_code,
      seats_left: Math.max(0, (p.seats_total ?? 0) - (p.seats_sold ?? 0)),
      seats_total: p.seats_total ?? 0,
      featured: p.featured,
      departure_date: p.departure_date,
      url: `${urls().store}/sa/packages/${p.id}`,
    }))

  res.json({
    currency_code: "sar",
    today: weekday,
    week: {
      days: thisWeek,
      last_week: lastWeek,
      total: soFar,
      change: lastSoFar ? (soFar - lastSoFar) / lastSoFar : null,
    },
    trend: {
      year,
      month,
      this_year: thisYear,
      last_year: lastYear,
      // Averages over the months so far this year, and the whole of last year.
      average_this_year: avg(thisYear.slice(0, month + 1)),
      average_last_year: avg(lastYear),
    },
    orders: stage,
    packages: { live: packages.length, showcase },
    agents: { total: agents.length, top: topAgents },
  })
}
