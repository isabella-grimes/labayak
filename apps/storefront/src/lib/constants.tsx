import React from "react"
import { Cash, CreditCard, CurrencyDollar } from "@medusajs/icons"

export const paymentInfoMap: Record<
  string,
  { title: string; icon: React.JSX.Element }
> = {
  // Labayak payment methods. Titles are dictionary keys (src/i18n).
  pp_wallet_wallet: {
    title: "checkout.payFromWallet",
    icon: <CurrencyDollar />,
  },
  pp_tabby_tabby: {
    title: "checkout.tabby",
    icon: <CreditCard />,
  },
  pp_tamara_tamara: {
    title: "checkout.tamara",
    icon: <CreditCard />,
  },
  pp_stripe_stripe: {
    title: "checkout.card",
    icon: <CreditCard />,
  },
  pp_bank_transfer_bank_transfer: {
    title: "checkout.bankTransfer",
    icon: <Cash />,
  },
  "pp_stripe-ideal_stripe": {
    title: "iDeal",
    icon: <CreditCard />,
  },
  "pp_stripe-bancontact_stripe": {
    title: "Bancontact",
    icon: <CreditCard />,
  },
  pp_paypal_paypal: {
    title: "PayPal",
    icon: <CreditCard />,
  },
  pp_system_default: {
    title: "Manual Payment",
    icon: <Cash />,
  },
}

// This only checks if it is native stripe for card payments, it ignores the other stripe-based providers
export const isStripe = (providerId?: string) => {
  return providerId?.startsWith("pp_stripe_")
}
export const isPaypal = (providerId?: string) => {
  return providerId?.startsWith("pp_paypal")
}
export const isWallet = (providerId?: string) => providerId === "pp_wallet_wallet"
export const isBankTransfer = (providerId?: string) => providerId === "pp_bank_transfer_bank_transfer"
export const isBnpl = (providerId?: string) =>
  providerId === "pp_tabby_tabby" || providerId === "pp_tamara_tamara"

export const isManual = (providerId?: string) => {
  return providerId?.startsWith("pp_system_default")
}

// Add currencies that don't need to be divided by 100
export const noDivisionCurrencies = [
  "krw",
  "jpy",
  "vnd",
  "clp",
  "pyg",
  "xaf",
  "xof",
  "bif",
  "djf",
  "gnf",
  "kmf",
  "mga",
  "rwf",
  "xpf",
  "htg",
  "vuv",
  "xag",
  "xdr",
  "xau",
]

export const PROTECTED_ROUTES = ['/user', '/user/orders', '/user/settings', '/user/addresses', '/user/messages', '/user/returns']