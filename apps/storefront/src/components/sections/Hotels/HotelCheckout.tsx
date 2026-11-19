"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useI18n } from "@/i18n/I18nProvider"
import { bookHotel, type HotelBooking } from "@/lib/data/hotels"

/** Lead guest per room + pay from wallet. The price comes from the server-side quote. */
export function HotelCheckout({ quote, balance }: { quote: HotelBooking; balance: number }) {
  const { t, formatMoney, formatDate } = useI18n()
  const router = useRouter()
  const [guests, setGuests] = useState(
    quote.rooms.map((r) => ({ occupancyNumber: r.occupancy_number, firstName: "", lastName: "" }))
  )
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const expired = quote.quote_expires_at ? new Date(quote.quote_expires_at) < new Date() : false
  const enough = balance >= quote.sell_amount
  const complete = guests.every((g) => g.firstName.trim() && g.lastName.trim())

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    const res = await bookHotel({ quote_id: quote.id, guests })
    if (res.ok) {
      router.refresh()
      return
    }
    setError(res.error)
    setSubmitting(false)
  }

  const input = "w-full rounded-sm border px-3 py-2 label-md bg-primary"

  return (
    <form onSubmit={submit} className="grid gap-4" data-testid="hotel-checkout">
      <fieldset className="grid gap-3 rounded-sm border p-4">
        <legend className="heading-sm uppercase px-1">{t("hotels.guestNames")}</legend>
        {quote.rooms.map((room, i) => (
          <div key={room.occupancy_number} className="grid gap-2 sm:grid-cols-[1fr_1fr] items-end">
            <p className="sm:col-span-2 label-sm text-secondary">
              {t("hotels.room")} {room.occupancy_number}: {room.name} · {room.board}
            </p>
            <label className="flex flex-col gap-1 label-sm">
              {t("hotels.firstName")}
              <input
                required
                maxLength={60}
                className={input}
                value={guests[i].firstName}
                onChange={(e) =>
                  setGuests(guests.map((g, j) => (j === i ? { ...g, firstName: e.target.value } : g)))
                }
                autoComplete="off"
              />
            </label>
            <label className="flex flex-col gap-1 label-sm">
              {t("hotels.lastName")}
              <input
                required
                maxLength={60}
                className={input}
                value={guests[i].lastName}
                onChange={(e) =>
                  setGuests(guests.map((g, j) => (j === i ? { ...g, lastName: e.target.value } : g)))
                }
                autoComplete="off"
              />
            </label>
          </div>
        ))}
      </fieldset>

      <div className="grid gap-2 rounded-sm border p-4 label-md">
        <div className="flex justify-between">
          <span className="text-secondary">{t("checkout.walletBalance")}</span>
          <span dir="ltr" className="tabular-nums">{formatMoney(balance)}</span>
        </div>
        {enough && (
          <div className="flex justify-between">
            <span className="text-secondary">{t("checkout.walletAfter")}</span>
            <span dir="ltr" className="tabular-nums">{formatMoney(balance - quote.sell_amount)}</span>
          </div>
        )}
        {quote.quote_expires_at && !expired && (
          <p className="label-sm text-secondary">
            {t("hotels.priceLocked", { time: formatDate(quote.quote_expires_at) })}
          </p>
        )}
      </div>

      {expired && (
        <p className="rounded-sm border border-amber-200 bg-amber-50 p-3 label-md text-amber-900" role="alert">
          {t("hotels.expired")}
        </p>
      )}
      {!enough && !expired && (
        <p className="rounded-sm border border-red-200 bg-red-50 p-3 label-md text-red-800" role="alert">
          {t("hotels.walletShort", { balance: formatMoney(balance) })}{" "}
          <LocalizedClientLink href="/user/wallet" className="underline">
            {t("checkout.topUpWallet")}
          </LocalizedClientLink>
        </p>
      )}
      {error && (
        <p className="rounded-sm border border-red-200 bg-red-50 p-3 label-md text-red-800" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting || expired || !enough || !complete}
        className="rounded-sm bg-action px-6 py-3 label-md uppercase text-action-on-primary hover:bg-action-hover disabled:opacity-50"
        data-testid="hotel-pay-wallet"
      >
        {submitting ? t("hotels.booking") : t("hotels.payWallet", { amount: formatMoney(quote.sell_amount) })}
      </button>
    </form>
  )
}
