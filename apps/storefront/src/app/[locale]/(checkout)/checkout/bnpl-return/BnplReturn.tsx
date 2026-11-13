"use client"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useI18n } from "@/i18n/I18nProvider"
import { placeOrder } from "@/lib/data/cart"

/**
 * On "success" we complete the cart. The backend asks Tabby/Tamara whether the
 * payment is really authorised before creating the order, so a forged
 * ?status=success can't produce an unpaid order.
 */
export function BnplReturn() {
  const { t } = useI18n()
  const params = useSearchParams()
  const status = params.get("status")
  const started = useRef(false)
  const [error, setError] = useState<string | null>(
    status === "cancel"
      ? t("checkout.paymentCancelled")
      : status === "failure"
        ? t("checkout.paymentFailed")
        : null
  )

  useEffect(() => {
    if (status !== "success" || started.current) {
      return
    }
    started.current = true
    placeOrder()
      .then((res) => {
        if (!res.ok) {
          setError(res.error?.message ?? t("checkout.paymentFailed"))
        }
      })
      .catch((e: any) => {
        if (e?.message !== "NEXT_REDIRECT" && !String(e?.digest ?? "").startsWith("NEXT_REDIRECT")) {
          setError(e?.message ?? t("checkout.paymentFailed"))
        }
      })
  }, [status, t])

  return (
    <main className="container flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
      {!error ? (
        <>
          <span
            className="h-8 w-8 rounded-full border-2 border-current border-t-transparent animate-spin motion-reduce:animate-none"
            aria-hidden
          />
          <p className="label-lg" role="status">{t("checkout.confirming")}</p>
        </>
      ) : (
        <>
          <p className="label-lg text-red-700" role="alert">{error}</p>
          <LocalizedClientLink href="/checkout?step=payment" className="underline label-md">
            {t("checkout.backToCheckout")}
          </LocalizedClientLink>
        </>
      )}
    </main>
  )
}
