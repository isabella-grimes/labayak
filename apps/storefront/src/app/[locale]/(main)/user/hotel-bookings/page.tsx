import { Suspense } from "react"
import { redirect } from "next/navigation"

import { RouteFallback } from "@/components/molecules/RouteFallback/RouteFallback"
import { UserNavigation } from "@/components/molecules/UserNavigation/UserNavigation"
import { HotelBookingsList } from "@/components/sections/Hotels/HotelBookingsList"
import { getT } from "@/i18n/server"
import { retrieveCustomer } from "@/lib/data/customer"
import { listHotelBookings } from "@/lib/data/hotels"

export default function HotelBookingsPage() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Content />
    </Suspense>
  )
}

async function Content() {
  const customer = await retrieveCustomer()
  if (!customer) {
    redirect("/login")
  }
  const { t } = await getT()
  const res = await listHotelBookings()

  return (
    <main className="container">
      <div className="user-grid grid grid-cols-1 md:grid-cols-4 mt-6 gap-5 md:gap-8">
        <UserNavigation />
        <div className="md:col-span-3 grid gap-4 content-start">
          <h1 className="heading-xl uppercase">{t("hotels.myBookings")}</h1>
          <HotelBookingsList bookings={res.ok ? res.data.bookings : []} />
        </div>
      </div>
    </main>
  )
}
