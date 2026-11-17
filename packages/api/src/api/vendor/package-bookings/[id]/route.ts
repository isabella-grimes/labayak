import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { bookingView, pkgService } from "../../../../lib/packages"
import { notify } from "../../../../lib/notify"
import type { ProviderUpdateBookingType } from "../../../validators/packages"

/** POST /vendor/package-bookings/:id — the provider marks a handed-over booking completed. */
export async function POST(req: AuthenticatedMedusaRequest<ProviderUpdateBookingType>, res: MedusaResponse) {
  const sellerId = (req as any).seller_context!.seller_id as string
  const svc = pkgService(req)
  const [b] = await svc.listPackageBookings({ id: req.params.id, lead_seller_id: sellerId })
  if (!b) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Booking not found")
  if (b.status !== "with_provider") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The agency hasn't handed this booking over yet")
  }
  const updated = await svc.updatePackageBookings({ id: b.id, status: "completed", provider_note: req.validatedBody.provider_note ?? null } as any)
  notify.bookingCompleted(req.scope, updated as any)
  res.json({ booking: bookingView(updated) })
}
