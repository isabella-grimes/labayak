import { Suspense } from "react"
import { PageTitle } from "@/components/sections/AgentWorkspace/List"
import type { Metadata } from "next"
import { getT } from "@/i18n/server"
import { intlLocale } from "@/i18n/config"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { getAgentDashboard, getAgentPackage, getDraftPackage, type AgentPackage } from "@/lib/data/packages"
import { listMarketplaceServices, listServiceTypes } from "@/lib/data/marketplace"
import { PackageBuilder } from "@/components/sections/Packages/PackageBuilder"
import { FlightSearch } from "@/components/sections/Packages/FlightSearch"
import { HotelSearchForm, type HotelQuery } from "@/components/sections/Hotels/HotelSearchForm"
import { HotelSearchResults } from "@/components/sections/Hotels/HotelSearchResults"
import { pick, ServiceCard, ServiceIcon } from "@/components/sections/Marketplace/shared"

export const metadata: Metadata = { title: "Create a package" }

type Search = Promise<Record<string, string | string[] | undefined>>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

/**
 * The agency's package portal: one page with a tab for each part of the
 * package (flights, hotels, then each kind of service) and the package
 * itself alongside, as on airline agency portals.
 */
export default function PackagePortalPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="pb-10" data-testid="package-portal">
      <Suspense fallback={<div className="h-[36rem]" />}>
        <Portal searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Portal({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams
  const id = one(sp.id)
  const [{ t, lang }, pkg, dash, types] = await Promise.all([getT(), id ? getAgentPackage(id) : getDraftPackage(), getAgentDashboard(), listServiceTypes()])
  const services = types.filter((x) => x.handle !== "hotel")
  const tabs = [
    { key: "flight", label: t("fl.portal.flight"), icon: <PlaneIcon /> },
    { key: "hotel", label: t("fl.portal.hotel"), icon: <ServiceIcon handle="hotel" size={22} /> },
    ...services.map((s) => ({ key: s.handle, label: pick(lang, s.name, s.name_ar), icon: <ServiceIcon handle={s.handle} size={22} /> })),
  ]
  const tab = one(sp.tab) ?? "flight"
  const active = tab === "package" || tabs.some((x) => x.key === tab) ? tab : "flight"
  const editable = pkg && ["draft", "unpublished", "rejected", "submitted", "accepted"].includes(pkg.status)
  const wallet = dash.ok ? dash.data.wallet_balance : 0
  const href = (key: string) => `/agent/package?${new URLSearchParams({ ...(id ? { id } : {}), tab: key })}`

  return (
    <>
      <div className="container flex flex-wrap items-end justify-between gap-3 pt-6">
        <div>
          <PageTitle text={t(id ? "pk.builder.editTitle" : "fl.portal.title")} />
          <p className="label-md mt-1 max-w-3xl text-secondary">{t("fl.portal.intro")}</p>
        </div>
        <LocalizedClientLink href="/agent/packages" className="label-md font-semibold text-action underline">{t("pk.nav.myPackages")}</LocalizedClientLink>
      </div>

      {/* Module tabs, as on agency portals */}
      <nav className="labayak-glass mt-4 border-y" aria-label={t("fl.portal.parts")}>
        <div className="container flex gap-1 overflow-x-auto">
          {tabs.map((x) => (
            <LocalizedClientLink
              key={x.key}
              href={href(x.key)}
              scroll={false}
              aria-current={active === x.key ? "page" : undefined}
              className={`flex min-w-[5.5rem] shrink-0 flex-col items-center gap-1 border-b-2 px-3 py-3 text-center ${active === x.key ? "border-action text-action" : "border-transparent text-secondary hover:text-primary"}`}
              data-testid={`portal-tab-${x.key}`}
            >
              {x.icon}
              <span className="label-sm whitespace-nowrap font-semibold uppercase">{x.label}</span>
            </LocalizedClientLink>
          ))}
          <LocalizedClientLink
            href={href("package")}
            scroll={false}
            aria-current={active === "package" ? "page" : undefined}
            className={`ms-auto flex min-w-[7rem] shrink-0 flex-col items-center gap-1 border-b-2 px-3 py-3 text-center ${active === "package" ? "border-action text-action" : "border-transparent text-secondary hover:text-primary"}`}
            data-testid="portal-tab-package"
          >
            <span className="relative">
              <BoxIcon />
              {pkg?.items.length ? <span className="label-sm absolute -end-3 -top-2 rounded-full bg-action px-1.5 font-semibold text-action-on-primary">{pkg.items.length}</span> : null}
            </span>
            <span className="label-sm whitespace-nowrap font-semibold uppercase">{t("fl.portal.yourPackage")}</span>
          </LocalizedClientLink>
        </div>
      </nav>

      <div className={`container mt-6 grid gap-6 ${active === "package" ? "" : "xl:grid-cols-[1fr_19rem]"}`}>
        <section className="min-w-0" aria-labelledby="portal-tab-title">
          <h2 id="portal-tab-title" className="sr-only">{tabs.find((x) => x.key === active)?.label ?? t("fl.portal.yourPackage")}</h2>
          {active === "flight" ? <FlightSearch /> : null}
          {active === "hotel" ? <HotelTab sp={sp} id={id} /> : null}
          {services.some((s) => s.handle === active) ? <ServicesTab type={active} /> : null}
          {active === "package" ? (
            editable ? (
              <PackageBuilder key={`${pkg.id}-${pkg.items.length}`} pkg={pkg} walletBalance={wallet} />
            ) : (
              <div className="rounded-sm border bg-component p-8">
                <p className="label-md mb-4 text-secondary">{t("fl.portal.empty")}</p>
                <LocalizedClientLink href={href("flight")} className="label-md rounded-sm bg-action px-4 py-2 font-semibold text-action-on-primary hover:bg-action-hover">{t("fl.portal.startFlight")}</LocalizedClientLink>
              </div>
            )
          ) : null}
        </section>
        {active === "package" ? null : <Summary pkg={editable ? pkg : null} wallet={wallet} reviewHref={href("package")} />}
      </div>
    </>
  )
}

async function HotelTab({ sp, id }: { sp: Record<string, string | string[] | undefined>; id?: string }) {
  const { t, lang } = await getT()
  const city = one(sp.city)
  const query: Partial<HotelQuery> = { city: city?.trim() ? city.trim().slice(0, 12) : undefined, checkin: one(sp.checkin), checkout: one(sp.checkout), rooms: one(sp.rooms) }
  const ready = Boolean(query.city && query.checkin && query.checkout)
  const { services } = await listMarketplaceServices({ type: "hotel" })
  return (
    <div className="space-y-6">
      <HotelSearchForm initial={query} basePath="/agent/package" extra={{ ...(id ? { id } : {}), tab: "hotel" }} />
      {ready ? (
        <Suspense key={JSON.stringify(query)} fallback={<p className="label-md text-secondary" role="status">{t("hotels.searching")}</p>}>
          <HotelSearchResults query={query as HotelQuery} />
        </Suspense>
      ) : null}
      {services.length ? (
        <div>
          <h2 className="heading-sm mb-3 text-primary">{t("fl.portal.directHotels")}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {services.map((s) => <ServiceCard key={s.id} s={s} lang={lang} t={t} />)}
          </div>
        </div>
      ) : null}
    </div>
  )
}

async function ServicesTab({ type }: { type: string }) {
  const [{ t, lang }, { services }] = await Promise.all([getT(), listMarketplaceServices({ type })])
  if (!services.length) return <p className="label-md rounded-sm border bg-component p-6 text-secondary">{t("fl.portal.noServices")}</p>
  return (
    <div className="grid gap-3 md:grid-cols-2" data-testid="portal-services">
      {services.map((s) => <ServiceCard key={s.id} s={s} lang={lang} t={t} />)}
    </div>
  )
}

/** The package so far, beside every tab. */
async function Summary({ pkg, wallet, reviewHref }: { pkg: AgentPackage | null; wallet: number; reviewHref: string }) {
  const { t, lang } = await getT()
  const money = (v: number) => new Intl.NumberFormat(intlLocale(lang), { style: "currency", currency: "SAR", minimumFractionDigits: 2 }).format(v)
  const cost = pkg ? pkg.cost ?? { per_person: pkg.cost_reference, fixed: 0 } : null
  return (
    <aside className="h-fit space-y-4 rounded-sm border bg-component p-4 xl:sticky xl:top-40" aria-label={t("fl.portal.yourPackage")} data-testid="package-summary">
      <div className="flex items-center justify-between">
        <h2 className="heading-sm text-primary">{t("fl.portal.yourPackage")}</h2>
        <span className="label-sm text-secondary">{t((pkg?.items.length ?? 0) === 1 ? "fl.portal.item" : "fl.portal.items", { n: pkg?.items.length ?? 0 })}</span>
      </div>
      {pkg?.items.length ? (
        <ul className="space-y-2">
          {pkg.items.map((i) => (
            <li key={i.id} className="flex items-start justify-between gap-2 border-b pb-2 last:border-0">
              <span className="min-w-0">
                <span className="label-sm block uppercase text-action">{t(`pk.builder.kind.${i.kind}`)}</span>
                <span className="label-sm line-clamp-2 text-primary">{lang === "ar" && i.title_ar ? i.title_ar : i.title}</span>
              </span>
              <span className="label-sm shrink-0 tabular-nums text-primary" dir="ltr">{money(i.unit_cost)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="label-sm text-secondary">{t("fl.portal.emptyShort")}</p>
      )}
      {cost ? (
        <div className="space-y-1 rounded-sm bg-component-secondary p-3">
          <p className="label-sm flex justify-between text-primary"><span>{t("ag.costPerPerson")}</span><span className="tabular-nums" dir="ltr">{money(cost.per_person)}</span></p>
          <p className="label-sm flex justify-between text-primary"><span>{t("ag.costFixed")}</span><span className="tabular-nums" dir="ltr">{money(cost.fixed)}</span></p>
        </div>
      ) : null}
      <p className="label-sm flex justify-between text-secondary"><span>{t("fl.portal.wallet")}</span><span className="tabular-nums text-primary" dir="ltr">{money(wallet)}</span></p>
      {pkg?.items.length ? (
        <LocalizedClientLink href={reviewHref} className="label-md block rounded-sm bg-action px-4 py-2 text-center font-semibold text-action-on-primary hover:bg-action-hover" data-testid="review-package">
          {t("fl.portal.review")}
        </LocalizedClientLink>
      ) : null}
    </aside>
  )
}

const PlaneIcon = () => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="rtl:-scale-x-100">
    <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
  </svg>
)
const BoxIcon = () => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="m3 8 9 5 9-5" /><path d="M12 13v8" />
  </svg>
)
