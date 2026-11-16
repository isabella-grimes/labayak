import type { MedusaRequest } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { assertApprovedAgency } from "../channels"
import { approvalState } from "../provider-catalog/status"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../../modules/provider-catalog"
import { UMRAH_PACKAGE_MODULE, UmrahPackageModuleService } from "../../modules/umrah-package"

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

/** Full view for the agency, lead provider and admin (includes costs). */
export const fullPackage = (p: any) => ({
  ...p,
  price_per_person: num(p.price_per_person),
  items: (p.items ?? []) as PackageItem[],
  cost_reference: ((p.items ?? []) as PackageItem[]).reduce((s, i) => s + (Number(i.unit_cost) || 0), 0),
  seats_left: Math.max(0, (p.seats_total ?? 0) - (p.seats_sold ?? 0)),
})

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
  price_per_person: num(p.price_per_person),
  currency_code: p.currency_code,
  seats_left: Math.max(0, (p.seats_total ?? 0) - (p.seats_sold ?? 0)),
  featured: p.featured,
  source: p.source ?? "agency",
  package_type: p.package_type ?? null,
  travel_from: p.travel_from ?? null,
  travel_until: p.travel_until ?? null,
  cancellation_policy: p.cancellation_policy ?? null,
  cancellation_policy_ar: p.cancellation_policy_ar ?? null,
  includes: ((p.items ?? []) as PackageItem[]).map((i) => ({
    kind: i.kind,
    service_type: i.service_type ?? null,
    title: i.title,
    title_ar: i.title_ar ?? null,
    provider_name: i.provider_name ?? null,
    details: i.kind === "service" ? {} : i.details ?? {},
  })),
})

export const bookingView = (b: any) => ({ ...b, price_per_person: num(b.price_per_person), total: num(b.total) })

/** A package customers can book right now. */
export const isBookable = (p: any, now = new Date()) =>
  p.status === "published" &&
  (p.seats_total ?? 0) - (p.seats_sold ?? 0) > 0 &&
  (!p.departure_date || new Date(p.departure_date).getTime() > now.getTime()) &&
  (!p.travel_until || endOfDayUtc(p.travel_until) > now.getTime())

const endOfDayUtc = (d: string | Date) => {
  const x = new Date(d)
  return Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate(), 23, 59, 59)
}

/** Dates a customer may choose for a package with a travel period: tomorrow at the earliest. */
export function travelWindow(p: any, now = new Date()) {
  if (!p.travel_from || !p.travel_until) return null
  const tomorrow = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1))
  const from = new Date(Math.max(new Date(p.travel_from).getTime(), tomorrow.getTime()))
  return { from: from.toISOString().slice(0, 10), until: new Date(p.travel_until).toISOString().slice(0, 10) }
}

/** Nusuk Umrah service names, for a provider's own package. */
export const SERVICE_TITLES: Record<string, { en: string; ar: string; icon: string }> = {
  visa: { en: "Umrah visa", ar: "تأشيرة العمرة", icon: "visa" },
  insurance: { en: "Umrah insurance", ar: "تأمين العمرة", icon: "default" },
  umrah_services: { en: "Umrah services", ar: "خدمات العمرة", icon: "default" },
  air_travel: { en: "Flights", ar: "الطيران", icon: "transport" },
  catering: { en: "Meals", ar: "الإعاشة", icon: "catering" },
  intercity_transport: { en: "Transport between Makkah and Madinah", ar: "النقل بين مكة والمدينة", icon: "transport" },
  airport_transfer: { en: "Airport transfers", ar: "النقل من وإلى المطار", icon: "transport" },
  meet_greet: { en: "Airport meet and greet", ar: "الاستقبال في المطار", icon: "default" },
  sightseeing: { en: "Ziyarat (guided visits)", ar: "الزيارات", icon: "default" },
  guide: { en: "Religious guide", ar: "مرشد ديني", icon: "default" },
}

/** Turns a provider's package form into package fields and items. */
export function providerPackageData(body: any, provider: { id: string; name: string }) {
  const id = () => `itm_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
  const items: PackageItem[] = []
  for (const h of body.hotels ?? []) {
    const nights = h.city === "makkah" ? body.nights_makkah : body.nights_madinah
    items.push({
      id: id(),
      kind: "hotel",
      title: h.name,
      provider_name: null,
      unit_cost: 0,
      details: { city: h.city, stars: h.stars ?? null, nights },
    })
  }
  if (body.transport) {
    items.push({ id: id(), kind: "custom", service_type: "transport", title: body.transport, unit_cost: 0, details: {} })
  }
  for (const key of body.services ?? []) {
    const s = SERVICE_TITLES[key]
    items.push({ id: id(), kind: "custom", service_type: s.icon, title: s.en, title_ar: s.ar, unit_cost: 0, details: { service: key } })
  }
  const extras = body.extras ? `\n\nAvailable at extra cost: ${body.extras}` : ""
  return {
    source: "provider" as const,
    source_url: body.source_url ?? null,
    agency_customer_id: null,
    agency_name: provider.name,
    lead_seller_id: provider.id,
    title: body.title,
    title_ar: body.title_ar ?? null,
    description: ((body.description ?? "") + extras).trim() || null,
    description_ar: body.description_ar ?? null,
    package_type: body.package_type ?? null,
    origin_country: body.origin_country ?? null,
    origin_city: body.origin_country ? body.origin_city ?? null : null,
    departure_date: null,
    return_date: null,
    travel_from: new Date(`${body.travel_from}T00:00:00Z`),
    travel_until: new Date(`${body.travel_until}T00:00:00Z`),
    nights_makkah: body.nights_makkah,
    nights_madinah: body.nights_madinah,
    price_per_person: body.price_per_person,
    currency_code: "sar",
    seats_total: body.seats_total,
    items,
    cancellation_policy: body.cancellation_policy ?? null,
    cancellation_policy_ar: body.cancellation_policy_ar ?? null,
  }
}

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
