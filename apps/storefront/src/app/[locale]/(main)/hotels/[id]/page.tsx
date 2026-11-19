import { GraceLinkTravel } from "@/components/atoms/GraceLinkTravel/GraceLinkTravel"
import { Suspense } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { HotelOffers } from "@/components/sections/Hotels/HotelOffers"
import { defaultStay, formatDistance, htmlToText, nightsBetween } from "@/components/sections/Hotels/utils"
import { getT } from "@/i18n/server"
import { getHotel } from "@/lib/data/hotels"

type Params = Promise<{ id: string; locale: string }>
type SearchParams = Promise<Record<string, string | string[] | undefined>>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

export default function HotelPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <main className="container py-6">
      <Suspense
        fallback={<div className="h-96 rounded-sm bg-component-secondary animate-pulse motion-reduce:animate-none" />}
      >
        <HotelContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function HotelContent({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { t, lang } = await getT()
  const { id } = await params
  const sp = await searchParams
  const d = defaultStay()
  const stay = {
    checkin: one(sp.checkin) ?? d.checkin,
    checkout: one(sp.checkout) ?? d.checkout,
    rooms: one(sp.rooms) ?? d.rooms,
  }

  const res = await getHotel(id, { ...stay, lang })
  if (!res.ok) {
    return (
      <p className="rounded-sm border p-5 label-md" role="alert">
        {res.status === 401 ? t("hotels.signIn") : res.error}
        {res.status === 401 && (
          <>
            {" "}
            <LocalizedClientLink href="/login" className="underline">
              {t("account.login")}
            </LocalizedClientLink>
          </>
        )}
      </p>
    )
  }

  const { hotel, offers } = res.data
  const nights = nightsBetween(stay.checkin, stay.checkout)
  const roomCount = stay.rooms.split(",").length
  const back = new URLSearchParams({ city: one(sp.city) ?? hotel.city ?? "makkah", ...stay }).toString()
  const description = htmlToText(hotel.description)

  return (
    <article className="grid gap-6" data-testid="hotel-page">
      <LocalizedClientLink href={`/hotels?${back}`} className="label-md underline w-fit">
        ← {t("hotels.backToResults")}
      </LocalizedClientLink>

      <header className="grid gap-1">
        <h1 className="heading-lg">{hotel.name}</h1>
        <GraceLinkTravel />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 label-md text-secondary">
          {!!hotel.stars && <span>{"★".repeat(hotel.stars)}</span>}
          {!!hotel.rating && (
            <span>
              <span className="rounded-sm bg-emerald-700 px-1.5 py-0.5 text-white" dir="ltr">
                {hotel.rating.toFixed(1)}
              </span>{" "}
              {hotel.review_count ? t("hotels.reviews", { count: hotel.review_count.toLocaleString() }) : ""}
            </span>
          )}
          {hotel.distance_m != null && (
            <span>🕋 {t("hotels.toHaram", { distance: formatDistance(hotel.distance_m, t) })}</span>
          )}
          {hotel.address && <span>{hotel.address}</span>}
        </div>
      </header>

      {/* Gallery: first image large, then a grid. Lazy-loaded below the fold. */}
      {hotel.images.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 grid-rows-2 gap-2 h-64 md:h-96">
          {hotel.images.slice(0, 5).map((img, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={img.url}
              src={img.url}
              alt={img.caption || hotel.name}
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "auto"}
              decoding="async"
              className={`h-full w-full rounded-sm object-cover ${i === 0 ? "col-span-2 row-span-2" : "hidden md:block"}`}
            />
          ))}
        </div>
      )}

      <section className="grid gap-3">
        <h2 className="heading-sm uppercase">
          {t("hotels.roomsAvailable")}
          <span className="ms-2 label-md normal-case text-secondary">
            {stay.checkin} → {stay.checkout} · {t("hotels.nights", { n: nights })} · {roomCount}{" "}
            {t("hotels.rooms")}
          </span>
        </h2>
        <HotelOffers hotelId={hotel.id} offers={offers} />
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="md:col-span-2 grid gap-2">
          <h2 className="heading-sm uppercase">{t("hotels.about")}</h2>
          <p className="label-md whitespace-pre-line leading-relaxed">{description}</p>
        </div>
        <div className="grid gap-2 content-start">
          <h2 className="heading-sm uppercase">{t("hotels.facilities")}</h2>
          <ul className="flex flex-wrap gap-1.5 label-sm">
            {hotel.facilities.map((f) => (
              <li key={f} className="rounded-sm bg-component-secondary px-2 py-1">
                {f}
              </li>
            ))}
          </ul>
          {(hotel.checkin_time || hotel.checkout_time) && (
            <p className="label-sm text-secondary mt-2">
              {hotel.checkin_time && t("hotels.checkinTime", { time: hotel.checkin_time })}
              {hotel.checkin_time && hotel.checkout_time && " · "}
              {hotel.checkout_time && t("hotels.checkoutTime", { time: hotel.checkout_time })}
            </p>
          )}
        </div>
      </section>
    </article>
  )
}
