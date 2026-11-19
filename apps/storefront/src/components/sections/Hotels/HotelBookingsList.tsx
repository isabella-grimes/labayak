"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useI18n } from "@/i18n/I18nProvider"
import { cancelHotelBooking, type HotelBooking } from "@/lib/data/hotels"
import { BookingSummary } from "./BookingSummary"

const badge: Record<HotelBooking["status"], string> = {
  quoted: "bg-component-secondary",
  confirmed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  failed: "bg-red-50 text-red-800 border-red-200",
  cancelled: "bg-component-secondary text-secondary",
}

export function HotelBookingsList({ bookings }: { bookings: HotelBooking[] }) {
  const { t, formatMoney } = useI18n()
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const cancel = async (b: HotelBooking) => {
    if (!window.confirm(t(b.refundable ? "hotels.cancelConfirm" : "hotels.cancelNonRefundable"))) {
      return
    }
    setBusy(b.id)
    setError(null)
    const res = await cancelHotelBooking(b.id)
    if (!res.ok) {
      setError(res.error)
    }
    setBusy(null)
    router.refresh()
  }

  if (!bookings.length) {
    return (
      <div className="rounded-sm border p-5 label-md">
        {t("hotels.noBookings")}{" "}
        <LocalizedClientLink href="/hotels" className="underline">
          {t("hotels.findHotels")}
        </LocalizedClientLink>
      </div>
    )
  }

  return (
    <div className="grid gap-4" data-testid="hotel-bookings">
      {error && (
        <p className="rounded-sm border border-red-200 bg-red-50 p-3 label-md text-red-800" role="alert">
          {error}
        </p>
      )}
      {bookings.map((b) => (
        <article key={b.id} className="grid gap-3 rounded-sm border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`rounded-sm border px-2 py-0.5 label-sm ${badge[b.status]}`}>
              {t(`hotels.status.${b.status}`)}
            </span>
            <span className="label-sm text-secondary font-mono" dir="ltr">
              {t("hotels.reference")}: {b.supplier_booking_id}
            </span>
          </div>
          <BookingSummary booking={b} compact />
          {b.status === "cancelled" && b.refund_amount != null && (
            <p className="label-md text-emerald-700">
              {t("hotels.cancelled", { amount: formatMoney(b.refund_amount) })}
            </p>
          )}
          {b.status === "confirmed" && (
            <div>
              <button
                type="button"
                onClick={() => cancel(b)}
                disabled={busy === b.id}
                className="rounded-sm border px-4 py-2 label-md hover:bg-component-hover disabled:opacity-60"
              >
                {busy === b.id ? t("common.loading") : t("hotels.cancel")}
              </button>
            </div>
          )}
        </article>
      ))}
    </div>
  )
}
