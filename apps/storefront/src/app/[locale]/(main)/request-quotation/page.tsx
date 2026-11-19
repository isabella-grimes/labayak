import { Suspense } from "react"
import type { Metadata } from "next"
import { getT } from "@/i18n/server"
import { retrieveCustomer } from "@/lib/data/customer"
import { listMarketplaceServices, listServiceTypes } from "@/lib/data/marketplace"
import { listMyQuoteRequests } from "@/lib/data/quote"
import { QuoteForm } from "@/components/sections/Marketplace/QuoteForm"
import { money, pick } from "@/components/sections/Marketplace/shared"

export const metadata: Metadata = {
  title: "Request a quotation",
  description: "Tell Labayak about your Umrah trip and get a price for the services you need.",
}

type Search = Promise<{ service?: string; listing?: string; trip?: string }>

export default function RequestQuotationPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="container max-w-3xl py-8">
      <Suspense fallback={<div className="h-96" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Content({ searchParams }: { searchParams: Search }) {
  const { service, listing, trip } = await searchParams
  const [{ t, lang }, types, customer, mine, all] = await Promise.all([
    getT(),
    listServiceTypes(),
    retrieveCustomer().catch(() => null),
    listMyQuoteRequests(),
    listing ? listMarketplaceServices({ type: service }) : Promise.resolve({ services: [], count: 0 }),
  ])
  const picked = listing ? all.services.find((s) => s.id === listing) : null
  const typeName = new Map(types.map((x) => [x.handle, pick(lang, x.name, x.name_ar)]))
  const statusStyle: Record<string, string> = {
    new: "bg-component-secondary text-secondary",
    in_progress: "bg-warning-secondary text-warning",
    quoted: "bg-positive-secondary text-positive",
    closed: "bg-component-secondary text-secondary",
  }

  return (
    <>
      <h1 className="heading-xl text-primary">{t("mp.quote.title")}</h1>
      <p className="label-md mb-6 mt-1 text-secondary">{t("mp.quote.intro")}</p>
      <QuoteForm
        types={types.map((x) => ({ handle: x.handle, name: pick(lang, x.name, x.name_ar) }))}
        preselected={service ? [service] : []}
        trip={trip === "hajj" ? "hajj" : "umrah"}
        listing={
          picked
            ? { id: picked.id, label: `${pick(lang, picked.title, picked.title_ar)} — ${picked.provider.name ?? ""}` }
            : null
        }
        defaults={{
          name: [customer?.first_name, customer?.last_name].filter(Boolean).join(" "),
          email: customer?.email ?? "",
          phone: customer?.phone ?? "",
          company: customer?.company_name ?? "",
        }}
      />

      {mine.length ? (
        <section className="mt-10" data-testid="my-quote-requests">
          <h2 className="heading-md mb-3 text-primary">{t("mp.quote.mineTitle")}</h2>
          <ul className="space-y-3">
            {mine.map((q) => (
              <li key={q.id} className="rounded-sm border bg-component p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="label-md text-primary">
                    {[t(`pk.trip.${q.trip_type ?? "umrah"}`), ...q.services.map((h) => typeName.get(h) ?? h)].join(" · ")}
                    <span className="text-secondary"> · {new Date(q.created_at).toLocaleDateString(lang === "ar" ? "ar-SA" : "en-GB")}</span>
                  </p>
                  <span className={`label-sm rounded-full px-3 py-1 ${statusStyle[q.status]}`}>{t(`mp.quote.status.${q.status}`)}</span>
                </div>
                {q.quoted_amount != null ? (
                  <p className="label-md mt-2 text-primary">
                    {t("mp.quote.quoted")}: <strong>{money(lang, q.quoted_amount, q.currency_code)}</strong>
                  </p>
                ) : null}
                {q.reply ? <p className="label-md mt-1 text-secondary">{q.reply}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  )
}
