"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useT } from "@/i18n/I18nProvider"
import { deleteAgentPackage, purchaseAction, updateAgentPackage } from "@/lib/data/packages"

export function DeletePackageButton({ id }: { id: string }) {
  const t = useT()
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <button
      type="button"
      disabled={pending}
      className="label-md text-negative underline"
      onClick={() => {
        if (window.confirm(t("pk.mine.confirmDelete"))) start(async () => { await deleteAgentPackage(id); router.refresh() })
      }}
    >
      {t("pk.mine.delete")}
    </button>
  )
}

/** Take a published package off the customer site (to change it, or stop selling). */
export function UnpublishButton({ id }: { id: string }) {
  const t = useT()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  return (
    <span className="flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        className="label-md text-action underline"
        onClick={() => {
          if (window.confirm(t("ag.unpublishConfirm")))
            start(async () => {
              const r = await updateAgentPackage(id, { action: "unpublish" })
              if (!r.ok) setError(r.error)
              router.refresh()
            })
        }}
        data-testid="unpublish"
      >
        {t("ag.unpublish")}
      </button>
      {error ? <span className="label-sm text-negative">{error}</span> : null}
    </span>
  )
}

/** For a purchase paid by bank transfer: send the transfer details, or cancel before paying. */
export function PurchaseTransfer({ id, canCancel }: { id: string; canCancel: boolean }) {
  const t = useT()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [bank, setBank] = useState("")
  const [ref, setRef] = useState("")
  const [error, setError] = useState<string | null>(null)
  const input = "label-md rounded-sm border bg-component px-3 py-2"
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="purchase-transfer">
      <input value={bank} onChange={(e) => setBank(e.target.value)} maxLength={120} placeholder={t("ag.transferBank")} className={input} />
      <input value={ref} onChange={(e) => setRef(e.target.value)} maxLength={120} placeholder={t("ag.transferRef")} className={input} dir="ltr" />
      <button
        type="button"
        disabled={pending || bank.trim().length < 2 || ref.trim().length < 3}
        className="label-md rounded-sm bg-action px-3 py-2 text-action-on-primary hover:bg-action-hover disabled:opacity-60"
        onClick={() =>
          start(async () => {
            const r = await purchaseAction(id, { action: "bank_transfer", bank_name: bank.trim(), reference: ref.trim() })
            if (!r.ok) return setError(r.error)
            router.refresh()
          })
        }
      >
        {t("ag.transferSend")}
      </button>
      {canCancel ? (
        <button
          type="button"
          disabled={pending}
          className="label-md text-negative underline"
          onClick={() => window.confirm(t("ag.cancelConfirm")) && start(async () => { await purchaseAction(id, { action: "cancel" }); router.refresh() })}
        >
          {t("ag.cancel")}
        </button>
      ) : null}
      {error ? <span className="label-sm w-full text-negative">{error}</span> : null}
    </div>
  )
}
