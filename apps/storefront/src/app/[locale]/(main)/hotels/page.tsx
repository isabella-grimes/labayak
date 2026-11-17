import { GraceLinkTravel } from "@/components/atoms/GraceLinkTravel/GraceLinkTravel"
import { Suspense } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { HotelResults } from "@/components/sections/Hotels/HotelResults"
import { HotelSearchForm, type HotelQuery } from "@/components/sections/Hotels/HotelSearchForm"
import { getT } from "@/i18n/server"
import { searchHotels } from "@/lib/data/hotels"

type SearchParams = Promise<Record<string, string | string[] | undefined>>

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

export default function HotelsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="container grid gap-6 py-6">
      <Suspense fallback={null}>
        <HotelsContent searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function HotelsContent({ searchParams }: { searchParams: SearchParams }) {
  const { t } = await getT()
  const sp = await searchParams
  const city = one(sp.city)
  const query: Partial<HotelQuery> = {
    city: city === "madinah" ? "madinah" : city === "makkah" ? "makkah" : undefined,
    checkin: one(sp.checkin),
    checkout: one(sp.checkout),
    rooms: one(sp.rooms),
  }
  const ready = Boolean(query.city && query.checkin && query.checkout)

  return (
    <>
      <header>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="heading-lg uppercase">{t("hotels.title")}</h1>
          <GraceLinkTravel />
        </div>
        <p className="label-md text-secondary">{t("hotels.subtitle")}</p>
      </header>

      <HotelSearchForm initial={query} />

      {ready && (
        <Suspense
          key={JSON.stringify(query)}
          fallback={
            <div className="grid gap-3" aria-busy="true">
              <p className="label-md text-secondary" role="status">
                {t("hotels.searching")}
              </p>
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-36 rounded-sm bg-component-secondary animate-pulse motion-reduce:animate-none" />
              ))}
            </div>
          }
        >
          <Results query={query as HotelQuery} />
        </Suspense>
      )}
    </>
  )
}

async function Results({ query }: { query: HotelQuery }) {
  const { t, lang } = await getT()
  const res = await searchHotels({ ...query, rooms: query.rooms || "2", lang })

  if (!res.ok) {
    if (res.status === 401) {
      return (
        <p className="rounded-sm border p-5 label-md">
          {t("hotels.signIn")}{" "}
          <LocalizedClientLink href="/login" className="underline">
            {t("account.login")}
          </LocalizedClientLink>
        </p>
      )
    }
    return (
      <p className="rounded-sm border border-red-200 bg-red-50 p-4 label-md text-red-800" role="alert">
        {res.error}
      </p>
    )
  }

  if (!res.data.hotels.length) {
    return <p className="rounded-sm border p-5 label-md">{t("hotels.noResults")}</p>
  }

  return (
    <HotelResults
      hotels={res.data.hotels}
      sandbox={res.data.sandbox}
      query={{ checkin: query.checkin, checkout: query.checkout, rooms: query.rooms || "2" }}
    />
  )
}
