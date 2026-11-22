"use client"

import { useEffect, useRef, useState } from "react"
import { useI18n } from "@/i18n/I18nProvider"
import { Button } from "@/components/atoms/Button/Button"
import { Counter } from "@/components/atoms/Counter/Counter"
import { PlaceInput } from "@/components/molecules/PlaceInput/PlaceInput"
import type { FlightQuery } from "@/lib/data/packages"
import { RangeCalendar } from "./RangeCalendar"
import { fmtDay, nights } from "./dates"

export type SearchState = FlightQuery & { direct: boolean }

/**
 * The search bar of the package portal: round trip only (an Umrah visa
 * needs a return ticket), airports or city codes, dates with a number of
 * nights, travellers and "direct flights only".
 */
export function FlightSearchBar({ value, onChange, onSearch, pending }: { value: SearchState; onChange: (v: SearchState) => void; onSearch: () => void; pending: boolean }) {
  const { t, lang } = useI18n()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const box = useClickOutside<HTMLDivElement>(open, () => setOpen(false))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!value.origin || !value.destination) return setError(t("places.pickFromList"))
    if (!value.depart || !value.return) {
      setOpen(true)
      return setError(t("fl.needDates"))
    }
    onSearch()
  }

  const n = value.depart && value.return ? nights(value.depart, value.return) : 0

  return (
    <form onSubmit={submit} className="rounded-sm border bg-component-secondary p-4" data-testid="flight-form">
      <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-2">
        <span className="label-md inline-flex items-center gap-2 rounded-full bg-action-secondary px-3 py-1 font-semibold text-action" data-testid="round-trip">
          <span aria-hidden="true">⇄</span> {t("fl.roundTrip")}
        </span>
        <span className="label-sm text-secondary">{t("fl.roundTripWhy")}</span>
        <label className="label-md ms-auto flex items-center gap-2 text-primary">
          <input type="checkbox" checked={value.direct} onChange={(e) => onChange({ ...value, direct: e.target.checked })} className="h-4 w-4 accent-current" data-testid="direct-only" />
          {t("fl.directOnly")}
        </label>
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] lg:grid-cols-[1fr_auto_1fr_1.4fr_1fr_auto] lg:items-end">
        <PlaceInput label={t("pk.flights.from")} purpose="flights" required value={value.origin} onChange={(origin) => onChange({ ...value, origin })} placeholder={t("places.flightsPlaceholder")} testId="flight-origin" />
        <button
          type="button"
          onClick={() => onChange({ ...value, origin: value.destination, destination: value.origin })}
          aria-label={t("fl.swap")}
          className="mx-auto mb-1 hidden h-9 w-9 items-center justify-center rounded-full border bg-component text-action hover:bg-component-hover md:flex"
        >
          <span aria-hidden="true">⇄</span>
        </button>
        <PlaceInput label={t("pk.flights.to")} purpose="flights" required value={value.destination} onChange={(destination) => onChange({ ...value, destination })} placeholder={t("places.flightsPlaceholder")} testId="flight-destination" />
        <div className="relative md:col-span-3 lg:col-span-1" ref={box}>
          <span className="label-md mb-1 block">{t("fl.dates")}</span>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-haspopup="dialog"
            aria-expanded={open}
            className="label-md grid w-full grid-cols-2 gap-2 rounded-sm border bg-component px-3 py-2 text-start"
            data-testid="dates-button"
          >
            <span>
              <span className="label-sm block text-secondary">{t("fl.departure")}</span>
              <span className="font-semibold text-primary">{value.depart ? fmtDay(value.depart, lang) : t("fl.choose")}</span>
            </span>
            <span className="border-s ps-2">
              <span className="label-sm block text-secondary">{t("fl.return")}{n ? ` · ${t("fl.nNights", { n })}` : ""}</span>
              <span className="font-semibold text-primary">{value.return ? fmtDay(value.return, lang) : t("fl.choose")}</span>
            </span>
          </button>
          {open ? (
            <div className="absolute start-0 z-40 mt-2 w-[min(44rem,calc(100vw-2rem))] lg:-start-40">
              <RangeCalendar depart={value.depart} ret={value.return} onChange={({ depart, ret }) => onChange({ ...value, depart, return: ret })} onDone={() => setOpen(false)} />
            </div>
          ) : null}
        </div>
        <Travellers value={{ adults: value.adults, children: value.children, infants: value.infants }} onChange={(v) => onChange({ ...value, ...v })} />
        <Button type="submit" className="w-full lg:w-auto lg:px-8" loading={pending} disabled={pending} data-testid="flight-search">
          {t("pk.flights.search")}
        </Button>
      </div>
      {error ? <p className="label-md mt-3 text-negative" role="alert">{error}</p> : null}
    </form>
  )
}

function useClickOutside<T extends HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) close()
    }
    document.addEventListener("mousedown", h)
    document.addEventListener("keydown", h)
    return () => {
      document.removeEventListener("mousedown", h)
      document.removeEventListener("keydown", h)
    }
  }, [open, close])
  return ref
}

type Pax = { adults: number; children: number; infants: number }
const MAX_PAX = 9

/** Travellers picker: adults, children (2–11) and infants (under 2, one per adult). */
function Travellers({ value, onChange }: { value: Pax; onChange: (v: Pax) => void }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const box = useClickOutside<HTMLDivElement>(open, () => setOpen(false))
  const total = value.adults + value.children + value.infants
  const summary = [
    value.adults === 1 ? t("pk.flights.summaryAdult") : t("pk.flights.summaryAdults", { n: value.adults }),
    value.children ? (value.children === 1 ? t("pk.flights.summaryChild") : t("pk.flights.summaryChildren", { n: value.children })) : null,
    value.infants ? (value.infants === 1 ? t("pk.flights.summaryInfant") : t("pk.flights.summaryInfants", { n: value.infants })) : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <div className="relative label-md" ref={box}>
      <span id="travellers-label" className="mb-1 block">{t("pk.flights.travellers")}</span>
      <button type="button" aria-haspopup="dialog" aria-expanded={open} aria-describedby="travellers-label" onClick={() => setOpen(!open)} className="label-md w-full truncate rounded-sm border bg-component px-3 py-[0.95rem] text-start" data-testid="travellers-button">
        {summary}
      </button>
      {open ? (
        <div role="dialog" aria-label={t("pk.flights.travellers")} className="absolute end-0 z-40 mt-1 grid w-72 gap-4 rounded-sm border bg-primary p-4 shadow-lg" data-testid="travellers-panel">
          <Counter label={t("pk.flights.adults")} hint={t("pk.flights.adultsHint")} value={value.adults} min={Math.max(1, value.infants)} max={MAX_PAX - value.children - value.infants} onChange={(adults) => onChange({ ...value, adults })} testId="pax-adults" />
          <Counter label={t("pk.flights.children")} hint={t("pk.flights.childrenHint")} value={value.children} min={0} max={Math.min(8, MAX_PAX - value.adults - value.infants)} onChange={(children) => onChange({ ...value, children })} testId="pax-children" />
          <Counter label={t("pk.flights.infants")} hint={t("pk.flights.infantsHint")} value={value.infants} min={0} max={Math.min(value.adults, MAX_PAX - value.adults - value.children)} onChange={(infants) => onChange({ ...value, infants })} testId="pax-infants" />
          <p className="label-sm text-secondary">{total}/{MAX_PAX}</p>
          <Button type="button" variant="tonal" onClick={() => setOpen(false)}>{t("pk.flights.done")}</Button>
        </div>
      ) : null}
    </div>
  )
}
