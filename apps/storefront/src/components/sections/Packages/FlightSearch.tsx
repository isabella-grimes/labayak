"use client"

import { useRef, useState } from "react"
import { useI18n } from "@/i18n/I18nProvider"
import { searchFlights, type Flight } from "@/lib/data/packages"
import { FlightSearchBar, type SearchState } from "@/components/sections/Flights/FlightSearchBar"
import { FlightResults, type DateOption } from "@/components/sections/Flights/FlightResults"

/**
 * Flight search for agencies: round trips only, live fares with every fare
 * option, filters like an airline agency portal, and the lowest fares three
 * days either side of the chosen dates.
 */
export function FlightSearch() {
  const { t } = useI18n()
  const [pending, setPending] = useState(false)
  const latest = useRef(0)
  const [q, setQ] = useState<SearchState>({ origin: "", destination: "JED", depart: "", return: "", adults: 1, children: 0, infants: 0, direct: false })
  const [result, setResult] = useState<{ flights: Flight[]; count: number; adults: number; children: number; infants: number; depart: string; return: string } | null>(null)
  const [dates, setDates] = useState<DateOption[] | null>(null)
  const [datesLoading, setDatesLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = (next: SearchState) => {
    setError(null)
    const body = {
      origin: next.origin.trim().toUpperCase(),
      destination: next.destination.trim().toUpperCase(),
      depart: next.depart,
      return: next.return,
      adults: next.adults,
      children: next.children,
      infants: next.infants,
    }
    const id = ++latest.current
    setPending(true)
    searchFlights(body)
      .then((r) => {
        if (id !== latest.current) return // a newer search replaced this one
        if (r.ok) setResult({ ...r.data, depart: body.depart, return: body.return })
        else {
          setResult(null)
          setError(r.error === "auth" ? t("pk.add.signIn") : r.error === "network" ? t("fl.network") : r.error)
        }
      })
      .finally(() => id === latest.current && setPending(false))
    // Nearby dates load on their own (a route handler, so they never hold up
    // the results or "Add to package").
    const sameTrip = dates?.some((d) => d.depart === body.depart && d.return === body.return)
    if (!sameTrip) {
      setDates(null)
      setDatesLoading(true)
      fetch("/api/flights/calendar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { dates?: DateOption[] } | null) => id === latest.current && setDates(j?.dates ?? []))
        .catch(() => id === latest.current && setDates([]))
        .finally(() => id === latest.current && setDatesLoading(false))
    }
  }

  return (
    <>
      <FlightSearchBar value={q} onChange={setQ} onSearch={() => run(q)} pending={pending} />
      {pending ? (
        <div className="mt-6 grid gap-3" aria-busy="true">
          <p className="label-md text-secondary" role="status">{t("pk.flights.searching")}</p>
          {[0, 1, 2].map((i) => <div key={i} className="h-44 animate-pulse rounded-sm bg-component-secondary motion-reduce:animate-none" />)}
        </div>
      ) : null}
      {error ? <p className="label-md mt-6 text-negative" role="alert">{error}</p> : null}
      {result && !pending ? (
        result.flights.length === 0 ? (
          <p className="label-md mt-6 rounded-sm border bg-component p-6 text-secondary">{t("pk.flights.none")}</p>
        ) : (
          <FlightResults
            key={`${result.depart}-${result.return}-${result.flights[0]?.id}`}
            flights={result.flights}
            count={result.count}
            pax={{ adults: result.adults, children: result.children, infants: result.infants }}
            direct={q.direct}
            dates={dates}
            datesLoading={datesLoading}
            current={{ depart: result.depart, return: result.return }}
            onPickDates={(d) => {
              const next = { ...q, depart: d.depart, return: d.return }
              setQ(next)
              run(next)
            }}
          />
        )
      ) : null}
    </>
  )
}
