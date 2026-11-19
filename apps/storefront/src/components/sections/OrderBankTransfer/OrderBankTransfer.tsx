"use client"

import { useActionState, useState } from "react"
import { useI18n } from "@/i18n/I18nProvider"
import { Button } from "@/components/atoms/Button/Button"
import type { BankAccount } from "@/lib/data/wallet"
import { submitOrderTransfer, type OrderTransfer } from "@/lib/data/order-transfer"

const statusStyle: Record<OrderTransfer["status"], string> = {
  awaiting_transfer: "bg-warning-secondary text-warning",
  submitted: "bg-warning-secondary text-warning",
  confirmed: "bg-positive-secondary text-positive",
  rejected: "bg-negative-secondary text-negative",
  cancelled: "bg-component-secondary text-secondary",
}

function Row({ label, value, copy }: { label: string; value: string; copy?: boolean }) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-secondary">{label}</dt>
      <dd className="flex items-center gap-2 font-medium" dir="ltr">
        {value}
        {copy ? (
          <button
            type="button"
            className="text-action underline label-sm"
            onClick={() => {
              navigator.clipboard?.writeText(value).then(() => {
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              })
            }}
          >
            {copied ? t("wallet.copied") : t("wallet.copy")}
          </button>
        ) : null}
      </dd>
    </div>
  )
}

/**
 * Order page panel for "Pay by bank transfer": where to send the money, the
 * form for the transfer reference, and the review status.
 */
export function OrderBankTransfer({
  orderGroupId,
  transfer,
  bankAccounts,
}: {
  orderGroupId: string
  transfer: OrderTransfer
  bankAccounts: BankAccount[]
}) {
  const { t, formatMoney } = useI18n()
  const [state, action, pending] = useActionState(submitOrderTransfer, null)
  const canSubmit = ["awaiting_transfer", "rejected", "submitted"].includes(transfer.status)
  const amount = formatMoney(transfer.amount, transfer.currency_code)
  const input = "w-full rounded-sm border bg-component px-3 py-2 label-md"

  return (
    <section className="rounded-sm border p-5 mb-6" data-testid="order-bank-transfer">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="heading-sm uppercase">{t("orderTransfer.title")}</h2>
        <span className={`rounded-full px-3 py-1 label-sm ${statusStyle[transfer.status]}`}>
          {t(`orderTransfer.status.${transfer.status}`)}
        </span>
      </div>

      {transfer.status === "confirmed" ? (
        <p className="label-md">{t("orderTransfer.confirmedText")}</p>
      ) : (
        <>
          <p className="label-md mb-4">{t("orderTransfer.instructions", { amount })}</p>
          {transfer.status === "rejected" && transfer.admin_note ? (
            <p className="label-md mb-4 rounded-sm bg-negative-secondary text-negative p-3">
              {t("orderTransfer.rejectedNote")}: {transfer.admin_note}
            </p>
          ) : null}
          {bankAccounts.length ? (
            <div className="grid gap-3 sm:grid-cols-2 mb-5">
              {bankAccounts.map((b) => (
                <dl key={b.iban || b.account_number} className="rounded-sm bg-component-secondary p-4 label-md space-y-1">
                  <Row label={t("wallet.bankName")} value={b.bank_name} />
                  <Row label={t("wallet.accountName")} value={b.account_name} />
                  {b.iban ? <Row label={t("wallet.iban")} value={b.iban} copy /> : null}
                  {b.account_number ? <Row label={t("wallet.accountNumber")} value={b.account_number} copy /> : null}
                </dl>
              ))}
            </div>
          ) : (
            <p className="label-md text-secondary mb-5">{t("wallet.noBankAccounts")}</p>
          )}
        </>
      )}

      {transfer.status === "submitted" ? (
        <p className="label-md text-secondary mb-4">
          {t("orderTransfer.submittedText", { reference: transfer.transfer_reference ?? "" })}
        </p>
      ) : null}

      {canSubmit && transfer.status !== "submitted" ? (
        <form action={action} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="order_group_id" value={orderGroupId} />
          <label className="label-md space-y-1">
            <span>{t("wallet.yourBank")}</span>
            <input name="bank_name" required maxLength={120} className={input} defaultValue={transfer.bank_name ?? ""} />
          </label>
          <label className="label-md space-y-1">
            <span>{t("wallet.transferRef")}</span>
            <input name="transfer_reference" required minLength={3} maxLength={120} className={input} dir="ltr" />
          </label>
          <label className="label-md space-y-1">
            <span>{t("wallet.transferDate")}</span>
            <input type="date" name="transfer_date" className={input} />
          </label>
          <label className="label-md space-y-1">
            <span>{t("wallet.note")}</span>
            <input name="note" maxLength={500} className={input} />
          </label>
          <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
            <Button type="submit" loading={pending} disabled={pending}>
              {t("orderTransfer.submit")}
            </Button>
            {state?.ok ? <span className="label-md text-positive">{t("orderTransfer.sent")}</span> : null}
            {state && !state.ok ? (
              <span className="label-md text-negative">
                {state.error === "missing" ? t("orderTransfer.fillRequired") : state.error === "auth" ? t("wallet.signInRequired") : state.error}
              </span>
            ) : null}
          </div>
        </form>
      ) : null}
    </section>
  )
}
