"use client"

import { useActionState, useEffect, useRef, useState } from "react"

import { useI18n } from "@/i18n/I18nProvider"
import {
  submitTopup,
  type BankAccount,
  type TopupFormState,
  type TopupRequest,
  type WalletSummary,
  type WalletTransaction,
} from "@/lib/data/wallet"

const statusStyle: Record<TopupRequest["status"], string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  rejected: "bg-red-50 text-red-800 border-red-200",
}

export function WalletView({
  summary,
  bankAccounts,
  topups,
  transactions,
}: {
  summary: WalletSummary
  bankAccounts: BankAccount[]
  topups: TopupRequest[]
  transactions: WalletTransaction[]
}) {
  const { t, formatMoney } = useI18n()

  return (
    <div className="flex flex-col gap-6" data-testid="wallet-page">
      <div>
        <h1 className="heading-xl uppercase">{t("wallet.title")}</h1>
        <p className="label-md text-secondary">{t("wallet.subtitle")}</p>
      </div>

      {/* Balance */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-sm border p-5">
          <p className="label-sm uppercase text-secondary">{t("wallet.balance")}</p>
          <p
            className="mt-1 text-3xl font-semibold tabular-nums text-primary"
            dir="ltr"
            data-testid="wallet-page-balance"
          >
            {formatMoney(summary.balance)}
          </p>
        </div>
        <div className="rounded-sm border p-5">
          <p className="label-sm uppercase text-secondary">{t("wallet.pending")}</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums text-primary" dir="ltr">
            {formatMoney(summary.pending_amount)}
          </p>
          {summary.pending_topups > 0 && (
            <p className="label-sm text-secondary mt-1">
              {t("wallet.pendingHint", { count: summary.pending_topups })}
            </p>
          )}
        </div>
      </section>

      {/* How to top up + bank accounts */}
      <section className="rounded-sm border p-5">
        <h2 className="heading-sm uppercase mb-3">{t("wallet.howToTopUp")}</h2>
        <ol className="list-decimal ps-5 space-y-1 label-md">
          <li>{t("wallet.step1")}</li>
          <li>{t("wallet.step2")}</li>
          <li>{t("wallet.step3")}</li>
        </ol>

        <h3 className="label-md font-semibold mt-5 mb-2">{t("wallet.bankAccounts")}</h3>
        {bankAccounts.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {bankAccounts.map((b) => (
              <dl key={b.iban || b.account_number} className="rounded-sm bg-component-secondary p-4 label-md space-y-1">
                <Row label={t("wallet.bankName")} value={b.bank_name} />
                <Row label={t("wallet.accountName")} value={b.account_name} />
                {b.iban && <Row label={t("wallet.iban")} value={b.iban} copy />}
                {b.account_number && <Row label={t("wallet.accountNumber")} value={b.account_number} copy />}
              </dl>
            ))}
          </div>
        ) : (
          <p className="label-md text-secondary">{t("wallet.noBankAccounts")}</p>
        )}
      </section>

      <TopupForm />

      {/* Top-up requests */}
      <section className="rounded-sm border">
        <h2 className="heading-sm uppercase p-5 pb-3">{t("wallet.topUpHistory")}</h2>
        {topups.length ? (
          <div className="overflow-x-auto">
            <table className="w-full label-md">
              <thead className="text-secondary">
                <tr className="border-t">
                  <th className="p-3 text-start font-normal">{t("wallet.date")}</th>
                  <th className="p-3 text-start font-normal">{t("wallet.bankName")}</th>
                  <th className="p-3 text-start font-normal">{t("wallet.transferRef")}</th>
                  <th className="p-3 text-end font-normal">{t("wallet.amount")}</th>
                  <th className="p-3 text-start font-normal">{t("wallet.description")}</th>
                </tr>
              </thead>
              <tbody>
                {topups.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="p-3 whitespace-nowrap"><DateCell value={r.created_at} /></td>
                    <td className="p-3">{r.bank_name}</td>
                    <td className="p-3 font-mono" dir="ltr">{r.transfer_reference}</td>
                    <td className="p-3 text-end tabular-nums" dir="ltr">{formatMoney(r.amount)}</td>
                    <td className="p-3">
                      <span className={`inline-block rounded-sm border px-2 py-0.5 text-xs ${statusStyle[r.status]}`}>
                        {t(`wallet.status.${r.status}`)}
                      </span>
                      {r.admin_note && <p className="text-xs text-secondary mt-1">{r.admin_note}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="label-md text-secondary px-5 pb-5">{t("wallet.noTopups")}</p>
        )}
      </section>

      {/* Statement */}
      <section className="rounded-sm border" data-testid="wallet-statement">
        <h2 className="heading-sm uppercase p-5 pb-3">{t("wallet.statement")}</h2>
        {transactions.length ? (
          <div className="overflow-x-auto">
            <table className="w-full label-md">
              <thead className="text-secondary">
                <tr className="border-t">
                  <th className="p-3 text-start font-normal">{t("wallet.date")}</th>
                  <th className="p-3 text-start font-normal">{t("wallet.description")}</th>
                  <th className="p-3 text-end font-normal">{t("wallet.credit")}</th>
                  <th className="p-3 text-end font-normal">{t("wallet.debit")}</th>
                  <th className="p-3 text-end font-normal">{t("wallet.balanceAfter")}</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id} className="border-t">
                    <td className="p-3 whitespace-nowrap"><DateCell value={tx.created_at} /></td>
                    <td className="p-3">
                      {t(`wallet.reason.${tx.reason}`)}
                      {tx.note && tx.reason !== "order_payment" && (
                        <p className="text-xs text-secondary">{tx.note}</p>
                      )}
                    </td>
                    <td className="p-3 text-end tabular-nums text-emerald-700" dir="ltr">
                      {tx.type === "credit" ? formatMoney(tx.amount) : ""}
                    </td>
                    <td className="p-3 text-end tabular-nums text-red-700" dir="ltr">
                      {tx.type === "debit" ? formatMoney(tx.amount) : ""}
                    </td>
                    <td className="p-3 text-end tabular-nums" dir="ltr">{formatMoney(tx.balance_after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="label-md text-secondary px-5 pb-5">{t("wallet.noTransactions")}</p>
        )}
      </section>
    </div>
  )
}

function DateCell({ value }: { value: string }) {
  const { formatDate } = useI18n()
  return <>{formatDate(value)}</>
}

function Row({ label, value, copy }: { label: string; value: string; copy?: boolean }) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-secondary">{label}</dt>
      <dd className="flex items-center gap-2 font-medium">
        <span dir="ltr" className={copy ? "font-mono" : ""}>{value}</span>
        {copy && (
          <button
            type="button"
            className="text-xs underline"
            onClick={() => {
              navigator.clipboard?.writeText(value)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
          >
            {copied ? t("wallet.copied") : t("wallet.copy")}
          </button>
        )}
      </dd>
    </div>
  )
}

function TopupForm() {
  const { t } = useI18n()
  const formRef = useRef<HTMLFormElement>(null)
  const [state, action, pending] = useActionState<TopupFormState, FormData>(submitTopup, null)

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset()
    }
  }, [state])

  const input = "w-full rounded-sm border px-3 py-2 label-md bg-primary focus:outline-none focus:ring-1"

  return (
    <section className="rounded-sm border p-5" data-testid="wallet-topup-form">
      <h2 className="heading-sm uppercase mb-4">{t("wallet.requestTopUp")}</h2>
      <form ref={formRef} action={action} className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 label-md">
          {t("wallet.amount")}
          <input name="amount" type="number" min="1" step="0.01" required className={input} dir="ltr" />
        </label>
        <label className="flex flex-col gap-1 label-md">
          {t("wallet.yourBank")}
          <input name="bank_name" required maxLength={120} className={input} />
        </label>
        <label className="flex flex-col gap-1 label-md">
          {t("wallet.transferRef")}
          <input name="transfer_reference" required minLength={3} maxLength={120} className={input} dir="ltr" />
        </label>
        <label className="flex flex-col gap-1 label-md">
          {t("wallet.transferDate")}
          <input name="transfer_date" type="date" className={input} dir="ltr" />
        </label>
        <label className="flex flex-col gap-1 label-md sm:col-span-2">
          {t("wallet.note")}
          <input name="note" maxLength={500} className={input} />
        </label>
        <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="rounded-sm bg-action px-5 py-2.5 label-md uppercase text-action-on-primary hover:bg-action-hover disabled:opacity-60"
          >
            {pending ? t("common.loading") : t("wallet.send")}
          </button>
          {state?.ok && (
            <p role="status" className="label-md text-emerald-700">{t("wallet.sent")}</p>
          )}
          {state && !state.ok && state.error && state.error !== "missing" && (
            <p role="alert" className="label-md text-red-700">{state.error}</p>
          )}
        </div>
      </form>
    </section>
  )
}
