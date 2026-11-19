"use client"

import { useMemo, useState } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { AddToPackageButton } from "@/components/sections/Packages/AddToPackageButton"
import { IS_AGENTS_SITE } from "@/lib/site"
import { useI18n } from "@/i18n/I18nProvider"
import type { HotelSearchResult } from "@/lib/data/hotels"
import { formatDistance, nightsBetween } from "./utils"

type Sort = "distance" | "price" | "rating"

export function HotelResults({
  hotels,
  query,
  sandbox,
}: {
  hotels: HotelSearchResult[]
  query: { city: string; checkin: string; checkout: string; rooms: string }
  sandbox: boolean
}) {
  const { t, formatMoney } = useI18n()
  const [sort, setSort] = useState<Sort>("distance")

  const sorted = useMemo(() => {
    const list = [...hotels]
    if (sort === "price") list.sort((a, b) => a.from_price - b.from_price)
    if (sort === "rating") list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    if (sort === "distance") list.sort((a, b) => a.distance_m - b.distance_m)
    return list
  }, [hotels, sort])

  const nights = nightsBetween(query.checkin, query.checkout)
  const qs = new URLSearchParams(query).toString()

  return (
    <section className="grid gap-4" data-testid="hotel-results">
      {sandbox && (
        <p className="rounded-sm border border-amber-200 bg-amber-50 px-3 py-2 label-sm text-amber-900">
          {t("hotels.sandbox")}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="label-md">
          {t("hotels.results", { count: hotels.length })} · {t("hotels.nights", { n: nights })}
        </p>
        <div className="flex gap-1" role="tablist">
          {(["distance", "price", "rating"] as Sort[]).map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={sort === s}
              onClick={() => setSort(s)}
              className={`rounded-sm border px-3 py-1 label-sm ${sort === s ? "bg-action text-action-on-primary" : ""}`}
            >
              {t(s === "distance" ? "hotels.sortDistance" : s === "price" ? "hotels.sortPrice" : "hotels.sortRating")}
            </button>
          ))}
        </div>
      </div>

      <ul className="grid gap-3">
        {sorted.map((h) => (
          <li key={h.id}>
            <LocalizedClientLink
              href={`/hotels/${h.id}?${qs}`}
              className="group grid grid-cols-[96px_1fr] sm:grid-cols-[180px_1fr_auto] gap-3 sm:gap-4 rounded-sm border p-3 hover:border-primary transition-colors"
              data-testid="hotel-result"
            >
              <div className="relative h-24 sm:h-32 overflow-hidden rounded-sm bg-component-secondary">
                {h.photo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={h.photo}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                )}
              </div>
              <div className="min-w-0 flex flex-col gap-1">
                <h3 className="label-lg font-semibold leading-snug">{h.name}</h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 label-sm text-secondary">
                  {!!h.stars && <span aria-label={`${h.stars} stars`}>{"★".repeat(h.stars)}</span>}
                  {!!h.rating && (
                    <span>
                      <span className="rounded-sm bg-emerald-700 px-1.5 py-0.5 text-white" dir="ltr">
                        {h.rating.toFixed(1)}
                      </span>{" "}
                      {h.review_count ? t("hotels.reviews", { count: h.review_count.toLocaleString() }) : ""}
                    </span>
                  )}
                </div>
                <p className="label-md">
                  {h.distance_to === "centre"
                    ? `📍 ${t("hotels.toCentre", { distance: formatDistance(h.distance_m, t) })}`
                    : `🕋 ${t("hotels.toHaram", { distance: formatDistance(h.distance_m, t) })}`}
                </p>
                <div className="flex flex-wrap gap-1.5 label-sm">
                  {h.free_cancellation && (
                    <span className="rounded-sm bg-emerald-50 px-2 py-0.5 text-emerald-800">
                      {t("hotels.freeCancellation")}
                    </span>
                  )}
                  {h.board_types.slice(0, 2).map((b) => (
                    <span key={b} className="rounded-sm bg-component-secondary px-2 py-0.5">
                      {b}
                    </span>
                  ))}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 flex sm:flex-col items-end justify-between sm:justify-center gap-1 sm:min-w-[160px] sm:text-end">
                <div>
                  <p className="label-sm text-secondary">{t("hotels.fromPrice")}</p>
                  <p className="text-xl font-semibold tabular-nums" dir="ltr">
                    {formatMoney(h.from_price)}
                  </p>
                  <p className="label-sm text-secondary">{t("hotels.totalStay")}</p>
                </div>
                <span className="rounded-sm bg-action px-4 py-2 label-md text-action-on-primary">
                  {t("hotels.viewRooms")}
                </span>
              </div>
            </LocalizedClientLink>
            {IS_AGENTS_SITE ? (
              <AddToPackageButton
                className="mt-2 justify-end"
                item={{
                  kind: "hotel",
                  title: `${h.name} · ${t("hotels.nights", { n: nights })}`,
                  provider_name: h.name,
                  unit_cost: h.from_price,
                  details: { hotel_id: h.id, checkin: query.checkin, checkout: query.checkout, nights },
                }}
              />
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
