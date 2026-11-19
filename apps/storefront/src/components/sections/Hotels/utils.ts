import type { TKey } from "@/i18n/translate"

type T = (key: TKey | string, vars?: Record<string, string | number>) => string

export const formatDistance = (m: number | null | undefined, t: T) => {
  if (m == null) {
    return ""
  }
  return m < 1000
    ? t("hotels.meters", { n: Math.round(m / 10) * 10 })
    : t("hotels.km", { n: (m / 1000).toFixed(1) })
}

export const nightsBetween = (checkin: string, checkout: string) =>
  Math.max(
    1,
    Math.round(
      (new Date(checkout + "T00:00:00Z").getTime() - new Date(checkin + "T00:00:00Z").getTime()) /
        86_400_000
    )
  )

const iso = (d: Date) => d.toISOString().slice(0, 10)

/** Sensible defaults: two weeks out, three nights, two rooms of two. */
export const defaultStay = () => {
  const inDate = new Date()
  inDate.setUTCDate(inDate.getUTCDate() + 14)
  const outDate = new Date(inDate)
  outDate.setUTCDate(outDate.getUTCDate() + 3)
  return { checkin: iso(inDate), checkout: iso(outDate), rooms: "2,2" }
}

/** Supplier descriptions arrive as HTML; render them as plain paragraphs. */
export const htmlToText = (html: string) =>
  html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
