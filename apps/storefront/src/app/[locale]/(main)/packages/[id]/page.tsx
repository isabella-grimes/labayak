import { HajjFacts, TripBadge } from "@/components/sections/Packages/Hajj"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { getT } from "@/i18n/server"
import { retrieveCustomer } from "@/lib/data/customer"
import { getPackage } from "@/lib/data/packages"
import { countryName } from "@/lib/countries"
import { money, pick, ServiceIcon } from "@/components/sections/Marketplace/shared"
import { fmtDay } from "@/components/sections/Packages/PackageCard"
import { BookingForm } from "@/components/sections/Packages/BookingForm"

type Params = Promise<{ id: string }>

export default function PackagePage({ params }: { params: Params }) {
  return (
    <main className="container py-8">
      <Suspense fallback={<div className="h-96" />}>
        <Content params={params} />
      </Suspense>
    </main>
  )
}

async function Content({ params }: { params: Params }) {
  const { id } = await params
  const [{ t, lang }, data, customer] = await Promise.all([getT(), getPackage(id), retrieveCustomer().catch(() => null)])
  if (!data) notFound()
  const p = data.package
  const icon = (i: { kind: string; service_type: string | null }) => (i.kind === "flight" ? "transport" : i.kind === "hotel" ? "hotel" : i.service_type ?? "default")
  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
      <section data-testid="package-detail">
        <p className="label-md text-secondary">{t("pk.detail.from")} {[p.origin_city, countryName(p.origin_country, lang)].filter(Boolean).join(", ")}</p>
        <div className="mt-1"><TripBadge type={p.trip_type} year={p.hajj_season?.year ?? p.hajj_year} hijri={p.hajj_season?.hijri} t={t} /></div>
        <h1 className="heading-xl text-primary">{pick(lang, p.title, p.title_ar)}</h1>
        {p.agency_name ? <p className="label-md text-secondary">{t("pk.list.by", { agency: p.agency_name })}</p> : null}
        <dl className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-sm bg-component-secondary p-4"><dt className="label-sm text-secondary">{t("pk.detail.departs")}</dt><dd className="label-md font-semibold text-primary">{fmtDay(p.departure_date, lang)}</dd></div>
          <div className="rounded-sm bg-component-secondary p-4"><dt className="label-sm text-secondary">{t("pk.detail.returns")}</dt><dd className="label-md font-semibold text-primary">{fmtDay(p.return_date, lang)}</dd></div>
          <div className="rounded-sm bg-component-secondary p-4"><dt className="label-sm text-secondary">{t("pk.detail.dates")}</dt><dd className="label-md font-semibold text-primary">{t("pk.list.nights", { m: p.nights_makkah, d: p.nights_madinah })}</dd></div>
        </dl>
        {p.trip_type === "hajj" ? <HajjFacts details={p.hajj_details} season={p.hajj_season} t={t} lang={lang} /> : null}
        {pick(lang, p.description, p.description_ar) ? <p className="label-md mt-5 whitespace-pre-line text-primary">{pick(lang, p.description, p.description_ar)}</p> : null}
        <h2 className="heading-md mb-3 mt-8 text-primary">{t("pk.detail.includes")}</h2>
        <ul className="space-y-2">
          {p.includes.map((i, n) => (
            <li key={n} className="flex items-center gap-3 rounded-sm border bg-component p-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-action-secondary text-action"><ServiceIcon handle={icon(i)} size={18} /></span>
              <div className="min-w-0">
                <p className="label-md text-primary">{pick(lang, i.title, i.title_ar)}</p>
                {i.provider_name ? <p className="label-sm text-secondary">{i.provider_name}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <aside className="h-fit rounded-sm border bg-component p-5 lg:sticky lg:top-24">
        <p className="heading-lg tabular-nums text-primary" dir="ltr">{money(lang, p.price_per_person, p.currency_code)}</p>
        <p className="label-sm mb-4 text-secondary">{t("pk.list.perPerson")} · {t("pk.list.seatsLeft", { n: p.seats_left })}</p>
        {!p.bookable ? (
          <p className="label-md rounded-sm bg-warning-secondary p-3 text-warning">{t("pk.detail.notBookable")}</p>
        ) : !customer ? (
          <div>
            <p className="label-md mb-3 text-secondary">{t("pk.detail.signIn")}</p>
            <LocalizedClientLink href="/login" className="label-md inline-block rounded-sm bg-action px-4 py-2 text-action-on-primary hover:bg-action-hover">{t("pk.detail.login")}</LocalizedClientLink>
          </div>
        ) : (
          <>
            <h2 className="heading-sm mb-3 text-primary">{t("pk.detail.book")}</h2>
            <BookingForm
              packageId={p.id}
              price={p.price_per_person}
              currency={p.currency_code}
              seatsLeft={p.seats_left}
              payment={data.payment}
              defaults={{ name: [customer.first_name, customer.last_name].filter(Boolean).join(" "), phone: customer.phone ?? "" }}
            />
          </>
        )}
      </aside>
    </div>
  )
}
