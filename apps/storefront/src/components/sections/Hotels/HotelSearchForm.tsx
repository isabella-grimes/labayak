"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { useLocale } from "@/components/providers/Locale/LocaleProvider"
import { useI18n } from "@/i18n/I18nProvider"
import { defaultStay } from "./utils"

export type HotelQuery = {
  city: "makkah" | "madinah"
  checkin: string
  checkout: string
  rooms: string
}

/**
 * Search for group stays: city, dates and one entry per room (adults in it).
 * Groups usually book several rooms, so rooms are the main input.
 */
export function HotelSearchForm({ initial }: { initial?: Partial<HotelQuery> }) {
  const { t } = useI18n()
  const router = useRouter()
  const locale = useLocale()
  const defaults = defaultStay()

  const [city, setCity] = useState<HotelQuery["city"]>(initial?.city ?? "makkah")
  const [checkin, setCheckin] = useState(initial?.checkin ?? defaults.checkin)
  const [checkout, setCheckout] = useState(initial?.checkout ?? defaults.checkout)
  const [rooms, setRooms] = useState<number[]>(
    (initial?.rooms ?? defaults.rooms).split(",").map((n) => Number(n) || 2)
  )

  const today = new Date().toISOString().slice(0, 10)
  const input = "w-full rounded-sm border px-3 py-2 label-md bg-primary"

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = new URLSearchParams({ city, checkin, checkout, rooms: rooms.join(",") })
    router.push(`/${locale}/hotels?${q}`)
  }

  return (
    <form onSubmit={submit} className="rounded-sm border p-4 md:p-5 grid gap-4" data-testid="hotel-search-form">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1 label-md">
          {t("hotels.city")}
          <select
            value={city}
            onChange={(e) => setCity(e.target.value as HotelQuery["city"])}
            className={input}
            name="city"
          >
            <option value="makkah">{t("hotels.makkah")}</option>
            <option value="madinah">{t("hotels.madinah")}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 label-md">
          {t("hotels.checkin")}
          <input
            type="date"
            required
            min={today}
            value={checkin}
            onChange={(e) => {
              setCheckin(e.target.value)
              if (e.target.value >= checkout) {
                const d = new Date(e.target.value + "T00:00:00Z")
                d.setUTCDate(d.getUTCDate() + 1)
                setCheckout(d.toISOString().slice(0, 10))
              }
            }}
            className={input}
            dir="ltr"
          />
        </label>
        <label className="flex flex-col gap-1 label-md">
          {t("hotels.checkout")}
          <input
            type="date"
            required
            min={checkin}
            value={checkout}
            onChange={(e) => setCheckout(e.target.value)}
            className={input}
            dir="ltr"
          />
        </label>
      </div>

      <fieldset className="grid gap-2">
        <legend className="label-md mb-1">
          {t("hotels.rooms")} · {t("hotels.adultsPerRoom")}
        </legend>
        <div className="flex flex-wrap gap-2">
          {rooms.map((adults, i) => (
            <div key={i} className="flex items-center gap-2 rounded-sm border px-2 py-1 label-md">
              <span className="text-secondary">
                {t("hotels.room")} {i + 1}
              </span>
              <select
                aria-label={`${t("hotels.room")} ${i + 1}`}
                value={adults}
                onChange={(e) =>
                  setRooms(rooms.map((r, j) => (j === i ? Number(e.target.value) : r)))
                }
                className="bg-primary"
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              {rooms.length > 1 && (
                <button
                  type="button"
                  onClick={() => setRooms(rooms.filter((_, j) => j !== i))}
                  className="text-secondary hover:text-primary"
                  aria-label={t("hotels.remove")}
                >
                  ×
                </button>
              )}
            </div>
          ))}
          {rooms.length < 9 && (
            <button
              type="button"
              onClick={() => setRooms([...rooms, 2])}
              className="rounded-sm border border-dashed px-3 py-1 label-md"
            >
              + {t("hotels.addRoom")}
            </button>
          )}
        </div>
      </fieldset>

      <div>
        <button
          type="submit"
          className="rounded-sm bg-action px-6 py-2.5 label-md uppercase text-action-on-primary hover:bg-action-hover"
        >
          {t("hotels.search")}
        </button>
      </div>
    </form>
  )
}
