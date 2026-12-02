import type { Metadata } from "next"
import { getT } from "@/i18n/server"
import { FlightSearch } from "@/components/sections/Packages/FlightSearch"
import { GraceLinkTravel } from "@/components/atoms/GraceLinkTravel/GraceLinkTravel"
import { PageTitle } from "@/components/sections/AgentWorkspace/List"

export const metadata: Metadata = { title: "Flight search" }

export default function FlightsPage() {
  return (
    <main className="container py-6">
      {/* No placeholder: the title is ready at once, so the form never jumps. */}
      <Intro />
      <FlightSearch />
    </main>
  )
}

async function Intro() {
  const { t } = await getT()
  return (
    <>
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
        <PageTitle text={t("pk.flights.title")} />
        <GraceLinkTravel />
      </div>
      <p className="label-md mb-5 mt-1 max-w-2xl text-secondary">{t("pk.flights.intro")}</p>
    </>
  )
}
