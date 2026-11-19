import { Suspense } from "react"
import type { Metadata } from "next"
import { getT } from "@/i18n/server"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { listMyBookings } from "@/lib/data/packages"
import { money } from "@/components/sections/Marketplace/shared"
import { labelFor } from "./labels"

export const metadata: Metadata = { title: "My package bookings" }

export default function MyBookingsPage() {
  return (
    <main className="container max-w-3xl py-8">
      <Suspense fallback={<div className="h-96" />}>
        <Content />
      </Suspense>
    </main>
  )
}

async function Content() {
  const [{ t, lang }, bookings] = await Promise.all([getT(), listMyBookings()])
  return (
    <>
      <h1 className="heading-xl mb-6 text-primary">{t("pk.booking.myTitle")}</h1>
      {bookings === null ? (
        <LocalizedClientLink href="/login" className="label-md inline-block rounded-sm bg-action px-4 py-2 text-action-on-primary">{t("pk.detail.login")}</LocalizedClientLink>
      ) : bookings.length === 0 ? (
        <p className="label-md rounded-sm border p-6 text-secondary">{t("pk.booking.none")}</p>
      ) : (
        <ul className="space-y-3">
          {bookings.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-sm border bg-component p-4">
              <div>
                <p className="heading-sm text-primary">{b.package_title}</p>
                <p className="label-sm text-secondary">{t(labelFor(b))} · <span dir="ltr">{money(lang, b.total, b.currency_code)}</span></p>
              </div>
              <LocalizedClientLink href={`/packages/bookings/${b.id}`} className="label-md rounded-sm bg-action px-3 py-2 text-action-on-primary hover:bg-action-hover">{t("pk.booking.open")}</LocalizedClientLink>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
