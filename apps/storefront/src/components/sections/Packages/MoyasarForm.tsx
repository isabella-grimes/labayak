"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useI18n } from "@/i18n/I18nProvider"
import { bookingAction, type PackageBooking } from "@/lib/data/packages"

const MPF = "https://cdn.moyasar.com/mpf/1.15.0"

type MoyasarGlobal = { init: (o: Record<string, unknown>) => void }

function loadMoyasar(): Promise<MoyasarGlobal> {
  const w = window as Window & { Moyasar?: MoyasarGlobal }
  if (w.Moyasar) return Promise.resolve(w.Moyasar)
  if (!document.querySelector(`link[href="${MPF}/moyasar.css"]`)) {
    const css = document.createElement("link")
    css.rel = "stylesheet"
    css.href = `${MPF}/moyasar.css`
    document.head.appendChild(css)
  }
  return new Promise((resolve, reject) => {
    const s = document.createElement("script")
    s.src = `${MPF}/moyasar.js`
    s.async = true
    s.onload = () => (w.Moyasar ? resolve(w.Moyasar) : reject(new Error("Moyasar didn't load")))
    s.onerror = () => reject(new Error("Moyasar didn't load"))
    document.body.appendChild(s)
  })
}

/**
 * Card payment with Moyasar: mada, Visa/Mastercard, Apple Pay, STC Pay.
 * Moyasar's form does 3-D Secure and sends the customer back here with
 * ?id=…&status=…; the server then checks the payment with Moyasar before the
 * booking moves on. Loaded only on this page, only when chosen.
 */
export function MoyasarForm({ booking, amount, config }: { booking: PackageBooking; amount: string; config: { publishable_key: string; methods: string[] } }) {
  const { t, lang } = useI18n()
  const router = useRouter()
  const path = usePathname()
  const params = useSearchParams()
  const el = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const returned = params.get("id")
  const returnedStatus = params.get("status")

  // Back from Moyasar: let the server verify the payment.
  useEffect(() => {
    if (!returned) return
    if (returnedStatus !== "paid") {
      setError(params.get("message") || t("pk.booking.cardFailed"))
      router.replace(path)
      return
    }
    setChecking(true)
    bookingAction(booking.id, { action: "moyasar_confirm", payment_id: returned }).then((r) => {
      setChecking(false)
      router.replace(path)
      if (!r.ok) return setError(r.error)
      router.refresh()
    })
  }, [returned]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (returned || !el.current) return
    let cancelled = false
    loadMoyasar()
      .then((M) => {
        if (cancelled || !el.current) return
        el.current.innerHTML = ""
        M.init({
          element: el.current,
          amount: Math.round(Number(booking.total) * 100),
          currency: booking.currency_code.toUpperCase(),
          description: `Labayak booking ${booking.id.slice(-8).toUpperCase()}`,
          publishable_api_key: config.publishable_key,
          callback_url: `${window.location.origin}${path}`,
          methods: config.methods.length ? config.methods : ["creditcard"],
          supported_networks: ["mada", "visa", "mastercard"],
          language: lang === "ar" ? "ar" : "en",
          metadata: { booking_id: booking.id },
          apple_pay: { country: "SA", label: "Labayak", validate_merchant_url: "https://api.moyasar.com/v1/applepay/initiate" },
        })
      })
      .catch(() => setError(t("pk.booking.cardUnavailable")))
    return () => {
      cancelled = true
    }
  }, [returned, booking.id, booking.total, booking.currency_code, config.publishable_key, config.methods, lang, path, t])

  return (
    <div className="space-y-3" data-testid="booking-moyasar">
      <p className="label-md text-primary">{t("pk.booking.moyasarHelp", { amount })}</p>
      {checking ? <p className="label-md text-secondary" role="status">{t("pk.booking.checkingPayment")}</p> : <div ref={el} className="mysr-form" dir="ltr" />}
      {error ? <p className="label-md text-negative" role="alert">{error}</p> : null}
    </div>
  )
}
