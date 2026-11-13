"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useI18n } from "@/i18n/I18nProvider"

/**
 * "Main balance" chip in the header, as on agent portals: label, live balance,
 * a refresh button, and a link to the wallet page to top up.
 */
export function WalletBalanceChip({
  balance,
  pending,
}: {
  balance: number
  pending: number
}) {
  const { t, formatMoney } = useI18n()
  const router = useRouter()
  const [refreshing, startRefresh] = useTransition()

  return (
    <div
      className="hidden sm:flex items-center gap-2 rounded-sm border px-2 py-1"
      data-testid="wallet-balance-chip"
    >
      <button
        type="button"
        onClick={() => startRefresh(() => router.refresh())}
        aria-label={t("header.refreshBalance")}
        title={t("header.refreshBalance")}
        className="p-1 text-action-on-secondary"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className={refreshing ? "animate-spin motion-reduce:animate-none" : ""}
        >
          <path d="M21 12a9 9 0 1 1-2.64-6.36" />
          <path d="M21 3v6h-6" />
        </svg>
      </button>
      <LocalizedClientLink href="/user/wallet" className="flex flex-col leading-tight">
        <span className="text-[10px] uppercase tracking-wide text-secondary">
          {t("header.mainBalance")}
        </span>
        <span
          className="text-sm font-semibold tabular-nums text-primary"
          dir="ltr"
          data-testid="wallet-balance-amount"
        >
          {formatMoney(balance)}
        </span>
      </LocalizedClientLink>
      {pending > 0 && (
        <span
          className="ms-1 h-2 w-2 rounded-full bg-amber-500"
          title={t("wallet.pending")}
          aria-label={t("wallet.pending")}
        />
      )}
    </div>
  )
}
