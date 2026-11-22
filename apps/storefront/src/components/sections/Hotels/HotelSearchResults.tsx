import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { HotelResults } from "@/components/sections/Hotels/HotelResults"
import type { HotelQuery } from "@/components/sections/Hotels/HotelSearchForm"
import { getT } from "@/i18n/server"
import { searchHotels } from "@/lib/data/hotels"

/** Live hotel results for a search (agents site). Used on /hotels and in the package portal. */
export async function HotelSearchResults({ query }: { query: HotelQuery }) {
  const { t, lang } = await getT()
  const res = await searchHotels({ ...query, rooms: query.rooms || "2", lang })

  if (!res.ok) {
    if (res.status === 401) {
      return (
        <p className="rounded-sm border bg-component p-5 label-md">
          {t("hotels.signIn")}{" "}
          <LocalizedClientLink href="/login" className="underline">
            {t("account.login")}
          </LocalizedClientLink>
        </p>
      )
    }
    return (
      <p className="rounded-sm border bg-component p-4 label-md text-negative" role="alert">
        {res.error}
      </p>
    )
  }

  if (!res.data.hotels.length) {
    return <p className="rounded-sm border bg-component p-5 label-md">{t("hotels.noResults")}</p>
  }

  return (
    <HotelResults
      hotels={res.data.hotels}
      sandbox={res.data.sandbox}
      query={{ city: query.city, checkin: query.checkin, checkout: query.checkout, rooms: query.rooms || "2" }}
    />
  )
}
