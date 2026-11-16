"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { useI18n } from "@/i18n/I18nProvider"
import { Button } from "@/components/atoms/Button/Button"
import { Counter } from "@/components/atoms/Counter/Counter"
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
  const [q, setQ] = useState({ origin: "", destination: "JED", depart: "", return: "", adults: 1, children: 0, infants: 0 })
  const [result, setResult] = useState<{ flights: Flight[]; count: number; adults: number; children: number; infants: number } | null>(null)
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
        children: q.children,
        infants: q.infants,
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
        <Travellers
          value={{ adults: q.adults, children: q.children, infants: q.infants }}
          onChange={(v) => setQ({ ...q, ...v })}
        />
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
                        {result.children > 0 && f.per_child != null ? (
                          <p className="label-sm text-secondary" dir="ltr">{formatMoney(f.per_child, f.currency)} {t("pk.flights.perChild")}</p>
                        ) : null}
                        {result.infants > 0 && f.per_infant != null ? (
                          <p className="label-sm text-secondary" dir="ltr">{formatMoney(f.per_infant, f.currency)} {t("pk.flights.perInfant")}</p>
                        ) : null}
                        {result.adults + result.children + result.infants > 1 ? (
                          <p className="label-sm font-semibold text-primary">{t("pk.flights.totalAll", { total: formatMoney(f.total, f.currency), n: result.adults + result.children + result.infants })}</p>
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

type Pax = { adults: number; children: number; infants: number }
const MAX_PAX = 9

/** Travellers picker: adults, children (2–11) and infants (under 2, one per adult). */
function Travellers({ value, onChange }: { value: Pax; onChange: (v: Pax) => void }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const total = value.adults + value.children + value.infants

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", close)
    document.addEventListener("keydown", close)
    return () => {
      document.removeEventListener("mousedown", close)
      document.removeEventListener("keydown", close)
    }
  }, [open])

  const summary = [
    value.adults === 1 ? t("pk.flights.summaryAdult") : t("pk.flights.summaryAdults", { n: value.adults }),
    value.children ? (value.children === 1 ? t("pk.flights.summaryChild") : t("pk.flights.summaryChildren", { n: value.children })) : null,
    value.infants ? (value.infants === 1 ? t("pk.flights.summaryInfant") : t("pk.flights.summaryInfants", { n: value.infants })) : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <div className="relative label-md space-y-1" ref={box}>
      <span id="travellers-label">{t("pk.flights.travellers")}</span>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-labelledby="travellers-label"
        onClick={() => setOpen(!open)}
        className="w-full truncate rounded-sm border bg-component px-3 py-2 text-start label-md"
        data-testid="travellers-button"
      >
        {summary}
      </button>
      {open ? (
        <div role="dialog" aria-label={t("pk.flights.travellers")} className="absolute end-0 z-30 mt-1 grid w-72 gap-4 rounded-sm border bg-primary p-4 shadow-lg" data-testid="travellers-panel">
          <Counter label={t("pk.flights.adults")} hint={t("pk.flights.adultsHint")} value={value.adults} min={Math.max(1, value.infants)} max={MAX_PAX - value.children - value.infants} onChange={(adults) => onChange({ ...value, adults })} testId="pax-adults" />
          <Counter label={t("pk.flights.children")} hint={t("pk.flights.childrenHint")} value={value.children} min={0} max={Math.min(8, MAX_PAX - value.adults - value.infants)} onChange={(children) => onChange({ ...value, children })} testId="pax-children" />
          <Counter label={t("pk.flights.infants")} hint={t("pk.flights.infantsHint")} value={value.infants} min={0} max={Math.min(value.adults, MAX_PAX - value.adults - value.children)} onChange={(infants) => onChange({ ...value, infants })} testId="pax-infants" />
          <p className="label-sm text-secondary">{total}/{MAX_PAX}</p>
          <Button type="button" variant="tonal" onClick={() => setOpen(false)}>
            {t("pk.flights.done")}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
