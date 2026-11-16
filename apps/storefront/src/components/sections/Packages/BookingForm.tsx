"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useI18n } from "@/i18n/I18nProvider"
import { Button } from "@/components/atoms/Button/Button"
import { createBooking } from "@/lib/data/packages"

export function BookingForm({
  packageId,
  price,
  currency,
  seatsLeft,
  travelWindow,
  ownPackage,
  payment,
  defaults,
}: {
  packageId: string
  price: number
  currency: string
  seatsLeft: number
  travelWindow: { from: string; until: string } | null
  ownPackage: boolean
  payment: { card: boolean; bank_transfer: boolean }
  defaults: { name: string; phone: string }
}) {
  const { t, formatMoney } = useI18n()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [travellers, setTravellers] = useState(1)
  const [method, setMethod] = useState<"card" | "bank_transfer">(payment.card ? "card" : "bank_transfer")
  const input = "w-full rounded-sm border bg-component px-3 py-2 label-md"

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    setError(null)
    start(async () => {
      const r = await createBooking(packageId, {
        travellers,
        travel_date: travelWindow ? String(fd.get("travel_date") ?? "") || undefined : undefined,
        lead_name: String(fd.get("lead_name") ?? ""),
        phone: String(fd.get("phone") ?? ""),
        nationality: String(fd.get("nationality") ?? "") || undefined,
        notes: String(fd.get("notes") ?? "") || undefined,
        payment_method: method,
      })
      if (!r.ok) return setError(r.error)
      router.push(`../packages/bookings/${r.data.booking.id}`)
    })
  }

  return (
    <form onSubmit={submit} className="space-y-3" data-testid="booking-form">
      <label className="label-md block space-y-1">
        <span>{t("pk.detail.travellers")}</span>
        <input type="number" min={1} max={seatsLeft} value={travellers} onChange={(e) => setTravellers(Math.max(1, Math.min(seatsLeft, Number(e.target.value) || 1)))} className={input} />
      </label>
      {travelWindow ? (
        <label className="label-md block space-y-1">
          <span>{t("pk.detail.travelDate")}</span>
          <input name="travel_date" type="date" required min={travelWindow.from} max={travelWindow.until} className={input} data-testid="travel-date" />
          <span className="label-sm block text-secondary">{t("pk.detail.travelDateHint", { from: travelWindow.from, until: travelWindow.until })}</span>
        </label>
      ) : null}
      <label className="label-md block space-y-1"><span>{t("pk.detail.name")}</span><input name="lead_name" required minLength={2} maxLength={120} defaultValue={defaults.name} className={input} /></label>
      <label className="label-md block space-y-1"><span>{t("pk.detail.phone")}</span><input name="phone" type="tel" required minLength={5} maxLength={30} defaultValue={defaults.phone} className={input} dir="ltr" /></label>
      <label className="label-md block space-y-1"><span>{t("pk.detail.nationality")}</span><input name="nationality" maxLength={80} className={input} /></label>
      <label className="label-md block space-y-1"><span>{t("pk.detail.notes")}</span><textarea name="notes" rows={2} maxLength={1000} className={input} /></label>
      <fieldset>
        <legend className="label-md mb-2">{t("pk.detail.pay")}</legend>
        <div className="flex flex-wrap gap-2">
          {([["card", payment.card, "pk.detail.card"], ["bank_transfer", payment.bank_transfer, "pk.detail.bank"]] as const).filter(([, on]) => on).map(([id, , key]) => (
            <label key={id} className="label-md flex cursor-pointer items-center gap-2 rounded-full border bg-component px-4 py-2 has-[:checked]:border-transparent has-[:checked]:bg-action has-[:checked]:text-action-on-primary">
              <input type="radio" name="method" className="sr-only" checked={method === id} onChange={() => setMethod(id)} />
              {t(key)}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="label-md flex justify-between border-t pt-3 text-primary">
        <span>{t("pk.detail.total")}</span>
        <span className="heading-sm tabular-nums" dir="ltr" data-testid="booking-total">{formatMoney(price * travellers, currency)}</span>
      </p>
      <Button type="submit" className="w-full" loading={pending} disabled={pending} data-testid="booking-submit">{t("pk.detail.continue")}</Button>
      {error ? <p className="label-md text-negative" role="alert">{error === "auth" ? t("pk.detail.signIn") : error}</p> : null}
      <p className="label-sm text-secondary">{t(ownPackage ? "pk.detail.providerHelp" : "pk.detail.agencyHelp")}</p>
    </form>
  )
}
