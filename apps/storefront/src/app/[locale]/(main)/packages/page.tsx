import { Suspense } from "react"
import type { Metadata } from "next"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { getT } from "@/i18n/server"
import { COUNTRIES, countryName } from "@/lib/countries"
import { listPackages } from "@/lib/data/packages"
import { PackageCard } from "@/components/sections/Packages/PackageCard"

export const metadata: Metadata = {
  title: "Umrah and Hajj packages",
  description: "Compare Umrah and Hajj packages from approved agencies for where you live, and book online.",
}

type Search = Promise<{ type?: string; country?: string; city?: string; sort?: string }>

export default function PackagesPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="container py-8">
      <Suspense fallback={<div className="h-96" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Content({ searchParams }: { searchParams: Search }) {
  const { country, city, sort } = await searchParams
  const raw = (await searchParams).type
  const type = raw === "hajj" || raw === "umrah" ? raw : undefined
  const [{ t, lang }, { packages, count, origins, types }] = await Promise.all([getT(), listPackages({ type, country, city, sort })])
  const tabHref = (v?: string) => {
    const q = new URLSearchParams(Object.entries({ type: v, country, city, sort }).filter(([, x]) => x) as [string, string][])
    return `/packages${q.toString() ? `?${q}` : ""}`
  }
  const tabs: [string | undefined, string][] = [
    [undefined, t("pk.trip.all", { n: (types?.umrah ?? 0) + (types?.hajj ?? 0) })],
    ["umrah", t("pk.trip.umrahCount", { n: types?.umrah ?? 0 })],
    ["hajj", t("pk.trip.hajjCount", { n: types?.hajj ?? 0 })],
  ]
  const input = "w-full rounded-sm border bg-component px-3 py-2 label-md"
  // Countries that have packages first, then the rest.
  const withPackages = Object.keys(origins)
  const countries = [...COUNTRIES].sort((a, b) => Number(withPackages.includes(b.code)) - Number(withPackages.includes(a.code)))
  const cities = country ? origins[country.toLowerCase()] ?? [] : [...new Set(Object.values(origins).flat())]

  return (
    <>
      <h1 className="heading-xl text-primary">{t(type === "hajj" ? "pk.list.titleHajj" : type === "umrah" ? "pk.list.titleUmrah" : "pk.list.title")}</h1>
      <p className="label-md mt-1 text-secondary">{t(type === "hajj" ? "pk.list.introHajj" : "pk.list.intro")}</p>
      <nav aria-label={t("pk.trip.label")} className="mt-5 flex flex-wrap gap-2" data-testid="trip-tabs">
        {tabs.map(([v, label]) => (
          <LocalizedClientLink
            key={label}
            href={tabHref(v)}
            aria-current={v === type ? "page" : undefined}
            className={`label-md rounded-full border px-4 py-2 ${v === type ? "border-action bg-action-secondary font-semibold text-action" : "text-primary hover:bg-component-hover"}`}
          >
            {label}
          </LocalizedClientLink>
        ))}
      </nav>
      <form method="get" action="" className="mt-4 grid gap-3 rounded-sm border bg-component-secondary p-4 sm:grid-cols-4" role="search" data-testid="package-search">
        {type ? <input type="hidden" name="type" value={type} /> : null}
        <label className="label-md space-y-1">
          <span>{t("pk.list.country")}</span>
          <select name="country" defaultValue={country ?? ""} className={input}>
            <option value="">{t("pk.list.anyCountry")}</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>{lang === "ar" ? c.ar : c.en}{withPackages.includes(c.code) ? "" : ""}</option>
            ))}
          </select>
        </label>
        <label className="label-md space-y-1">
          <span>{t("pk.list.city")}</span>
          <input name="city" list="package-cities" defaultValue={city ?? ""} className={input} />
          <datalist id="package-cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <label className="label-md space-y-1">
          <span>{t("pk.list.sort")}</span>
          <select name="sort" defaultValue={sort ?? "featured"} className={input}>
            <option value="featured">{t("pk.list.sortFeatured")}</option>
            <option value="price">{t("pk.list.sortPrice")}</option>
            <option value="date">{t("pk.list.sortDate")}</option>
          </select>
        </label>
        <div className="flex items-end">
          <button type="submit" className="label-md w-full rounded-sm bg-action px-4 py-2 font-semibold text-action-on-primary hover:bg-action-hover">{t("pk.list.search")}</button>
        </div>
      </form>

      <p className="label-sm my-4 text-secondary" data-testid="package-count">
        {t("pk.list.count", { count })}{country ? ` · ${countryName(country, lang)}` : ""}
      </p>
      {packages.length ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {packages.map((p) => <PackageCard key={p.id} p={p} lang={lang} t={t} />)}
        </div>
      ) : (
        <div className="rounded-sm border p-8 text-center">
          <p className="label-md text-secondary">{t("pk.list.none")}</p>
          <LocalizedClientLink href="/request-quotation" className="label-md mt-4 inline-block rounded-sm bg-action px-4 py-2 text-action-on-primary hover:bg-action-hover">
            {t("mp.nav.quote")}
          </LocalizedClientLink>
        </div>
      )}
    </>
  )
}
