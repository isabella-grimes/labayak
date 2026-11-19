"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { loadStripe } from "@stripe/stripe-js"
import { CardElement, Elements, useElements, useStripe } from "@stripe/react-stripe-js"
import { useI18n } from "@/i18n/I18nProvider"
import { Button } from "@/components/atoms/Button/Button"
import { bookingAction, type PackageBooking } from "@/lib/data/packages"
import { MoyasarForm } from "./MoyasarForm"

type Bank = { bank_name: string; account_name: string; iban: string; account_number: string }
const stripeKey = process.env.NEXT_PUBLIC_STRIPE_KEY

function CardForm({ booking, amount }: { booking: PackageBooking; amount: string }) {
  const { t } = useI18n()
  const stripe = useStripe()
  const elements = useElements()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pay = async () => {
    const card = elements?.getElement(CardElement)
    if (!stripe || !card) return
    setBusy(true)
    setError(null)
    const intent = await bookingAction(booking.id, { action: "card_intent" })
    if (!intent.ok || !intent.data.client_secret) {
      setBusy(false)
      return setError(intent.ok ? "Card payment could not be started" : intent.error)
    }
    const result = await stripe.confirmCardPayment(intent.data.client_secret, {
      payment_method: { card, billing_details: { name: booking.lead_name, email: booking.email ?? undefined } },
    })
    if (result.error) {
      setBusy(false)
      return setError(result.error.message ?? "The card was declined")
    }
    // The server checks the payment with Stripe before accepting it.
    const done = await bookingAction(booking.id, { action: "card_confirm" })
    setBusy(false)
    if (!done.ok) return setError(done.error)
    router.refresh()
  }

  return (
    <div className="space-y-3" data-testid="booking-card-form">
      <div className="rounded-sm border bg-white px-3 py-3">
        <CardElement options={{ hidePostalCode: true, style: { base: { fontSize: "16px" } } }} />
      </div>
      <Button className="w-full" onClick={pay} loading={busy} disabled={busy || !stripe} data-testid="booking-pay-card">
        {busy ? t("pk.booking.processing") : t("pk.booking.payCard", { amount })}
      </Button>
      <p className="label-sm text-secondary">{t("pk.booking.cardHelp")}</p>
      {error ? <p className="label-md text-negative" role="alert">{error}</p> : null}
    </div>
  )
}

function BankForm({ booking, amount, banks }: { booking: PackageBooking; amount: string; banks: Bank[] }) {
  const { t } = useI18n()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const input = "w-full rounded-sm border bg-component px-3 py-2 label-md"
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    start(async () => {
      const r = await bookingAction(booking.id, { action: "bank_transfer", bank_name: String(fd.get("bank_name")), reference: String(fd.get("reference")) })
      if (!r.ok) return setError(r.error)
      router.refresh()
    })
  }
  return (
    <form onSubmit={submit} className="space-y-3" data-testid="booking-bank-form">
      <p className="label-md text-primary">{t("pk.booking.bankHelp", { amount })}</p>
      {banks.map((b) => (
        <dl key={b.iban || b.account_number} className="label-md space-y-1 rounded-sm bg-component-secondary p-4">
          <div className="flex justify-between gap-3"><dt className="text-secondary">{t("wallet.bankName")}</dt><dd className="font-medium">{b.bank_name}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-secondary">{t("wallet.accountName")}</dt><dd className="font-medium">{b.account_name}</dd></div>
          {b.iban ? <div className="flex justify-between gap-3"><dt className="text-secondary">{t("wallet.iban")}</dt><dd className="font-medium" dir="ltr">{b.iban}</dd></div> : null}
        </dl>
      ))}
      <label className="label-md block space-y-1"><span>{t("pk.booking.bankName")}</span><input name="bank_name" required minLength={2} maxLength={120} className={input} /></label>
      <label className="label-md block space-y-1"><span>{t("pk.booking.reference")}</span><input name="reference" required minLength={3} maxLength={120} className={input} dir="ltr" /></label>
      <Button type="submit" className="w-full" loading={pending} disabled={pending} data-testid="booking-send-ref">{t("pk.booking.sendRef")}</Button>
      {error ? <p className="label-md text-negative" role="alert">{error}</p> : null}
    </form>
  )
}

/** Payment step of a package booking: card (Moyasar when switched on in Admin → Plugins, else Stripe) or bank transfer. */
export function BookingPayment({
  booking,
  banks,
  cardAvailable,
  moyasar,
}: {
  booking: PackageBooking
  banks: Bank[]
  cardAvailable: boolean
  moyasar: { publishable_key: string; methods: string[] } | null
}) {
  const { t, formatMoney } = useI18n()
  const router = useRouter()
  const [pending, start] = useTransition()
  const canCard = cardAvailable && (Boolean(moyasar) || Boolean(stripeKey))
  const [method, setMethod] = useState<"card" | "bank_transfer">(booking.payment_method === "card" && canCard ? "card" : "bank_transfer")
  const stripePromise = useMemo(() => (canCard && !moyasar && stripeKey ? loadStripe(stripeKey) : null), [canCard, moyasar])
  const amount = formatMoney(booking.total, booking.currency_code)

  return (
    <div className="space-y-4">
      {booking.payment_status === "rejected" && booking.admin_note ? (
        <p className="label-md rounded-sm bg-negative-secondary p-3 text-negative">{t("pk.booking.rejected")}: {booking.admin_note}</p>
      ) : null}
      {method === "card" && moyasar ? (
        <MoyasarForm booking={booking} amount={amount} config={moyasar} />
      ) : method === "card" && stripePromise ? (
        <Elements stripe={stripePromise}><CardForm booking={booking} amount={amount} /></Elements>
      ) : (
        <BankForm booking={booking} amount={amount} banks={banks} />
      )}
      <div className="flex flex-wrap justify-between gap-3">
        {canCard && banks.length ? (
          <button type="button" className="label-md text-action underline" onClick={() => setMethod(method === "card" ? "bank_transfer" : "card")}>
            {t(method === "card" ? "pk.booking.switchToBank" : "pk.booking.switchToCard")}
          </button>
        ) : <span />}
        <button
          type="button"
          disabled={pending}
          className="label-md text-negative underline"
          onClick={() => {
            if (window.confirm(t("pk.booking.confirmCancel"))) start(async () => { await bookingAction(booking.id, { action: "cancel" }); router.refresh() })
          }}
        >
          {t("pk.booking.cancel")}
        </button>
      </div>
    </div>
  )
}
