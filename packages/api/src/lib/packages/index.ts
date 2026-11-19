import { hajjDays, hajjSeasonFor } from "../hajj"
import type { MedusaRequest } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { assertApprovedAgency } from "../channels"
import { approvalState } from "../provider-catalog/status"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../modules/provider-catalog"
import { UMRAH_PACKAGE_MODULE, UmrahPackageModuleService } from "../../modules/umrah-package"
import { applyWalletTransaction } from "../../workflows/wallet/utils/apply-transaction"

export type PackageItem = {
  id: string
  kind: "flight" | "hotel" | "service" | "custom"
  title: string
  title_ar?: string | null
  provider_name?: string | null
  // service items only
  listing_id?: string
  service_type?: string
  seller_id?: string | null
  pricing_unit?: string
  // The agency's cost reference: listing fee, or the price seen in search.
  unit_cost: number
  details?: Record<string, unknown>
}

export const pkgService = (req: { scope: { resolve: (k: string) => any } }): UmrahPackageModuleService =>
  req.scope.resolve(UMRAH_PACKAGE_MODULE)

/** The signed-in, approved agency behind an agents-site request. */
export async function requireAgency(req: MedusaRequest) {
  const id = (req as any).auth_context?.actor_id as string | undefined
  if (!id) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign in to your agency account")
  }
  const customer = await req.scope
    .resolve(Modules.CUSTOMER)
    .retrieveCustomer(id, { select: ["id", "email", "first_name", "last_name", "company_name", "phone", "metadata"] })
  assertApprovedAgency(customer)
  return customer
}

/** Builds a package item from a provider's listing; never trusts client prices. */
export async function itemFromListing(req: MedusaRequest, listingId: string): Promise<PackageItem> {
  const catalog: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const [listing] = await catalog.listServiceListings({ id: listingId, status: "approved", is_active: true })
  if (!listing || listing.fee == null || listing.frozen) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "This service is not available any more")
  }
  const type = await catalog.retrieveServiceType(listing.service_type_id)
  let providerName = listing.provider_name
  if (!listing.managed) {
    const [approval] = await catalog.listProviderServiceTypes({ seller_id: listing.seller_id!, service_type_id: listing.service_type_id })
    const { data } = await query.graph({ entity: "seller", fields: ["id", "name", "status"], filters: { id: listing.seller_id! } })
    if (approvalState(approval) !== "approved" || (data[0] as any)?.status !== "open") {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "This service is not available any more")
    }
    providerName = (data[0] as any).name
  }
  return {
    id: `itm_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    kind: "service",
    title: listing.title,
    title_ar: listing.title_ar,
    provider_name: providerName,
    listing_id: listing.id,
    service_type: type.handle,
    seller_id: listing.seller_id,
    pricing_unit: listing.pricing_unit,
    unit_cost: Number(listing.fee),
    details: (listing.details as Record<string, unknown>) ?? {},
  }
}

const num = (v: unknown) => (v == null ? null : Number(v))
const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * Whether an item's price is per traveller (flights, per-person services) or
 * a fixed amount for the whole group (hotel rooms as searched, vehicles,
 * per-group services, other costs).
 */
export const isPerPerson = (i: PackageItem) =>
  i.kind === "flight" || (i.kind === "service" && (i.pricing_unit ?? "per_person") === "per_person")

export function costSplit(items: PackageItem[]) {
  let perPerson = 0
  let fixed = 0
  for (const i of items) {
    const c = Number(i.unit_cost) || 0
    if (isPerPerson(i)) perPerson += c
    else fixed += c
  }
  return { per_person: round2(perPerson), fixed: round2(fixed) }
}

/** What the departments' services cost for a group of this size. */
export const costFor = (items: PackageItem[], travellers: number) => {
  const c = costSplit(items)
  return round2(c.per_person * travellers + c.fixed)
}

/** Cost per seat of a published package: fixed costs shared over its seats. */
export const costPerSeat = (items: PackageItem[], seats: number) => {
  const c = costSplit(items)
  return round2(c.per_person + c.fixed / Math.max(1, seats))
}

/** Full view for the agency, lead provider and admin (includes costs). */
export const fullPackage = (p: any) => ({
  ...p,
  price_per_person: num(p.price_per_person),
  items: (p.items ?? []) as PackageItem[],
  cost_reference: ((p.items ?? []) as PackageItem[]).reduce((s, i) => s + (Number(i.unit_cost) || 0), 0),
  cost: costSplit((p.items ?? []) as PackageItem[]),
  cost_per_seat: num(p.cost_per_seat),
  seats_left: Math.max(0, (p.seats_total ?? 0) - (p.seats_sold ?? 0)),
})

/** Expected Hajj days for a Hajj package's season (Umm al-Qura, subject to the moon sighting). */
function hajjSeasonView(departure: Date | string | null) {
  const season = hajjSeasonFor(departure)
  if (!season) return null
  const d = hajjDays(season)
  return { year: season.year, hijri: season.hijri, start: d.start.toISOString(), arafah: d.arafah.toISOString(), end: d.end.toISOString() }
}

/** What customers see: no supplier costs, no internal notes. */
export const publicPackage = (p: any) => ({
  id: p.id,
  title: p.title,
  title_ar: p.title_ar,
  description: p.description,
  description_ar: p.description_ar,
  agency_name: p.agency_name,
  origin_country: p.origin_country,
  origin_city: p.origin_city,
  departure_date: p.departure_date,
  return_date: p.return_date,
  nights_makkah: p.nights_makkah,
  nights_madinah: p.nights_madinah,
  trip_type: p.trip_type ?? "umrah",
  hajj_year: p.hajj_year ?? null,
  hajj_details: p.trip_type === "hajj" ? p.hajj_details ?? {} : null,
  hajj_season: p.trip_type === "hajj" ? hajjSeasonView(p.departure_date) : null,
  price_per_person: num(p.price_per_person),
  currency_code: p.currency_code,
  seats_left: Math.max(0, (p.seats_total ?? 0) - (p.seats_sold ?? 0)),
  featured: p.featured,
  includes: ((p.items ?? []) as PackageItem[]).map((i) => ({
    kind: i.kind,
    service_type: i.service_type ?? null,
    title: i.title,
    title_ar: i.title_ar ?? null,
    provider_name: i.provider_name ?? null,
    details: i.kind === "service" ? {} : i.details ?? {},
  })),
})

export const bookingView = (b: any) => ({
  ...b,
  price_per_person: num(b.price_per_person),
  total: num(b.total),
  cost_total: num(b.cost_total),
  agency_profit: num(b.agency_profit),
})

/** What a customer sees of their booking: no costs or profit. */
export const customerBookingView = (b: any) => {
  const { cost_total, agency_profit, profit_transaction_id, profit_credited_at, ...rest } = bookingView(b)
  return rest
}

export const purchaseView = (p: any) => ({ ...p, cost_total: num(p.cost_total) })

/** A package customers can book right now. */
export const isBookable = (p: any, now = new Date()) =>
  p.status === "published" &&
  (p.seats_total ?? 0) - (p.seats_sold ?? 0) > 0 &&
  (!p.departure_date || new Date(p.departure_date).getTime() > now.getTime())

export async function sellerNames(req: MedusaRequest, ids: (string | null | undefined)[]) {
  const list = [...new Set(ids.filter(Boolean))] as string[]
  if (!list.length) return new Map<string, string>()
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "seller", fields: ["id", "name"], filters: { id: list } })
  return new Map<string, string>(data.map((s: any) => [s.id, s.name] as [string, string]))
}

/** Providers that can lead a package: at least one service type approved, not frozen, not expired. */
export async function activeProviderIds(req: MedusaRequest) {
  const catalog: ProviderCatalogModuleService = req.scope.resolve(PROVIDER_CATALOG_MODULE)
  const approvals = await catalog.listProviderServiceTypes({ status: "approved" }, { take: 10000 })
  return new Set(approvals.filter((a) => approvalState(a) === "approved").map((a) => a.seller_id))
}

/**
 * Credits the agency's profit on a paid customer booking to its wallet.
 * Runs once per booking (profit_credited_at), through the wallet's single
 * money path. Returns the updated booking.
 */
export async function creditAgencyProfit(container: { resolve: (k: string) => any }, booking: any, by: string) {
  const svc: UmrahPackageModuleService = container.resolve(UMRAH_PACKAGE_MODULE)
  const profit = Number(booking.agency_profit ?? 0)
  if (booking.profit_credited_at || !(profit > 0) || !booking.agency_customer_id) return booking
  const tx = await applyWalletTransaction(container as any, {
    customer_id: booking.agency_customer_id,
    type: "credit",
    reason: "sales_profit",
    amount: profit,
    currency_code: booking.currency_code,
    reference: booking.id,
    note: `Profit on ${booking.package_title ?? "package"}: ${booking.travellers} traveller(s)`,
    created_by: by,
  })
  return svc.updatePackageBookings({ id: booking.id, profit_credited_at: new Date(), profit_transaction_id: tx.transaction_id } as any)
}

/**
 * After a department order changes: a purchase or booking is "in progress"
 * once any department has started, and "completed" once all have finished.
 * Returns the new status if it changed.
 */
export async function rollUpSource(container: { resolve: (k: string) => any }, sourceType: "purchase" | "booking", sourceId: string) {
  const svc: UmrahPackageModuleService = container.resolve(UMRAH_PACKAGE_MODULE)
  const orders = (await svc.listDepartmentOrders({ source_type: sourceType, source_id: sourceId })).filter((o) => o.status !== "cancelled")
  if (!orders.length) return null
  const next = orders.every((o) => o.status === "completed") ? "completed" : orders.some((o) => o.status !== "assigned") ? "in_progress" : "assigned"
  if (sourceType === "purchase") {
    const p = await svc.retrievePackagePurchase(sourceId)
    if (p.status === next || p.status === "cancelled") return null
    await svc.updatePackagePurchases({ id: sourceId, status: next } as any)
  } else {
    const b = await svc.retrievePackageBooking(sourceId)
    if (b.status === next || b.status === "cancelled") return null
    await svc.updatePackageBookings({ id: sourceId, status: next } as any)
  }
  return next
}
