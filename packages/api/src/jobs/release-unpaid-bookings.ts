import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { notify } from "../lib/notify"
import { UMRAH_PACKAGE_MODULE } from "../modules/umrah-package"

/**
 * Hourly: a customer booking holds its seats until it is paid. If nothing has
 * been paid or reported after BOOKING_HOLD_HOURS (72 by default), the booking
 * is cancelled and its seats go back on sale, so nobody can block a package
 * by booking every seat and never paying. Bookings with a payment sent or
 * waiting for Labayak's check are never touched.
 */
export default async function releaseUnpaidBookings(container: MedusaContainer) {
  const hours = Math.max(1, Number(process.env.BOOKING_HOLD_HOURS ?? 72))
  const svc: any = container.resolve(UMRAH_PACKAGE_MODULE)
  const locking = container.resolve(Modules.LOCKING)
  const before = new Date(Date.now() - hours * 3_600_000)
  const stale = await svc.listPackageBookings(
    { status: "pending", payment_status: ["unpaid", "rejected"], created_at: { $lt: before } },
    { take: 500 }
  )
  for (const s of stale) {
    await locking.execute(`package-booking:${s.id}`, async () => {
      const [b] = await svc.listPackageBookings({ id: s.id })
      if (!b || b.status !== "pending" || !["unpaid", "rejected"].includes(b.payment_status)) return
      await locking.execute(`package-seats:${b.package_id}`, async () => {
        const [p] = await svc.listUmrahPackages({ id: b.package_id })
        if (p) await svc.updateUmrahPackages({ id: p.id, seats_sold: Math.max(0, p.seats_sold - b.travellers) })
      })
      const updated = await svc.updatePackageBookings({
        id: b.id,
        status: "cancelled",
        admin_note: `Cancelled automatically: not paid within ${hours} hours`,
      })
      notify.bookingCancelled(container as any, updated)
    })
  }
  if (stale.length) container.resolve("logger").info(`[bookings] released ${stale.length} unpaid booking(s)`)
}

export const config = {
  name: "release-unpaid-bookings",
  schedule: "17 * * * *",
}
