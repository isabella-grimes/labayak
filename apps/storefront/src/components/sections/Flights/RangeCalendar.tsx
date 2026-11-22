"use client"

import { useMemo, useState } from "react"
import { useI18n } from "@/i18n/I18nProvider"
import { addDays, fmtDate, fmtMonth, nights, parseIso, todayIso, toIso, weekdays } from "./dates"

export const MAX_NIGHTS = 90 // an Umrah visa allows up to 90 days

type Props = {
  depart: string
  ret: string
  onChange: (v: { depart: string; ret: string }) => void
  onDone: () => void
}

/**
 * Two months side by side (one on phones). The first click picks the
 * departure, the second the return; "Number of nights" sets the return
 * from the departure, as on airline agency portals.
 */
export function RangeCalendar({ depart, ret, onChange, onDone }: Props) {
  const { t, lang } = useI18n()
  const today = todayIso()
  const [picking, setPicking] = useState<"depart" | "return">(depart ? "return" : "depart")
  const start = parseIso(depart || today)
  const [view, setView] = useState({ y: start.getUTCFullYear(), m: start.getUTCMonth() })
  const n = depart && ret ? nights(depart, ret) : 0
  const firstMonth = useMemo(() => parseIso(today), [today])
  const canPrev = view.y > firstMonth.getUTCFullYear() || (view.y === firstMonth.getUTCFullYear() && view.m > firstMonth.getUTCMonth())

  const pick = (d: string) => {
    if (picking === "depart" || !depart || d <= depart) {
      // Keep the trip length when the departure moves.
      const keep = n > 0 ? n : 0
      onChange({ depart: d, ret: keep ? addDays(d, keep) : "" })
      setPicking("return")
      return
    }
    onChange({ depart, ret: d })
    onDone()
  }

  const setNights = (v: number) => {
    if (!depart || !Number.isFinite(v)) return
    const k = Math.max(1, Math.min(MAX_NIGHTS, Math.round(v)))
    onChange({ depart, ret: addDays(depart, k) })
  }

  const step = (dir: number) => {
    const d = new Date(Date.UTC(view.y, view.m + dir, 1))
    setView({ y: d.getUTCFullYear(), m: d.getUTCMonth() })
  }
  const second = new Date(Date.UTC(view.y, view.m + 1, 1))

  return (
    <div className="w-full max-w-[44rem] rounded-sm border bg-primary p-4 shadow-xl" role="dialog" aria-label={t("fl.dates")} data-testid="range-calendar">
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <button type="button" onClick={() => setPicking("depart")} className={`rounded-sm border px-3 py-2 text-start ${picking === "depart" ? "border-action" : ""}`}>
          <span className="label-sm block uppercase text-secondary">{t("fl.departure")}</span>
          <span className="label-md font-semibold text-primary">{depart ? fmtDate(depart, lang) : "—"}</span>
        </button>
        <button type="button" onClick={() => depart && setPicking("return")} className={`rounded-sm border px-3 py-2 text-start ${picking === "return" ? "border-action" : ""}`}>
          <span className="label-sm block uppercase text-secondary">{t("fl.return")}</span>
          <span className="label-md font-semibold text-primary">{ret ? fmtDate(ret, lang) : "—"}</span>
        </button>
        <label className="label-sm col-span-2 flex items-center gap-2 sm:col-span-1 sm:block">
          <span className="block uppercase text-secondary">{t("fl.nights")}</span>
          <input
            type="number"
            min={1}
            max={MAX_NIGHTS}
            value={n || ""}
            disabled={!depart}
            onChange={(e) => setNights(Number(e.target.value))}
            className="label-md w-20 rounded-sm border bg-component px-2 py-2"
            data-testid="nights-input"
          />
        </label>
      </div>
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => step(-1)} disabled={!canPrev} aria-label={t("fl.prevMonth")} className="rounded-sm p-2 text-primary hover:bg-component-hover disabled:opacity-30">
          <span aria-hidden="true" className="inline-block rtl:rotate-180">‹</span>
        </button>
        <p className="label-sm text-secondary">{t(picking === "depart" ? "fl.pickDeparture" : "fl.pickReturn")}</p>
        <button type="button" onClick={() => step(1)} aria-label={t("fl.nextMonth")} className="rounded-sm p-2 text-primary hover:bg-component-hover">
          <span aria-hidden="true" className="inline-block rtl:rotate-180">›</span>
        </button>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <Month y={view.y} m={view.m} {...{ depart, ret, today, picking, pick, lang }} />
        <div className="hidden sm:block">
          <Month y={second.getUTCFullYear()} m={second.getUTCMonth()} {...{ depart, ret, today, picking, pick, lang }} />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="label-sm text-secondary">{t("fl.visaNote")}</p>
        <button type="button" onClick={onDone} disabled={!depart || !ret} className="label-md rounded-sm bg-action px-4 py-2 font-semibold text-action-on-primary hover:bg-action-hover disabled:opacity-50" data-testid="calendar-done">
          {t("pk.flights.done")}
        </button>
      </div>
    </div>
  )
}

function Month({ y, m, depart, ret, today, picking, pick, lang }: { y: number; m: number; depart: string; ret: string; today: string; picking: "depart" | "return"; pick: (d: string) => void; lang: string }) {
  const first = new Date(Date.UTC(y, m, 1))
  const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  const lead = first.getUTCDay()
  const maxReturn = depart ? addDays(depart, MAX_NIGHTS) : ""
  const names = weekdays(lang)
  return (
    <div>
      <p className="label-md mb-2 text-center font-semibold text-action">{fmtMonth(y, m, lang)}</p>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {names.map((w) => (
          <span key={w} className="label-sm py-1 text-secondary">{w}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const d = toIso(new Date(Date.UTC(y, m, i + 1)))
          const disabled = d < today || (picking === "return" && depart !== "" && d > depart && d > maxReturn)
          const isEnd = d === depart || d === ret
          const inRange = depart && ret && d > depart && d < ret
          return (
            <button
              key={d}
              type="button"
              disabled={disabled}
              onClick={() => pick(d)}
              aria-pressed={isEnd}
              aria-label={fmtDate(d, lang)}
              className={`label-md mx-auto flex h-9 w-9 items-center justify-center rounded-sm tabular-nums disabled:opacity-30 ${
                isEnd ? "bg-action font-semibold text-action-on-primary" : inRange ? "bg-action-secondary text-primary" : "text-primary hover:bg-component-hover"
              }`}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}
