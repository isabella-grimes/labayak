import { Suspense } from "react"
import { PageTitle } from "@/components/sections/AgentWorkspace/List"
import type { Metadata } from "next"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { getT } from "@/i18n/server"
import { listMarketplaceServices, listServiceTypes } from "@/lib/data/marketplace"
import { pick, ServiceCard } from "@/components/sections/Marketplace/shared"
import { IS_AGENTS_SITE } from "@/lib/site"

export const metadata: Metadata = {
  title: "Marketplace",
  description: "Approved Umrah services with clear prices: visas, transport, catering, guides and more.",
}

type Search = Promise<{ type?: string; q?: string }>

export default function MarketplacePage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="container py-8">
      <Suspense fallback={<div className="h-96" />}>
        <Marketplace searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Marketplace({ searchParams }: { searchParams: Search }) {
  const { type, q } = await searchParams
  const [{ t, lang }, types, { services, count }] = await Promise.all([
    getT(),
    listServiceTypes(),
    listMarketplaceServices({ type, q }),
  ])
  const typeName = new Map(types.map((x) => [x.handle, pick(lang, x.name, x.name_ar)]))
  const chip = (active: boolean) =>
    `label-md rounded-full border px-4 py-2 whitespace-nowrap ${
      active ? "bg-action text-action-on-primary border-transparent" : "bg-component text-primary hover:bg-component-hover"
    }`
  const withQuery = (handle?: string) => {
    const qs = new URLSearchParams()
    if (handle) qs.set("type", handle)
    if (q) qs.set("q", q)
    const s = qs.toString()
    return `/marketplace${s ? `?${s}` : ""}`
  }

  return (
    <>
      {IS_AGENTS_SITE ? <PageTitle text={t("mp.list.title")} /> : <h1 className="heading-xl text-primary">{t("mp.list.title")}</h1>}
      <p className="label-md mt-1 text-secondary">{t("mp.list.subtitle")}</p>

      <form className="mt-6 flex max-w-xl gap-2" action="" method="get" role="search">
        {type ? <input type="hidden" name="type" value={type} /> : null}
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder={t("mp.list.searchPlaceholder")}
          aria-label={t("mp.list.searchPlaceholder")}
          className="label-md w-full rounded-sm border bg-component px-3 py-2"
          data-testid="marketplace-search"
        />
        <button type="submit" className="label-md rounded-sm bg-action px-4 py-2 text-action-on-primary hover:bg-action-hover">
          {t("mp.list.search")}
        </button>
      </form>

      <nav className="mt-4 flex gap-2 overflow-x-auto pb-2" aria-label={t("mp.nav.services")} data-testid="marketplace-filters">
        <LocalizedClientLink href={withQuery()} className={chip(!type)}>
          {t("mp.list.all")}
        </LocalizedClientLink>
        {types
          // Agents search hotels live; customers book hotels inside packages.
          .filter((x) => !IS_AGENTS_SITE || x.handle !== "hotel")
          .map((x) => (
            <LocalizedClientLink key={x.id} href={withQuery(x.handle)} className={chip(type === x.handle)}>
              {pick(lang, x.name, x.name_ar)}
            </LocalizedClientLink>
          ))}
        {IS_AGENTS_SITE ? (
          <LocalizedClientLink href="/hotels" className={chip(false)}>
            {t("mp.nav.hotels")}
          </LocalizedClientLink>
        ) : null}
      </nav>

      <p className="label-sm my-4 text-secondary" data-testid="marketplace-count">
        {t("mp.list.count", { count })}
      </p>
      {services.length ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <ServiceCard key={s.id} s={s} lang={lang} t={t} typeName={typeName.get(s.type)} />
          ))}
        </div>
      ) : (
        <div className="rounded-sm border p-8 text-center">
          <p className="label-md text-secondary">{t("mp.list.empty")}</p>
          <LocalizedClientLink
            href={`/request-quotation${type ? `?service=${type}` : ""}`}
            className="label-md mt-4 inline-block rounded-sm bg-action px-4 py-2 text-action-on-primary hover:bg-action-hover"
          >
            {t("mp.nav.quote")}
          </LocalizedClientLink>
        </div>
      )}
    </>
  )
}
