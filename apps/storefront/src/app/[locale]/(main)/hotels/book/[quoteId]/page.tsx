import { Suspense } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { BookingSummary } from "@/components/sections/Hotels/BookingSummary"
import { HotelCheckout } from "@/components/sections/Hotels/HotelCheckout"
import { getT } from "@/i18n/server"
import { getHotelBooking } from "@/lib/data/hotels"
import { getWallet } from "@/lib/data/wallet"

type Params = Promise<{ quoteId: string }>

/** Checkout for a locked hotel quote; after payment the same page shows the confirmation. */
export default function HotelBookPage({ params }: { params: Params }) {
  return (
    <main className="container max-w-3xl py-6">
      <Suspense fallback={<div className="h-96 rounded-sm bg-component-secondary animate-pulse motion-reduce:animate-none" />}>
        <Content params={params} />
      </Suspense>
    </main>
  )
}

async function Content({ params }: { params: Params }) {
  const { t } = await getT()
  const { quoteId } = await params
  const [res, wallet] = await Promise.all([getHotelBooking(quoteId), getWallet()])

  if (!res.ok) {
    return (
      <p className="rounded-sm border p-5 label-md" role="alert">
        {res.status === 401 ? t("hotels.signIn") : res.error}
      </p>
    )
  }
  const booking = res.data.booking

  if (booking.status === "confirmed" || booking.status === "cancelled") {
    return (
      <section className="grid gap-4" data-testid="hotel-confirmation">
        <div
          className={`rounded-sm border p-5 ${booking.status === "confirmed" ? "border-emerald-200 bg-emerald-50" : ""}`}
        >
          <h1 className="heading-md">
            {booking.status === "confirmed" ? `✓ ${t("hotels.confirmed")}` : t("hotels.status.cancelled")}
          </h1>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 label-md">
            <dt className="text-secondary">{t("hotels.reference")}</dt>
            <dd className="font-mono" dir="ltr">{booking.supplier_booking_id}</dd>
            {booking.hotel_confirmation_code && (
              <>
                <dt className="text-secondary">{t("hotels.confirmationCode")}</dt>
                <dd className="font-mono" dir="ltr">{booking.hotel_confirmation_code}</dd>
              </>
            )}
          </dl>
          {booking.sandbox && <p className="mt-2 label-sm text-amber-900">{t("hotels.sandbox")}</p>}
        </div>
        <BookingSummary booking={booking} />
        <div className="flex flex-wrap gap-3">
          <LocalizedClientLink href="/user/hotel-bookings" className="rounded-sm border px-4 py-2 label-md">
            {t("hotels.myBookings")}
          </LocalizedClientLink>
          <LocalizedClientLink href="/hotels" className="rounded-sm border px-4 py-2 label-md">
            {t("hotels.findHotels")}
          </LocalizedClientLink>
        </div>
      </section>
    )
  }

  return (
    <section className="grid gap-4">
      <h1 className="heading-lg uppercase">{t("hotels.yourBooking")}</h1>
      <BookingSummary booking={booking} />
      <HotelCheckout quote={booking} balance={wallet?.wallet.balance ?? 0} />
    </section>
  )
}
