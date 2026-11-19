import type { PackageBooking } from "@/lib/data/packages"

/** Translation key for what a booking's state means to the customer. */
export const labelFor = (b: Pick<PackageBooking, "status" | "payment_status">) =>
  `pk.booking.status.${b.status === "pending" && b.payment_status === "submitted" ? "pendingCheck" : b.status}`
