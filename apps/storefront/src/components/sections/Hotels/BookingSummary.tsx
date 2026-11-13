"use client"

import { useI18n } from "@/i18n/I18nProvider"
import type { HotelBooking } from "@/lib/data/hotels"
import { nightsBetween } from "./utils"

/** Hotel, dates, rooms and total — shared by checkout, confirmation and the bookings list. */
export function BookingSummary({ booking, compact }: { booking: HotelBooking; compact?: boolean }) {
  const { t, formatMoney, formatDate } = useI18n()
  const nights = nightsBetween(booking.checkin, booking.checkout)
  const policy = booking.cancellation_policies?.[0]?.policies?.[0]
  const totalFee = (booking.cancellation_policies ?? []).reduce(
    (s, c) => s + (c.policies?.[0]?.fee ?? 0),
    0
  )

  return (
    <div className={`grid gap-3 ${compact ? "" : "rounded-sm border p-4"}`}>
      <div className="flex gap-3">
        {booking.hotel_photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={booking.hotel_photo}
            alt=""
            loading="lazy"
            className="h-20 w-24 shrink-0 rounded-sm object-cover"
          />
        )}
        <div className="min-w-0">
          <p className="label-lg font-semibold">{booking.hotel_name}</p>
          {booking.hotel_address && <p className="label-sm text-secondary">{booking.hotel_address}</p>}
          <p className="label-md" dir="ltr">
            {booking.checkin} → {booking.checkout}
          </p>
          <p className="label-sm text-secondary">{t("hotels.nights", { n: nights })}</p>
        </div>
      </div>
      <ul className="grid gap-1 label-md">
        {booking.rooms.map((r) => {
          const guest = booking.guests?.find((g) => g.occupancyNumber === r.occupancy_number)
          return (
            <li key={r.occupancy_number}>
              {t("hotels.room")} {r.occupancy_number}: {r.name}{" "}
              <span className="text-secondary">· {r.board}</span>
              {guest && (
                <span className="text-secondary">
                  {" "}
                  · {guest.firstName} {guest.lastName}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <p className={`label-sm ${booking.refundable ? "text-emerald-700" : "text-secondary"}`}>
        {booking.refundable ? t("hotels.refundable") : t("hotels.nonRefundable")}
        {booking.refundable && policy && (
          <span className="text-secondary">
            {" · "}
            {t("hotels.cancelFee", {
              date: formatDate(policy.after.replace(" ", "T") + "Z"),
              fee: formatMoney(totalFee),
            })}
          </span>
        )}
      </p>
      <div className="flex items-baseline justify-between border-t pt-3">
        <span className="label-md text-secondary">{t("hotels.totalStay")}</span>
        <span className="text-xl font-semibold tabular-nums" dir="ltr">
          {formatMoney(booking.sell_amount)}
        </span>
      </div>
    </div>
  )
}
