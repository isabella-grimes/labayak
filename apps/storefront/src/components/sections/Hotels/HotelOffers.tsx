"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { useLocale } from "@/components/providers/Locale/LocaleProvider"
import { useI18n } from "@/i18n/I18nProvider"
import { createHotelQuote, type HotelOffer } from "@/lib/data/hotels"

/** Room offers for one hotel. Choosing one locks the price, then opens checkout. */
export function HotelOffers({ hotelId, offers }: { hotelId: string; offers: HotelOffer[] }) {
  const { t, lang, formatMoney, formatDate } = useI18n()
  const router = useRouter()
  const locale = useLocale()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const choose = async (offer: HotelOffer) => {
    setBusy(offer.offer_id)
    setError(null)
    const res = await createHotelQuote({ offer_id: offer.offer_id, hotel_id: hotelId, lang })
    if (res.ok) {
      router.push(`/${locale}/hotels/book/${res.data.quote.id}`)
      return
    }
    setError(res.status === 400 || res.status === 404 ? t("hotels.unavailable") : res.error)
    setBusy(null)
  }

  if (!offers.length) {
    return <p className="rounded-sm border p-5 label-md">{t("hotels.noResults")}</p>
  }

  return (
    <div className="grid gap-3" data-testid="hotel-offers">
      {error && (
        <p className="rounded-sm border border-red-200 bg-red-50 p-3 label-md text-red-800" role="alert">
          {error}
        </p>
      )}
      {offers.map((o) => {
        const firstPolicy = o.rooms[0]?.cancellation.policies[0]
        return (
          <div
            key={o.offer_id}
            className="grid gap-3 rounded-sm border p-4 sm:grid-cols-[1fr_auto] sm:items-center"
            data-testid="hotel-offer"
          >
            <div className="grid gap-1">
              {/* Same room for every guest group → show once with a count. */}
              {Object.values(
                o.rooms.reduce<Record<string, { name: string; board: string; count: number; adults: number }>>(
                  (acc, r) => {
                    const k = `${r.name}|${r.board}`
                    acc[k] = acc[k]
                      ? { ...acc[k], count: acc[k].count + 1, adults: acc[k].adults + r.adults }
                      : { name: r.name, board: r.board, count: 1, adults: r.adults }
                    return acc
                  },
                  {}
                )
              ).map((r) => (
                <p key={r.name + r.board} className="label-lg font-semibold">
                  {r.count > 1 ? `${r.count} × ` : ""}
                  {r.name}
                  <span className="label-sm font-normal text-secondary"> · {r.board}</span>
                </p>
              ))}
              <p className={`label-sm ${o.refundable ? "text-emerald-700" : "text-secondary"}`}>
                {o.refundable ? t("hotels.refundable") : t("hotels.nonRefundable")}
                {o.refundable && firstPolicy && (
                  <span className="text-secondary">
                    {" · "}
                    {t("hotels.cancelFee", {
                      date: formatDate(firstPolicy.after.replace(" ", "T") + "Z"),
                      fee: formatMoney(
                        o.rooms.reduce((s, r) => s + (r.cancellation.policies[0]?.fee ?? 0), 0)
                      ),
                    })}
                  </span>
                )}
              </p>
            </div>
            <div className="flex items-center justify-between gap-4 sm:justify-end">
              <p className="text-xl font-semibold tabular-nums" dir="ltr">
                {formatMoney(o.total)}
              </p>
              <button
                type="button"
                onClick={() => choose(o)}
                disabled={busy !== null}
                className="rounded-sm bg-action px-5 py-2 label-md text-action-on-primary hover:bg-action-hover disabled:opacity-60"
                data-testid="hotel-offer-choose"
              >
                {busy === o.offer_id ? t("hotels.checking") : t("hotels.choose")}
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
