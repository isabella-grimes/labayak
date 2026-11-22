"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { useLocale } from "@/components/providers/Locale/LocaleProvider"
import { useI18n } from "@/i18n/I18nProvider"
import { Counter } from "@/components/atoms/Counter/Counter"
import { PlaceInput } from "@/components/molecules/PlaceInput/PlaceInput"
import { defaultStay } from "./utils"

export type HotelQuery = {
  /** makkah, madinah, or an airport / city code (JED, DAC …). */
  city: string
  checkin: string
  checkout: string
  rooms: string
}

type Room = { adults: number; children: number[] }

/** "2:5-8,2" ⇄ rooms. Each room: adults, then child ages after a colon. */
function parseRooms(v: string): Room[] {
  const rooms = v
    .split(",")
    .map((r) => {
      const [a, ages = ""] = r.split(":")
      return {
        adults: Math.min(4, Math.max(1, Number(a) || 2)),
        children: ages ? ages.split("-").map((n) => Math.min(17, Math.max(0, Number(n) || 0))).slice(0, 3) : [],
      }
    })
    .slice(0, 9)
  return rooms.length ? rooms : [{ adults: 2, children: [] }]
}
const formatRooms = (rooms: Room[]) =>
  rooms.map((r) => (r.children.length ? `${r.adults}:${r.children.join("-")}` : String(r.adults))).join(",")

/**
 * Search for group stays: city, dates and one entry per room with its adults
 * and children (with ages, which hotels price by). Groups usually book
 * several rooms, so rooms are the main input.
 */
export function HotelSearchForm({ initial, basePath = "/hotels", extra }: { initial?: Partial<HotelQuery>; basePath?: string; extra?: Record<string, string> }) {
  const { t } = useI18n()
  const router = useRouter()
  const locale = useLocale()
  const defaults = defaultStay()

  const [city, setCity] = useState<string>(initial?.city ?? "makkah")
  const [error, setError] = useState(false)
  const [checkin, setCheckin] = useState(initial?.checkin ?? defaults.checkin)
  const [checkout, setCheckout] = useState(initial?.checkout ?? defaults.checkout)
  const [rooms, setRooms] = useState<Room[]>(parseRooms(initial?.rooms ?? defaults.rooms))
  const update = (i: number, room: Room) => setRooms(rooms.map((r, j) => (j === i ? room : r)))

  const today = new Date().toISOString().slice(0, 10)
  const input = "w-full rounded-sm border px-3 py-2 label-md bg-primary"

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!city) {
      setError(true)
      return
    }
    const q = new URLSearchParams({ ...extra, city, checkin, checkout, rooms: formatRooms(rooms) })
    router.push(`/${locale}${basePath}?${q}`)
  }

  return (
    <form onSubmit={submit} className="rounded-sm border p-4 md:p-5 grid gap-4" data-testid="hotel-search-form">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="grid gap-1">
          <PlaceInput
            label={t("hotels.city")}
            purpose="hotels"
            required
            value={city}
            onChange={(code) => {
              setCity(code)
              setError(false)
            }}
            placeholder={t("places.hotelsPlaceholder")}
            testId="hotel-city"
            inputClassName="bg-primary"
          />
          {error && (
            <p className="label-sm text-red-700" role="alert">
              {t("places.pickFromList")}
            </p>
          )}
        </div>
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
        <legend className="label-md mb-1">{t("hotels.rooms")}</legend>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room, i) => (
            <div key={i} className="grid gap-3 rounded-sm border p-3" data-testid={`room-${i + 1}`}>
              <div className="flex items-center justify-between">
                <span className="label-md font-semibold text-primary">
                  {t("hotels.room")} {i + 1}
                </span>
                {rooms.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setRooms(rooms.filter((_, j) => j !== i))}
                    className="label-sm text-secondary hover:text-primary"
                  >
                    {t("hotels.remove")}
                  </button>
                )}
              </div>
              <Counter
                label={t("hotels.adults")}
                hint={t("hotels.adultsHint")}
                value={room.adults}
                min={1}
                max={4}
                onChange={(adults) => update(i, { ...room, adults })}
                testId={`room-${i + 1}-adults`}
              />
              <Counter
                label={t("hotels.children")}
                hint={t("hotels.childrenHint")}
                value={room.children.length}
                min={0}
                max={3}
                onChange={(n) =>
                  update(i, {
                    ...room,
                    children: n > room.children.length ? [...room.children, 8] : room.children.slice(0, n),
                  })
                }
                testId={`room-${i + 1}-children`}
              />
              {room.children.length ? (
                <div className="grid grid-cols-3 gap-2">
                  {room.children.map((age, c) => (
                    <label key={c} className="flex flex-col gap-1 label-sm text-secondary">
                      {t("hotels.childAge", { n: c + 1 })}
                      <select
                        value={age}
                        onChange={(e) =>
                          update(i, { ...room, children: room.children.map((x, k) => (k === c ? Number(e.target.value) : x)) })
                        }
                        className="rounded-sm border bg-primary px-2 py-1 label-md text-primary"
                      >
                        {Array.from({ length: 18 }, (_, n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
          {rooms.length < 9 && (
            <button
              type="button"
              onClick={() => setRooms([...rooms, { adults: 2, children: [] }])}
              className="rounded-sm border border-dashed px-3 py-2 label-md"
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
