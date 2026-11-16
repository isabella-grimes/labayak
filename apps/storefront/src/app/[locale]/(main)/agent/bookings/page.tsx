import { Suspense } from "react"
import type { Metadata } from "next"
import { getT } from "@/i18n/server"
import { listAgentBookings } from "@/lib/data/packages"
import { money } from "@/components/sections/Marketplace/shared"
import { BookingActions } from "@/components/sections/Packages/AgentRows"

export const metadata: Metadata = { title: "Customer bookings" }

export default function AgentBookingsPage() {
  return (
    <main className="container py-8">
      <Suspense fallback={<div className="h-96" />}>
        <Content />
      </Suspense>
    </main>
  )
}

async function Content() {
  const [{ t, lang }, r] = await Promise.all([getT(), listAgentBookings()])
  return (
    <>
      <h1 className="heading-xl text-primary">{t("pk.agentBookings.title")}</h1>
      <p className="label-md mb-6 mt-1 max-w-3xl text-secondary">{t("pk.agentBookings.intro")}</p>
      {!r.ok ? (
        <p className="label-md rounded-sm bg-warning-secondary p-4 text-warning">{r.error === "auth" ? t("pk.add.signIn") : r.error}</p>
      ) : r.data.bookings.length === 0 ? (
        <p className="label-md rounded-sm border p-6 text-secondary">{t("pk.agentBookings.none")}</p>
      ) : (
        <ul className="space-y-3" data-testid="agent-bookings">
          {r.data.bookings.map((b) => {
            const paid = b.payment_status === "confirmed"
            return (
              <li key={b.id} className="flex flex-wrap items-start justify-between gap-4 rounded-sm border bg-component p-4">
                <div>
                  <p className="heading-sm text-primary">{b.package_title}</p>
                  <p className="label-md text-primary">{b.lead_name} · {t("pk.agentBookings.travellers", { n: b.travellers })} · <span dir="ltr">{money(lang, b.total, b.currency_code)}</span></p>
                  {paid ? (
                    <p className="label-md text-primary" dir="ltr">{t("pk.agentBookings.contact")}: {[b.phone, b.email].filter(Boolean).join(" · ")}</p>
                  ) : b.status !== "cancelled" ? (
                    <p className="label-sm text-secondary">{t("pk.agentBookings.waitingPayment")}</p>
                  ) : null}
                  {b.nationality || b.notes ? <p className="label-sm text-secondary">{[b.nationality, b.notes].filter(Boolean).join(" · ")}</p> : null}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className="label-sm rounded-full bg-component-secondary px-3 py-1 text-secondary">
                    {t(`pk.booking.status.${b.status === "pending" && b.payment_status === "submitted" ? "pendingCheck" : b.status}`)}
                  </span>
                  {paid ? <BookingActions id={b.id} status={b.status} /> : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
