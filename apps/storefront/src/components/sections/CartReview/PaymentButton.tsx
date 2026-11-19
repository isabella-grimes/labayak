"use client"

import ErrorMessage from "@/components/molecules/ErrorMessage/ErrorMessage"
import { isBankTransfer, isBnpl, isManual, isStripe, isWallet } from "../../../lib/constants"
import { placeOrder } from "@/lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import { useElements, useStripe } from "@stripe/react-stripe-js"
import React, { useEffect, useState } from "react"
import { Button } from '@/components/atoms/Button/Button';
import { orderErrorFormatter } from "@/lib/helpers/order-error-formatter"
import { toast } from "@/lib/helpers/toast"
import { useI18n } from "@/i18n/I18nProvider"
import { getWallet } from "@/lib/data/wallet"
import { startBnplCheckout } from "@/lib/data/bnpl"
import { useLocale } from "@/components/providers/Locale/LocaleProvider"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

type PaymentButtonProps = {
  cart: HttpTypes.StoreCart
  "data-testid": string
}

const PaymentButton: React.FC<PaymentButtonProps> = ({
  cart,
  "data-testid": dataTestId,
}) => {
  const notReady =
    !cart ||
    !cart.shipping_address ||
    !cart.billing_address ||
    !cart.email ||
    (cart.shipping_methods?.length ?? 0) < 1

  const paymentSession = cart.payment_collection?.payment_sessions?.[0]

  switch (true) {
    case isWallet(paymentSession?.provider_id):
      return <WalletPaymentButton cart={cart} notReady={notReady} />
    case isBnpl(paymentSession?.provider_id):
      return (
        <BnplPaymentButton
          providerId={paymentSession!.provider_id as "pp_tabby_tabby" | "pp_tamara_tamara"}
          notReady={notReady}
        />
      )
    case isStripe(paymentSession?.provider_id):
      return (
        <StripePaymentButton
          notReady={notReady}
          cart={cart}
          data-testid={dataTestId}
        />
      )
    case isBankTransfer(paymentSession?.provider_id):
      return <BankTransferPaymentButton notReady={notReady} />
    case isManual(paymentSession?.provider_id):
      return (
        <ManualTestPaymentButton notReady={notReady} data-testid={dataTestId} />
      )
    default:
      return <SelectPaymentPlaceholder />
  }
}

const StripePaymentButton = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  notReady: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [disabled, setDisabled] = useState(true)

  const onPaymentCompleted = async () => {
    try {
      const res = await placeOrder()
      if (!res.ok) {
        setErrorMessage(res.error?.message)
      }
    } catch (error: any) {
      if (error?.message !== "NEXT_REDIRECT") {
        setErrorMessage(
          error?.message?.replace("Error setting up the request: ", "")
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  const stripe = useStripe()
  const elements = useElements()
  const card = elements?.getElement("card")

  const session = cart.payment_collection?.payment_sessions?.find(
    (s) => s.status === "pending"
  )

  useEffect(() => {
    //@ts-ignore
    setDisabled(!card?._complete)
  }, [card, stripe, elements, cart])

  const handlePayment = async () => {
    setSubmitting(true)

    if (!stripe || !elements || !card || !cart) {
      setSubmitting(false)
      return
    }

    await stripe
      .confirmCardPayment(session?.data.client_secret as string, {
        payment_method: {
          card: card,
          billing_details: {
            name:
              cart.billing_address?.first_name +
              " " +
              cart.billing_address?.last_name,
            address: {
              city: cart.billing_address?.city ?? undefined,
              country: cart.billing_address?.country_code ?? undefined,
              line1: cart.billing_address?.address_1 ?? undefined,
              line2: cart.billing_address?.address_2 ?? undefined,
              postal_code: cart.billing_address?.postal_code ?? undefined,
              state: cart.billing_address?.province ?? undefined,
            },
            email: cart.email,
            phone: cart.billing_address?.phone ?? undefined,
          },
        },
      })
      .then(({ error, paymentIntent }) => {
        if (error) {
          const pi = error.payment_intent

          if (
            (pi && pi.status === "requires_capture") ||
            (pi && pi.status === "succeeded")
          ) {
            onPaymentCompleted()
          }

          setErrorMessage(error.message || null)
          return
        }

        if (
          (paymentIntent && paymentIntent.status === "requires_capture") ||
          paymentIntent.status === "succeeded"
        ) {
          return onPaymentCompleted()
        }

        return
      })
  }

  return (
    <>
      <Button
        disabled={disabled || notReady}
        onClick={handlePayment}
        loading={submitting}
        className="w-full"
      >
        Place order
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="stripe-payment-error-message"
      />
    </>
  )
}

const ManualTestPaymentButton = ({ notReady }: { notReady: boolean }) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const onPaymentCompleted = async () => {
    try {
      const res = await placeOrder()
      if (!res.ok) {
        setErrorMessage(res.error?.message)
      }
    } catch (error: any) {
      if (error?.message !== "NEXT_REDIRECT") {
        setErrorMessage(
          error?.message?.replace("Error setting up the request: ", "")
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handlePayment = () => {
    onPaymentCompleted()
  }

  return (
    <>
      <Button
        disabled={notReady}
        onClick={handlePayment}
        className="w-full"
        loading={submitting}
      >
        Place order
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="manual-payment-error-message"
      />
    </>
  )
}

/** Places the order now; the customer sends the transfer from the order page. */
const BankTransferPaymentButton = ({ notReady }: { notReady: boolean }) => {
  const { t } = useI18n()
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const onClick = async () => {
    setSubmitting(true)
    try {
      const res = await placeOrder()
      if (!res.ok) {
        setErrorMessage(res.error?.message ?? null)
      }
    } catch (error: any) {
      if (error?.message !== "NEXT_REDIRECT") {
        setErrorMessage(error?.message?.replace("Error setting up the request: ", ""))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <p className="label-md text-secondary mb-3">{t("checkout.bankTransferHint")}</p>
      <Button disabled={notReady} onClick={onClick} className="w-full" loading={submitting}>
        {t("checkout.placeOrderBankTransfer")}
      </Button>
      <ErrorMessage error={errorMessage} data-testid="bank-transfer-error-message" />
    </>
  )
}

const SelectPaymentPlaceholder = () => {
  const { t } = useI18n()
  return (
    <Button disabled className="w-full">
      {t("checkout.selectPayment")}
    </Button>
  )
}

/**
 * Pay from the agency's prepaid wallet. Shows the live balance and what's left
 * after the order; the backend re-checks and debits atomically at completion.
 */
const WalletPaymentButton = ({
  cart,
  notReady,
}: {
  cart: HttpTypes.StoreCart
  notReady: boolean
}) => {
  const { t, formatMoney } = useI18n()
  const [balance, setBalance] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    getWallet().then((w) => setBalance(w ? w.wallet.balance : 0))
  }, [])

  const total = Number(cart.total ?? 0)
  const enough = balance !== null && balance >= total

  const handlePayment = async () => {
    setSubmitting(true)
    setErrorMessage(null)
    try {
      const res = await placeOrder()
      if (!res.ok) {
        setErrorMessage(res.error?.message)
      }
    } catch (error: any) {
      if (error?.message !== "NEXT_REDIRECT") {
        setErrorMessage(error?.message?.replace("Error setting up the request: ", ""))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-3" data-testid="wallet-payment">
      <div className="rounded-sm border p-3 label-md space-y-1">
        <div className="flex justify-between">
          <span className="text-secondary">{t("checkout.walletBalance")}</span>
          <span dir="ltr" className="tabular-nums">
            {balance === null ? t("common.loading") : formatMoney(balance)}
          </span>
        </div>
        {balance !== null && enough && (
          <div className="flex justify-between">
            <span className="text-secondary">{t("checkout.walletAfter")}</span>
            <span dir="ltr" className="tabular-nums">{formatMoney(balance - total)}</span>
          </div>
        )}
        {balance !== null && !enough && (
          <p className="text-red-700" role="alert">
            {t("checkout.walletShort")}{" "}
            <LocalizedClientLink href="/user/wallet" className="underline">
              {t("checkout.topUpWallet")}
            </LocalizedClientLink>
          </p>
        )}
      </div>
      <Button
        disabled={notReady || !enough}
        onClick={handlePayment}
        loading={submitting}
        className="w-full"
        data-testid="wallet-place-order"
      >
        {t("checkout.placeOrder")}
      </Button>
      <ErrorMessage error={errorMessage} data-testid="wallet-payment-error-message" />
    </div>
  )
}

/** Tabby / Tamara: create the hosted session, then send the agency there. */
const BnplPaymentButton = ({
  providerId,
  notReady,
}: {
  providerId: "pp_tabby_tabby" | "pp_tamara_tamara"
  notReady: boolean
}) => {
  const { t } = useI18n()
  const locale = useLocale()
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleClick = async () => {
    setSubmitting(true)
    setErrorMessage(null)
    const { url, error } = await startBnplCheckout(providerId, locale)
    if (url) {
      window.location.assign(url)
      return
    }
    setErrorMessage(error === "unavailable" || !error ? t("checkout.paymentFailed") : error)
    setSubmitting(false)
  }

  return (
    <>
      <Button
        disabled={notReady}
        onClick={handleClick}
        loading={submitting}
        className="w-full"
        data-testid="bnpl-continue"
      >
        {submitting
          ? t("checkout.redirecting")
          : providerId === "pp_tabby_tabby"
            ? t("checkout.payWithTabby")
            : t("checkout.payWithTamara")}
      </Button>
      <ErrorMessage error={errorMessage} data-testid="bnpl-payment-error-message" />
    </>
  )
}

export default PaymentButton
