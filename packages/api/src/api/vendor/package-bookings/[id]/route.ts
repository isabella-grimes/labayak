import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { bookingView, pkgService } from "../../../../lib/packages"
import type { ProviderUpdateBookingType } from "../../../validators/packages"

/**
 * POST /vendor/package-bookings/:id { status } — the lead provider moves a
 * paid booking on. For an agency's package the agency hands it over first
 * and the provider marks it completed. For the provider's own package there
 * is no agency: the provider starts the documents and completes it.
 */
export async function POST(req: AuthenticatedMedusaRequest<ProviderUpdateBookingType>, res: MedusaResponse) {
  const sellerId = (req as any).seller_context!.seller_id as string
  const svc = pkgService(req)
  const [b] = await svc.listPackageBookings({ id: req.params.id, lead_seller_id: sellerId })
  if (!b) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Booking not found")
  const own = !b.agency_customer_id
  const { status, provider_note } = req.validatedBody
  const allowed: Record<string, string[]> = own
    ? { documents: ["confirmed"], completed: ["documents"] }
    : { completed: ["with_provider"] }
  if (!(allowed[status] ?? []).includes(b.status)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      own ? "This booking can't move to that step now" : "The agency hasn't handed this booking over yet"
    )
  }
  const updated = await svc.updatePackageBookings({ id: b.id, status, provider_note: provider_note ?? b.provider_note ?? null } as any)
  res.json({ booking: bookingView(updated) })
}
