import { withLock } from "../../../lib/security"
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { listDepartmentRecords, listTeams, suggestTeam } from "../../../lib/departments"
import { notify } from "../../../lib/notify"
import { pkgService, type PackageItem } from "../../../lib/packages"
import type { AdminAssignType } from "../../validators/packages"

/**
 * GET /admin/assignments — paid work waiting to be given to teams:
 * direct purchases (paid) and customer bookings (payment confirmed). Each
 * item comes with the team Labayak suggests.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc = pkgService(req)
  const [purchases, bookings, departments] = await Promise.all([
    svc.listPackagePurchases({ status: "paid" }, { order: { created_at: "ASC" }, take: 300 }),
    svc.listPackageBookings({ status: "confirmed", payment_status: "confirmed" }, { order: { created_at: "ASC" }, take: 300 }),
    listTeams(req.scope),
  ])
  const pkgs = bookings.length ? await svc.listUmrahPackages({ id: [...new Set(bookings.map((b) => b.package_id))] }, { take: 300 }) : []
  const pkgById = new Map(pkgs.map((p) => [p.id, p]))
  const withSuggestions = (items: PackageItem[]) => items.map((i) => ({ ...i, suggested_seller_id: suggestTeam(i, departments) }))
  const work = [
    ...purchases.map((p) => ({
      source_type: "purchase" as const,
      source_id: p.id,
      title: p.package_title,
      agency_name: p.agency_name,
      travellers: p.travellers,
      departure_date: p.departure_date,
      return_date: p.return_date,
      paid_at: p.confirmed_at ?? p.paid_at,
      contact: p.group_name ? `Group: ${p.group_name}` : null,
      items: withSuggestions((p.items as unknown as PackageItem[]) ?? []),
    })),
    ...bookings.map((b) => {
      const p = pkgById.get(b.package_id)
      return {
        source_type: "booking" as const,
        source_id: b.id,
        title: b.package_title,
        agency_name: p?.agency_name ?? null,
        travellers: b.travellers,
        departure_date: p?.departure_date ?? null,
        return_date: p?.return_date ?? null,
        paid_at: b.confirmed_at,
        contact: `${b.lead_name}${b.nationality ? ` (${b.nationality})` : ""}`,
        items: withSuggestions((p?.items as unknown as PackageItem[]) ?? []),
      }
    }),
  ].sort((a, b) => String(a.paid_at).localeCompare(String(b.paid_at)))
  const deptNames = new Map((await listDepartmentRecords(req.scope)).map((d) => [d.handle, d.name]))
  res.json({
    work,
    // Open teams, each with its department, for the "assign to" lists.
    departments: departments
      .filter((d) => d.status === "open" && !d.frozen)
      .map(({ id, name, department }) => ({ id, name, department, department_name: department ? deptNames.get(department) ?? null : null })),
  })
}

/**
 * POST /admin/assignments { source_type, source_id, assignments: [{ item_id, seller_id }] }
 * Gives every item of a paid purchase or booking to a team. Items for
 * the same team become one team order.
 */
async function handlePost(req: AuthenticatedMedusaRequest<AdminAssignType>, res: MedusaResponse) {
  const svc = pkgService(req)
  const { source_type, source_id, assignments, note } = req.validatedBody
  const departments = await listTeams(req.scope)
  const open = new Map(departments.filter((d) => d.status === "open").map((d) => [d.id, d]))

  let items: PackageItem[]
  let base: Record<string, unknown>
  if (source_type === "purchase") {
    const p = await svc.retrievePackagePurchase(source_id)
    if (p.status !== "paid") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Only paid purchases waiting for assignment can be assigned")
    items = (p.items as unknown as PackageItem[]) ?? []
    base = {
      package_id: p.package_id,
      package_title: p.package_title,
      agency_customer_id: p.agency_customer_id,
      agency_name: p.agency_name,
      travellers: p.travellers,
      departure_date: p.departure_date,
      return_date: p.return_date,
      contact: { kind: "agency", name: p.agency_name, group_name: p.group_name, notes: p.notes },
    }
  } else {
    const b = await svc.retrievePackageBooking(source_id)
    if (b.status !== "confirmed" || b.payment_status !== "confirmed") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Only paid bookings waiting for assignment can be assigned")
    }
    const [p] = await svc.listUmrahPackages({ id: b.package_id })
    items = (p?.items as unknown as PackageItem[]) ?? []
    base = {
      package_id: b.package_id,
      package_title: b.package_title,
      agency_customer_id: b.agency_customer_id,
      agency_name: p?.agency_name ?? null,
      travellers: b.travellers,
      departure_date: p?.departure_date ?? null,
      return_date: p?.return_date ?? null,
      contact: { kind: "customer", name: b.lead_name, phone: b.phone, email: b.email, nationality: b.nationality, notes: b.notes },
    }
  }

  const chosen = new Map(assignments.map((a) => [a.item_id, a.seller_id]))
  const missing = items.filter((i) => !chosen.has(i.id))
  if (missing.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, `Choose a team for: ${missing.map((i) => i.title).join(", ")}`)
  for (const sellerId of chosen.values()) {
    if (!open.has(sellerId)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "One of the chosen teams isn't active")
  }
  const bySeller = new Map<string, PackageItem[]>()
  for (const i of items) bySeller.set(chosen.get(i.id)!, [...(bySeller.get(chosen.get(i.id)!) ?? []), i])

  const orders: any[] = await (svc.createDepartmentOrders as any)(
    [...bySeller.entries()].map(([seller_id, list]) => ({
      ...base,
      seller_id,
      source_type,
      source_id,
      items: list as any,
      status: "assigned",
      admin_note: note ?? null,
      assigned_by: req.auth_context.actor_id,
    })) as any
  )
  if (source_type === "purchase") await svc.updatePackagePurchases({ id: source_id, status: "assigned" } as any)
  else await svc.updatePackageBookings({ id: source_id, status: "assigned" } as any)
  for (const o of orders) notify.departmentAssigned(req.scope, o as any)
  res.status(201).json({ department_orders: orders })
}

/** One request at a time per record, so money and seats can't be counted twice. */
export async function POST(req: AuthenticatedMedusaRequest<AdminAssignType>, res: MedusaResponse) {
  return withLock(req.scope, `assign:${(req.validatedBody as any).source_type}:${(req.validatedBody as any).source_id}`, () => handlePost(req, res))
}
