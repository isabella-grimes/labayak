/** Calendar dates as YYYY-MM-DD strings, computed in UTC so no time zone shifts a day. */

const DAY = 86_400_000

export const toIso = (d: Date) => d.toISOString().slice(0, 10)
export const parseIso = (s: string) => new Date(`${s}T00:00:00Z`)
export const addDays = (s: string, n: number) => toIso(new Date(parseIso(s).getTime() + n * DAY))
export const nights = (a: string, b: string) => Math.round((parseIso(b).getTime() - parseIso(a).getTime()) / DAY)
export const todayIso = () => toIso(new Date())

const locale = (lang: string) => (lang === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB")

/** "Sat, 26 Dec" */
export const fmtDay = (s: string, lang: string) =>
  parseIso(s).toLocaleDateString(locale(lang), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })

/** "26 Dec 2026" */
export const fmtDate = (s: string, lang: string) =>
  parseIso(s).toLocaleDateString(locale(lang), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })

export const fmtMonth = (year: number, month: number, lang: string) =>
  new Date(Date.UTC(year, month, 1)).toLocaleDateString(locale(lang), { month: "long", year: "numeric", timeZone: "UTC" })

/** Narrow weekday names, Sunday first (the Saudi week). */
export const weekdays = (lang: string) =>
  Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2023, 0, 1 + i)).toLocaleDateString(locale(lang), { weekday: "short", timeZone: "UTC" }))

/** Local flight times as printed by the airline ("2026-12-26T11:15:00" → "11:15"). */
export const hhmm = (iso: string) => iso.slice(11, 16)
export const isoDay = (iso: string) => iso.slice(0, 10)
export const hour = (iso: string) => Number(iso.slice(11, 13))

/** "11h 05m", or "11 س 05 د" in Arabic. */
export const duration = (m: number | null | undefined, lang = "en") =>
  m ? (lang === "ar" ? `${Math.floor(m / 60)} س ${String(m % 60).padStart(2, "0")} د` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`) : ""
