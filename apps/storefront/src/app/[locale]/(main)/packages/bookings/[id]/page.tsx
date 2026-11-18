import { Suspense } from "react"
import { notFound } from "next/navigation"
import { getT } from "@/i18n/server"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { getBooking, getPackage } from "@/lib/data/packages"
import { labelFor } from "../labels"
import { money } from "@/components/sections/Marketplace/shared"
import { BookingPayment } from "@/components/sections/Packages/BookingPayment"
import { getPublicPlugins } from "@/lib/data/plugins"

type Params = Promise<{ id: string }>

export default function BookingPage({ params }: { params: Params }) {
  return (
    <main className="container max-w-2xl py-8">
      <Suspense fallback={<div className="h-96" />}>
        <Content params={params} />
      </Suspense>
    </main>
  )
}

async function Content({ params }: { params: Params }) {
  const { id } = await params
  const [{ t, lang }, data] = await Promise.all([getT(), getBooking(id)])
  if (!data) notFound()
  const b = data.booking
  const [pkg, plugins] = await Promise.all([getPackage(b.package_id), getPublicPlugins()])
  const needsPayment = b.status === "pending" && (b.payment_status === "unpaid" || b.payment_status === "rejected")
  return (
    <>
      <LocalizedClientLink href="/packages/bookings" className="label-md text-action underline">{t("pk.booking.myTitle")}</LocalizedClientLink>
      <h1 className="heading-xl mt-2 text-primary">{t("pk.booking.title")}</h1>
      <section className="mt-4 rounded-sm border bg-component p-5" data-testid="booking-summary">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="heading-sm text-primary">{b.package_title}</p>
            <p className="label-sm text-secondary" dir="ltr">{t("pk.booking.ref")} {b.id.slice(-8).toUpperCase()}</p>
          </div>
          <span className="label-sm rounded-full bg-component-secondary px-3 py-1 text-primary" data-testid="booking-status">{t(labelFor(b))}</span>
        </div>
        <dl className="label-md mt-4 space-y-1">
          <div className="flex justify-between"><dt className="text-secondary">{t("pk.booking.travellers")}</dt><dd>{b.travellers}</dd></div>
          <div className="flex justify-between"><dt className="text-secondary">{t("pk.booking.total")}</dt><dd className="font-semibold tabular-nums" dir="ltr">{money(lang, b.total, b.currency_code)}</dd></div>
        </dl>
      </section>
      {needsPayment ? (
        <section className="mt-4 rounded-sm border bg-component p-5">
          <h2 className="heading-md mb-3 text-primary">{t("pk.booking.payTitle")}</h2>
          <BookingPayment booking={b} banks={data.bank_accounts.length ? data.bank_accounts : []} cardAvailable={Boolean(pkg?.payment.card)} moyasar={plugins.moyasar} />
        </section>
      ) : b.payment_status === "submitted" ? (
        <p className="label-md mt-4 rounded-sm bg-positive-secondary p-4 text-positive" role="status">{t("pk.booking.paid")}</p>
      ) : null}
    </>
  )
}
