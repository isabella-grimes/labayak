"use client"

import { useMemo, useState } from "react"
import { useI18n } from "@/i18n/I18nProvider"
import type { Flight, FlightFare, FlightLeg } from "@/lib/data/packages"
import { AddToPackageButton } from "@/components/sections/Packages/AddToPackageButton"
import { duration, fmtDay, hhmm, hour, isoDay, nights } from "./dates"

type Dir = "OUTBOUND" | "INBOUND"
type Sort = "best" | "cheapest" | "fastest"
type Order = "price" | "departure" | "arrival" | "duration" | "airline"
type Pax = { adults: number; children: number; infants: number }

/** Time-of-day buckets, as on agency portals: night, morning, afternoon, evening. */
const BUCKETS = [
  { key: "night", from: 0, to: 5 },
  { key: "morning", from: 5, to: 12 },
  { key: "afternoon", from: 12, to: 18 },
  { key: "evening", from: 18, to: 24 },
] as const
const bucketOf = (iso: string) => BUCKETS.findIndex((b) => hour(iso) >= b.from && hour(iso) < b.to)

type Filters = {
  stops: Set<number> // 0, 1, 2 (= 2 or more)
  dir: Dir
  dep: Record<Dir, Set<number>>
  arr: Record<Dir, Set<number>>
  maxPrice: number | null
  maxHours: number | null
  cabinBag: boolean
  checkedBag: boolean
  refundable: boolean
  airlines: Set<string>
}
const emptyFilters = (): Filters => ({
  stops: new Set(),
  dir: "OUTBOUND",
  dep: { OUTBOUND: new Set(), INBOUND: new Set() },
  arr: { OUTBOUND: new Set(), INBOUND: new Set() },
  maxPrice: null,
  maxHours: null,
  cabinBag: false,
  checkedBag: false,
  refundable: false,
  airlines: new Set(),
})

const stopsOf = (f: Flight) => Math.min(2, Math.max(...f.legs.map((l) => l.stops)))
const toggle = <T,>(s: Set<T>, v: T) => {
  const n = new Set(s)
  if (n.has(v)) n.delete(v)
  else n.add(v)
  return n
}

export type DateOption = { depart: string; return: string; per_adult: number | null; currency: string }

export function FlightResults({
  flights,
  count,
  pax,
  direct,
  dates,
  datesLoading,
  current,
  onPickDates,
}: {
  flights: Flight[]
  count: number
  pax: Pax
  direct: boolean
  dates: DateOption[] | null
  datesLoading: boolean
  current: { depart: string; return: string }
  onPickDates: (d: { depart: string; return: string }) => void
}) {
  const { t, lang, formatMoney } = useI18n()
  const [f, setF] = useState<Filters>(emptyFilters)
  const [sort, setSort] = useState<Sort>("best")
  const [order, setOrder] = useState<Order>("price")
  const [shown, setShown] = useState(20)
  const [showFilters, setShowFilters] = useState(false)

  const priceMax = useMemo(() => Math.ceil(Math.max(0, ...flights.map((x) => x.fares[0]?.per_adult ?? 0))), [flights])
  const priceMin = useMemo(() => Math.floor(Math.min(...flights.map((x) => x.fares[0]?.per_adult ?? Infinity))), [flights])
  const hoursMax = useMemo(() => Math.ceil(Math.max(1, ...flights.map((x) => Math.max(...x.legs.map((l) => l.minutes ?? 0)) / 60))), [flights])

  const fareOk = (fare: FlightFare) =>
    (!f.cabinBag || fare.cabin_bag) && (!f.checkedBag || fare.checked_bag) && (!f.refundable || fare.refundable) && (f.maxPrice == null || fare.per_adult <= f.maxPrice)

  const flightOk = (x: Flight, skipAirlines = false) => {
    if (direct && x.legs.some((l) => l.stops > 0)) return false
    if (f.stops.size && !f.stops.has(stopsOf(x))) return false
    if (!skipAirlines && f.airlines.size && !x.airlines.some((a) => f.airlines.has(a.code))) return false
    for (const l of x.legs) {
      const d = l.direction
      if (f.dep[d].size && !f.dep[d].has(bucketOf(l.departs))) return false
      if (f.arr[d].size && !f.arr[d].has(bucketOf(l.arrives))) return false
      if (f.maxHours != null && (l.minutes ?? 0) > f.maxHours * 60) return false
    }
    return x.fares.some(fareOk)
  }

  // Each flight with only the fares that pass the filters.
  const visible = useMemo(
    () => flights.filter((x) => flightOk(x)).map((x) => ({ ...x, fares: x.fares.filter(fareOk) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [flights, f, direct]
  )

  const priceOf = (x: Flight) => x.fares[0]?.per_adult ?? Infinity
  const minutesOf = (x: Flight) => x.legs.reduce((a, l) => a + (l.minutes ?? 0), 0)
  const ranked = useMemo(() => {
    if (!visible.length) return { best: [], cheapest: [], fastest: [] }
    const p0 = Math.min(...visible.map(priceOf))
    const m0 = Math.min(...visible.map(minutesOf)) || 1
    const score = (x: Flight) => priceOf(x) / p0 + 0.6 * (minutesOf(x) / m0)
    return {
      best: [...visible].sort((a, b) => score(a) - score(b)),
      cheapest: [...visible].sort((a, b) => priceOf(a) - priceOf(b) || minutesOf(a) - minutesOf(b)),
      fastest: [...visible].sort((a, b) => minutesOf(a) - minutesOf(b) || priceOf(a) - priceOf(b)),
    }
  }, [visible])

  const list = useMemo(() => {
    const base = ranked[sort]
    if (order === "price") return base
    const leg = (x: Flight) => x.legs[0]
    return [...base].sort((a, b) =>
      order === "departure" ? leg(a).departs.localeCompare(leg(b).departs)
      : order === "arrival" ? leg(a).arrives.localeCompare(leg(b).arrives)
      : order === "duration" ? minutesOf(a) - minutesOf(b)
      : (a.airlines[0]?.name ?? "").localeCompare(b.airlines[0]?.name ?? "")
    )
  }, [ranked, sort, order])

  // Lowest fare per airline and per number of stops (ignoring those filters themselves).
  const airlines = useMemo(() => {
    const m = new Map<string, { code: string; name: string; logo: string | null; price: number; n: number }>()
    for (const x of flights) {
      if (!flightOk(x, true)) continue
      for (const a of x.airlines) {
        const p = Math.min(...x.fares.filter(fareOk).map((y) => y.per_adult))
        const cur = m.get(a.code)
        if (!cur) m.set(a.code, { ...a, price: p, n: 1 })
        else {
          cur.n += 1
          cur.price = Math.min(cur.price, p)
        }
      }
    }
    return [...m.values()].sort((a, b) => a.price - b.price)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flights, f, direct])
  const stopPrices = useMemo(() => {
    const p = [Infinity, Infinity, Infinity]
    for (const x of flights) {
      const s = stopsOf(x)
      p[s] = Math.min(p[s], x.fares[0]?.per_adult ?? Infinity)
    }
    return p
  }, [flights])

  const currency = flights[0]?.fares[0]?.currency ?? "SAR"
  const money = (v: number) => formatMoney(v, currency)
  const reset = () => setF(emptyFilters())
  const active =
    f.stops.size + f.airlines.size + f.dep.OUTBOUND.size + f.dep.INBOUND.size + f.arr.OUTBOUND.size + f.arr.INBOUND.size +
    Number(f.maxPrice != null) + Number(f.maxHours != null) + Number(f.cabinBag) + Number(f.checkedBag) + Number(f.refundable)

  const chip = (on: boolean) => `label-sm rounded-sm border px-2 py-2 text-center ${on ? "border-action bg-action-secondary font-semibold text-action" : "bg-component text-primary hover:bg-component-hover"}`

  const sidebar = (
    <aside className="space-y-5 rounded-sm border bg-component p-4 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto" aria-label={t("fl.filters")} data-testid="flight-filters">
      <div className="flex items-center justify-between">
        <h2 className="heading-sm text-primary">{t("fl.filters")}</h2>
        {active ? <button type="button" onClick={reset} className="label-sm text-action underline">{t("fl.reset")}</button> : null}
      </div>

      <fieldset>
        <legend className="label-md mb-2 font-semibold text-primary">{t("fl.stops")}</legend>
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((s) => (
            <button key={s} type="button" aria-pressed={f.stops.has(s)} onClick={() => setF({ ...f, stops: toggle(f.stops, s) })} className={chip(f.stops.has(s))} disabled={stopPrices[s] === Infinity} data-testid={`stops-${s}`}>
              <span className="block">{t(s === 0 ? "fl.nonStop" : s === 1 ? "fl.oneStop" : "fl.twoPlus")}</span>
              <span className="block tabular-nums text-secondary" dir="ltr">{stopPrices[s] === Infinity ? "—" : money(stopPrices[s])}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label-md mb-2 font-semibold text-primary">{t("fl.times")}</legend>
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-sm bg-component-secondary p-1" role="tablist">
          {(["OUTBOUND", "INBOUND"] as const).map((d) => (
            <button key={d} type="button" role="tab" aria-selected={f.dir === d} onClick={() => setF({ ...f, dir: d })} className={`label-sm rounded-sm px-2 py-1 ${f.dir === d ? "bg-action font-semibold text-action-on-primary" : "text-primary"}`}>
              {t(d === "OUTBOUND" ? "fl.onward" : "fl.returnLeg")}
            </button>
          ))}
        </div>
        {(["dep", "arr"] as const).map((k) => (
          <div key={k} className="mb-3">
            <p className="label-sm mb-1 text-secondary">{t(k === "dep" ? "fl.departureTime" : "fl.arrivalTime")}</p>
            <div className="grid grid-cols-4 gap-1">
              {BUCKETS.map((b, i) => (
                <button key={b.key} type="button" aria-pressed={f[k][f.dir].has(i)} onClick={() => setF({ ...f, [k]: { ...f[k], [f.dir]: toggle(f[k][f.dir], i) } })} className={chip(f[k][f.dir].has(i))} title={t(`fl.bucket.${b.key}`)}>
                  <span className="block text-[0.7rem] leading-tight">{t(`fl.bucket.${b.key}`)}</span>
                  <span className="block text-[0.65rem] text-secondary" dir="ltr">{String(b.from).padStart(2, "0")}–{String(b.to).padStart(2, "0")}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </fieldset>

      <fieldset>
        <legend className="label-md mb-2 font-semibold text-primary">{t("fl.priceRange")}</legend>
        <input
          type="range"
          min={priceMin}
          max={priceMax}
          step={10}
          value={f.maxPrice ?? priceMax}
          onChange={(e) => setF({ ...f, maxPrice: Number(e.target.value) >= priceMax ? null : Number(e.target.value) })}
          className="w-full accent-[rgb(var(--bg-action-primary))]"
          aria-label={t("fl.maxPrice")}
        />
        <p className="label-sm flex justify-between tabular-nums text-secondary" dir="ltr"><span>{money(priceMin)}</span><span>{money(f.maxPrice ?? priceMax)}</span></p>
      </fieldset>

      <fieldset>
        <legend className="label-md mb-2 font-semibold text-primary">{t("fl.duration")}</legend>
        <input type="range" min={1} max={hoursMax} value={f.maxHours ?? hoursMax} onChange={(e) => setF({ ...f, maxHours: Number(e.target.value) >= hoursMax ? null : Number(e.target.value) })} className="w-full accent-[rgb(var(--bg-action-primary))]" aria-label={t("fl.maxDuration")} />
        <p className="label-sm text-secondary">{t("fl.upTo", { h: f.maxHours ?? hoursMax })}</p>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="label-md mb-2 font-semibold text-primary">{t("fl.included")}</legend>
        {([
          ["cabinBag", "fl.cabinBag"],
          ["checkedBag", "fl.checkedBag"],
          ["refundable", "fl.refundableOnly"],
        ] as const).map(([k, label]) => (
          <label key={k} className="label-md flex items-center gap-2 text-primary">
            <input type="checkbox" checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} className="h-4 w-4 accent-[rgb(var(--bg-action-primary))]" />
            {t(label)}
          </label>
        ))}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="label-md mb-2 font-semibold text-primary">{t("fl.airlines")}</legend>
        {airlines.map((a) => (
          <label key={a.code} className="label-md flex items-center gap-2 text-primary">
            <input type="checkbox" checked={f.airlines.has(a.code)} onChange={() => setF({ ...f, airlines: toggle(f.airlines, a.code) })} className="h-4 w-4 accent-[rgb(var(--bg-action-primary))]" />
            <span className="min-w-0 flex-1 truncate">{a.name}</span>
            <span className="label-sm tabular-nums text-secondary" dir="ltr">{money(a.price)}</span>
          </label>
        ))}
      </fieldset>
    </aside>
  )

  const top = (s: Sort) => ranked[s][0]

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[18rem_1fr]" data-testid="flight-results-wrap">
      <div className="lg:hidden">
        <button type="button" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters} className="label-md w-full rounded-sm border bg-component px-4 py-2 font-semibold text-primary">
          {t("fl.filters")}{active ? ` (${active})` : ""}
        </button>
        {showFilters ? <div className="mt-3">{sidebar}</div> : null}
      </div>
      <div className="hidden lg:block">{sidebar}</div>

      <div className="min-w-0 space-y-4">
        {/* ±3 days */}
        <div className="rounded-sm border bg-component p-2" data-testid="date-strip">
          <p className="label-sm px-2 pb-2 text-secondary">{t("fl.nearbyDates")}</p>
          <div className="flex gap-2 overflow-x-auto">
            {datesLoading && !dates
              ? Array.from({ length: 7 }, (_, i) => <div key={i} className="h-14 min-w-[7.5rem] flex-1 animate-pulse rounded-sm bg-component-secondary motion-reduce:animate-none" />)
              : (dates ?? []).map((d) => {
                  const on = d.depart === current.depart
                  const cheapest = Math.min(...(dates ?? []).map((x) => x.per_adult ?? Infinity))
                  return (
                    <button
                      key={d.depart}
                      type="button"
                      onClick={() => !on && onPickDates({ depart: d.depart, return: d.return })}
                      aria-pressed={on}
                      className={`min-w-[7.5rem] flex-1 rounded-sm border px-2 py-2 text-center ${on ? "border-action bg-action-secondary" : "hover:bg-component-hover"}`}
                    >
                      <span className="label-sm block text-primary">{fmtDay(d.depart, lang)}</span>
                      <span className={`label-sm block tabular-nums ${d.per_adult === cheapest ? "font-semibold text-positive" : "text-secondary"}`} dir="ltr">
                        {d.per_adult ? money(d.per_adult) : "—"}
                      </span>
                    </button>
                  )
                })}
          </div>
        </div>

        {/* Airlines */}
        {airlines.length ? (
          <div className="flex gap-2 overflow-x-auto rounded-sm border bg-component p-2" data-testid="airline-strip">
            {airlines.map((a) => (
              <button key={a.code} type="button" aria-pressed={f.airlines.has(a.code)} onClick={() => setF({ ...f, airlines: toggle(f.airlines, a.code) })} className={`flex min-w-[9.5rem] items-center gap-2 rounded-sm border px-3 py-2 text-start ${f.airlines.has(a.code) ? "border-action bg-action-secondary" : "border-transparent hover:bg-component-hover"}`}>
                <Logo src={a.logo} />
                <span className="min-w-0">
                  <span className="label-sm block truncate text-primary">{a.name} <span className="text-secondary">({a.n})</span></span>
                  <span className="label-sm block tabular-nums font-semibold text-primary" dir="ltr">{money(a.price)}</span>
                </span>
              </button>
            ))}
          </div>
        ) : null}

        {/* Best / Cheapest / Fastest */}
        <div className="grid grid-cols-3 overflow-hidden rounded-sm border bg-component" role="tablist" aria-label={t("fl.sortBy")}>
          {(["best", "cheapest", "fastest"] as const).map((s) => {
            const x = top(s)
            return (
              <button key={s} type="button" role="tab" aria-selected={sort === s} onClick={() => { setSort(s); setOrder("price") }} className={`border-b-2 px-2 py-3 text-center ${sort === s ? "border-action" : "border-transparent hover:bg-component-hover"}`} data-testid={`sort-${s}`}>
                <span className={`label-md block font-semibold ${sort === s ? "text-action" : "text-primary"}`}>{t(`fl.sort.${s}`)}</span>
                <span className="label-sm block text-secondary">{x ? <><bdi>{money(priceOf(x))}</bdi> · <bdi>{duration(minutesOf(x), lang)}</bdi></> : "—"}</span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="label-sm text-secondary" role="status">{t("fl.showing", { n: list.length, count })}</p>
          <label className="label-sm flex items-center gap-2 text-secondary">
            {t("fl.sortBy")}
            <select value={order} onChange={(e) => setOrder(e.target.value as Order)} className="label-sm rounded-sm border bg-component px-2 py-1 text-primary">
              {(["price", "departure", "arrival", "duration", "airline"] as const).map((o) => <option key={o} value={o}>{t(`fl.order.${o}`)}</option>)}
            </select>
          </label>
        </div>

        {list.length === 0 ? (
          <div className="rounded-sm border bg-component p-6 text-center">
            <p className="label-md text-secondary">{t("fl.noMatch")}</p>
            {active ? <button type="button" onClick={reset} className="label-md mt-2 text-action underline">{t("fl.reset")}</button> : null}
          </div>
        ) : (
          <ul className="space-y-4" data-testid="flight-results">
            {list.slice(0, shown).map((x) => <FlightCard key={x.id} flight={x} pax={pax} />)}
          </ul>
        )}
        {list.length > shown ? (
          <button type="button" onClick={() => setShown(shown + 20)} className="label-md w-full rounded-sm border bg-component px-4 py-3 font-semibold text-primary hover:bg-component-hover" data-testid="show-more">
            {t("fl.showMore", { n: Math.min(20, list.length - shown) })}
          </button>
        ) : null}
      </div>
    </div>
  )
}

function Logo({ src, size = 28 }: { src: string | null; size?: number }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" className="shrink-0 rounded-sm bg-white object-contain p-0.5" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden="true" className="shrink-0 rounded-sm bg-component-secondary" style={{ width: size, height: size }} />
  )
}

function LegRow({ leg }: { leg: FlightLeg }) {
  const { t, lang } = useI18n()
  const first = leg.segments[0]
  const numbers = leg.segments.map((s) => s.flight_number).join(", ")
  const plus = nights(isoDay(leg.departs), isoDay(leg.arrives))
  return (
    <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 sm:grid-cols-[11rem_1fr]">
      <div className="flex items-center gap-2">
        <Logo src={first.airline_logo} />
        <div className="min-w-0">
          <p className="label-sm truncate font-semibold text-primary">{first.airline}</p>
          <p className="label-sm truncate text-secondary" dir="ltr">{numbers}</p>
        </div>
      </div>
      <div className="col-span-2 grid grid-cols-[auto_1fr_auto] items-center gap-3 sm:col-span-1">
        <div>
          <p className="heading-sm tabular-nums text-primary" dir="ltr">{hhmm(leg.departs)}</p>
          <p className="label-sm text-secondary">{leg.from} · {fmtDay(isoDay(leg.departs), lang)}</p>
        </div>
        <div className="text-center">
          <p className="label-sm text-secondary"><bdi>{duration(leg.minutes, lang)}</bdi></p>
          <div className="relative my-1 h-px bg-[rgb(var(--border-primary))]">
            {leg.via.map((v, i) => <span key={v + i} className="absolute top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-action" style={{ insetInlineStart: `${((i + 1) / (leg.via.length + 1)) * 100}%` }} />)}
          </div>
          <p className={`label-sm ${leg.stops ? "text-secondary" : "font-semibold text-positive"}`}>
            {leg.stops ? t("fl.stopsVia", { n: leg.stops, via: leg.via.join(", ") }) : t("fl.nonStop")}
          </p>
        </div>
        <div className="text-end">
          <p className="heading-sm tabular-nums text-primary" dir="ltr">
            {hhmm(leg.arrives)}
            {plus > 0 ? <sup className="label-sm ms-0.5 text-action">+{plus}</sup> : null}
          </p>
          <p className="label-sm text-secondary">{leg.to} · {fmtDay(isoDay(leg.arrives), lang)}</p>
        </div>
      </div>
    </div>
  )
}

function bagText(t: (k: string, v?: Record<string, string | number>) => string, b: FlightFare["cabin_bag"], key: "cabin" | "checked") {
  if (!b) return t(key === "cabin" ? "fl.noCabinBag" : "fl.noCheckedBag")
  const parts = [b.pieces ? `${b.pieces}×` : "", b.kg ? `${b.kg} kg` : ""].join(" ").trim()
  return `${t(key === "cabin" ? "fl.cabin" : "fl.checked")}${parts ? ` ${parts}` : ""}`
}

function FlightCard({ flight, pax }: { flight: Flight; pax: Pax }) {
  const { t, lang, formatMoney } = useI18n()
  const [open, setOpen] = useState(false)
  const [out, back] = flight.legs
  const stay = nights(isoDay(out.arrives), isoDay(back.departs))
  const travellers = pax.adults + pax.children + pax.infants
  const names = flight.airlines.map((a) => a.name).join(" + ")

  return (
    <li className="overflow-hidden rounded-sm border bg-component" data-testid="flight-card">
      <div className="space-y-4 p-4">
        <p className="label-sm font-semibold uppercase text-action">{t("fl.onward")}</p>
        <LegRow leg={out} />
        <div className="flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 border-t border-dashed" />
          <span className="label-sm rounded-full border px-3 py-0.5 text-secondary">{t("fl.nNights", { n: stay })}</span>
          <span className="h-px flex-1 border-t border-dashed" />
        </div>
        <p className="label-sm font-semibold uppercase text-action">{t("fl.returnLeg")}</p>
        <LegRow leg={back} />
      </div>

      <ul className="divide-y border-t bg-component-secondary" data-testid="fare-options">
        {flight.fares.map((fare) => (
          <li key={fare.id} className="grid items-center gap-3 px-4 py-3 md:grid-cols-[1fr_auto_auto]">
            <div className="min-w-0">
              <p className="label-md font-semibold uppercase text-primary">{fare.family || t("fl.standardFare")}</p>
              <p className="label-sm flex flex-wrap gap-x-3 gap-y-1 text-secondary">
                <span>{bagText(t, fare.cabin_bag, "cabin")}</span>
                <span className={fare.checked_bag ? "" : "text-negative"}>{bagText(t, fare.checked_bag, "checked")}</span>
                <span className={fare.refundable ? "text-positive" : ""}>{t(fare.refundable ? "pk.flights.refundable" : "pk.flights.nonRefundable")}</span>
                {fare.seats_left != null && fare.seats_left <= 5 ? <span className="text-action">{t("fl.seatsLeft", { n: fare.seats_left })}</span> : null}
              </p>
            </div>
            <div className="md:text-end">
              <p className="heading-sm tabular-nums text-primary" dir="ltr">{formatMoney(fare.per_adult, fare.currency)}</p>
              <p className="label-sm text-secondary">
                {t("pk.flights.perAdult")}
                {travellers > 1 ? <> · <span dir="ltr">{formatMoney(fare.total, fare.currency)}</span> {t("fl.forN", { n: travellers })}</> : null}
              </p>
            </div>
            <AddToPackageButton item={{ kind: "flight", offer_token: fare.offer_token, title: `${out.from} → ${out.to} → ${back.to} · ${names}${fare.family ? ` · ${fare.family}` : ""}` }} />
          </li>
        ))}
      </ul>

      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="label-sm w-full border-t px-4 py-2 text-start font-semibold text-action hover:bg-component-hover">
        {t(open ? "fl.hideDetails" : "fl.details")}
      </button>
      {open ? (
        <div className="space-y-4 border-t px-4 py-3" data-testid="flight-details">
          {flight.legs.map((l) => (
            <div key={l.direction}>
              <p className="label-sm mb-2 font-semibold uppercase text-secondary">{t(l.direction === "OUTBOUND" ? "fl.onward" : "fl.returnLeg")}</p>
              <ol className="space-y-2">
                {l.segments.map((s, i) => {
                  const next = l.segments[i + 1]
                  const layover = next ? Math.round((Date.parse(next.departs) - Date.parse(s.arrives)) / 60000) : 0
                  return (
                    <li key={i}>
                      <p className="label-md text-primary" dir="ltr">
                        <span className="tabular-nums">{hhmm(s.departs)}</span> {s.from} → <span className="tabular-nums">{hhmm(s.arrives)}</span> {s.to}
                      </p>
                      <p className="label-sm text-secondary">
                        {s.airline} {s.flight_number} · {duration(s.minutes, lang)}
                        {s.from_name ? ` · ${s.from_name}` : ""}
                      </p>
                      {next ? <p className="label-sm mt-1 rounded-sm bg-component-secondary px-2 py-1 text-secondary">{t("fl.layover", { place: s.to, time: duration(layover, lang) })}</p> : null}
                    </li>
                  )
                })}
              </ol>
            </div>
          ))}
        </div>
      ) : null}
    </li>
  )
}
