import type { Metadata } from "next"
import { Suspense } from "react"
import { getT } from "@/i18n/server"
import { FlightSearch } from "@/components/sections/Packages/FlightSearch"

export const metadata: Metadata = { title: "Flight search" }

export default function FlightsPage() {
  return (
    <main className="container py-8">
      <Suspense fallback={<div className="h-40" />}>
        <Intro />
      </Suspense>
      <FlightSearch />
    </main>
  )
}

async function Intro() {
  const { t } = await getT()
  return (
    <>
      <h1 className="heading-xl text-primary">{t("pk.flights.title")}</h1>
      <p className="label-md mb-6 mt-1 max-w-2xl text-secondary">{t("pk.flights.intro")}</p>
    </>
  )
}
