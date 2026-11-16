"use client"

import { useState, useTransition } from "react"
import { useI18n } from "@/i18n/I18nProvider"
import { Button } from "@/components/atoms/Button/Button"
import { AIRPORTS } from "@/lib/countries"
import { searchFlights, type Flight } from "@/lib/data/packages"
import { AddToPackageButton } from "./AddToPackageButton"

const time = (iso: string) => iso.slice(11, 16)
const date = (iso: string, lang: string) =>
  new Date(iso).toLocaleDateString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-GB", { day: "numeric", month: "short" })
const dur = (m: number | null) => (m ? `${Math.floor(m / 60)}h ${m % 60}m` : "")

export function FlightSearch() {
  const { t, lang, formatMoney } = useI18n()
  const [pending, start] = useTransition()
  const [q, setQ] = useState({ origin: "", destination: "JED", depart: "", return: "", adults: 1 })
  const [result, setResult] = useState<{ flights: Flight[]; count: number; adults: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const input = "w-full rounded-sm border bg-component px-3 py-2 label-md"
  const today = new Date().toISOString().slice(0, 10)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    start(async () => {
      const r = await searchFlights({
        origin: q.origin.trim().toUpperCase(),
        destination: q.destination.trim().toUpperCase(),
        depart: q.depart,
        return: q.return || undefined,
        adults: q.adults,
      })
      if (r.ok) setResult(r.data)
      else {
        setResult(null)
        setError(r.error === "auth" ? t("pk.add.signIn") : r.error)
      }
    })
  }

  return (
    <>
      <form onSubmit={submit} className="grid gap-3 rounded-sm border bg-component-secondary p-4 sm:grid-cols-2 lg:grid-cols-6" data-testid="flight-form">
        <datalist id="airports">
          {AIRPORTS.map(([code, city]) => (
            <option key={code} value={code}>{city}</option>
          ))}
        </datalist>
        <label className="label-md space-y-1">
          <span>{t("pk.flights.from")}</span>
          <input list="airports" required minLength={3} maxLength={3} placeholder="LHE" value={q.origin} onChange={(e) => setQ({ ...q, origin: e.target.value })} className={`${input} uppercase`} dir="ltr" />
        </label>
        <label className="label-md space-y-1">
          <span>{t("pk.flights.to")}</span>
          <input list="airports" required minLength={3} maxLength={3} value={q.destination} onChange={(e) => setQ({ ...q, destination: e.target.value })} className={`${input} uppercase`} dir="ltr" />
        </label>
        <label className="label-md space-y-1">
          <span>{t("pk.flights.depart")}</span>
          <input type="date" required min={today} value={q.depart} onChange={(e) => setQ({ ...q, depart: e.target.value })} className={input} />
        </label>
        <label className="label-md space-y-1">
          <span>{t("pk.flights.return")}</span>
          <input type="date" min={q.depart || today} value={q.return} onChange={(e) => setQ({ ...q, return: e.target.value })} className={input} />
        </label>
        <label className="label-md space-y-1">
          <span>{t("pk.flights.adults")}</span>
          <input type="number" min={1} max={9} value={q.adults} onChange={(e) => setQ({ ...q, adults: Number(e.target.value) || 1 })} className={input} />
        </label>
        <div className="flex items-end">
          <Button type="submit" className="w-full" loading={pending} disabled={pending}>
            {t("pk.flights.search")}
          </Button>
        </div>
      </form>

      {pending ? <p className="label-md mt-6 text-secondary" role="status">{t("pk.flights.searching")}</p> : null}
      {error ? <p className="label-md mt-6 text-negative" role="alert">{error}</p> : null}
      {result && !pending ? (
        result.flights.length === 0 ? (
          <p className="label-md mt-6 rounded-sm border p-6 text-secondary">{t("pk.flights.none")}</p>
        ) : (
          <>
            <p className="label-sm my-4 text-secondary">{t("pk.flights.results", { shown: result.flights.length, count: result.count })}</p>
            <ul className="grid gap-3" data-testid="flight-results">
              {result.flights.map((f) => {
                const first = f.segments[0]
                const lastOut = [...f.segments].reverse().find((s) => s.direction === "OUTBOUND") ?? first
                const airlines = [...new Set(f.segments.map((s) => s.airline).filter(Boolean))].join(" + ")
                const route = `${first.from} → ${lastOut.to}${f.segments.some((s) => s.direction === "INBOUND") ? ` → ${first.from}` : ""}`
                return (
                  <li key={f.id} className="grid gap-4 rounded-sm border bg-component p-4 md:grid-cols-[1fr_auto]" data-testid="flight-card">
                    <div className="space-y-3">
                      {f.segments.map((s, i) => (
                        <div key={i} className="flex flex-wrap items-center gap-x-4 gap-y-1">
                          {s.airline_logo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={s.airline_logo} alt="" width={28} height={28} className="h-7 w-7 rounded-sm bg-white object-contain" loading="lazy" />
                          ) : null}
                          <div className="min-w-[150px]">
                            <p className="label-md font-semibold text-primary" dir="ltr">
                              {time(s.departs)} {s.from} → {time(s.arrives)} {s.to}
                            </p>
                            <p className="label-sm text-secondary">
                              {t(s.direction === "INBOUND" ? "pk.flights.inbound" : "pk.flights.outbound")} · {date(s.departs, lang)} · {s.airline} {s.flight_number}
                            </p>
                          </div>
                          <p className="label-sm text-secondary">
                            {dur(s.minutes)} · {s.stops ? t("pk.flights.stops", { n: s.stops }) : t("pk.flights.direct")}
                          </p>
                        </div>
                      ))}
                      <p className="label-sm text-secondary">
                        {f.refundable ? t("pk.flights.refundable") : t("pk.flights.nonRefundable")} · {f.checked_bag ? t("pk.flights.bag") : t("pk.flights.noBag")}
                      </p>
                    </div>
                    <div className="flex flex-col items-start justify-between gap-2 md:items-end md:text-end">
                      <div>
                        <p className="heading-sm tabular-nums text-primary" dir="ltr">{formatMoney(f.per_adult, f.currency)}</p>
                        <p className="label-sm text-secondary">{t("pk.flights.perAdult")}</p>
                        {result.adults > 1 ? (
                          <p className="label-sm text-secondary">{t("pk.flights.total", { total: formatMoney(f.total, f.currency), adults: result.adults })}</p>
                        ) : null}
                      </div>
                      <AddToPackageButton
                        item={{
                          kind: "flight",
                          title: `${route} · ${airlines}`,
                          provider_name: airlines || null,
                          unit_cost: f.per_adult,
                          details: {
                            route,
                            depart: first.departs,
                            return: f.segments.find((s) => s.direction === "INBOUND")?.departs ?? null,
                            flights: f.segments.map((s) => s.flight_number).join(", "),
                          },
                        }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )
      ) : null}
    </>
  )
}
