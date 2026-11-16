"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useT } from "@/i18n/I18nProvider"
import { deleteAgentPackage, updateAgentBooking } from "@/lib/data/packages"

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

/** Agency's next step on a paid booking: start documents, then hand over. */
export function BookingActions({ id, status }: { id: string; status: string }) {
  const t = useT()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [note, setNote] = useState("")
  const [error, setError] = useState<string | null>(null)
  const go = (next: "documents" | "with_provider") =>
    start(async () => {
      const r = await updateAgentBooking(id, next, note)
      if (!r.ok) setError(r.error)
      router.refresh()
    })
  const btn = "label-md rounded-sm bg-action px-3 py-2 text-action-on-primary hover:bg-action-hover disabled:opacity-60"
  if (status === "confirmed") return <button type="button" disabled={pending} className={btn} onClick={() => go("documents")} data-testid="booking-docs">{t("pk.agentBookings.startDocs")}</button>
  if (status !== "documents") return null
  return (
    <div className="flex flex-col items-start gap-2">
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder={t("pk.agentBookings.note")} className="label-md w-64 rounded-sm border bg-component px-3 py-2" />
      <button type="button" disabled={pending} className={btn} onClick={() => go("with_provider")} data-testid="booking-handover">{t("pk.agentBookings.handOver")}</button>
      {error ? <span className="label-sm text-negative">{error}</span> : null}
    </div>
  )
}
