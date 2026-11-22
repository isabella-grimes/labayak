import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { getT } from "@/i18n/server"
import { getMarketplaceStats, listMarketplaceServices, listServiceTypes } from "@/lib/data/marketplace"
import { IS_AGENTS_SITE } from "@/lib/site"
import { listPackages } from "@/lib/data/packages"
import { PackageCard } from "@/components/sections/Packages/PackageCard"
import { pick, ServiceCard, ServiceIcon } from "./shared"
import { GoldBand, HeroArches } from "./KiswaSections"

const primaryBtn = "rounded-sm bg-action px-6 py-3 label-md font-semibold text-action-on-primary hover:bg-action-hover"
const secondaryBtn = "rounded-sm border bg-component px-6 py-3 label-md font-semibold text-primary hover:bg-component-hover"

/** Hero: headline, the main actions and the family photographs in arches, then the gold band. */
export async function MarketplaceHero() {
  const { t } = await getT()
  const k = IS_AGENTS_SITE ? "B2b" : "B2c"
  return (
    <>
    <section className="labayak-hero w-full" data-testid="marketplace-hero">
      <div className="container grid items-center gap-10 py-12 md:py-16 lg:grid-cols-2 lg:gap-6 lg:py-20">
        <div className="relative z-10">
        <p lang="ar" className="heading-sm text-gold mb-3">{t("mp.home.talbiyah")}</p>
        <p className="label-md mb-4 w-fit rounded-full bg-action-secondary px-3 py-1 font-semibold text-action">
          {t(`mp.hero.eyebrow${k}`)}
        </p>
        <h1 className="display-sm max-w-3xl text-primary">{t(`mp.hero.title${k}`)}</h1>
        <p className="text-lg mt-5 max-w-2xl text-secondary">{t(`mp.hero.text${k}`)}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {IS_AGENTS_SITE ? (
            <>
              <LocalizedClientLink href="/flights" className={primaryBtn} data-testid="hero-flights">{t("pk.builder.addFlights")}</LocalizedClientLink>
              <LocalizedClientLink href="/hotels" className={secondaryBtn}>{t("pk.builder.addHotels")}</LocalizedClientLink>
              <LocalizedClientLink href="/marketplace" className={secondaryBtn}>{t("pk.builder.addServices")}</LocalizedClientLink>
              <LocalizedClientLink href="/agent/package" className={secondaryBtn}>{t("pk.nav.builder")}</LocalizedClientLink>
            </>
          ) : (
            <>
              <LocalizedClientLink href="/packages?type=umrah" className={primaryBtn} data-testid="hero-explore">{t("pk.trip.umrahPackages")}</LocalizedClientLink>
              <LocalizedClientLink href="/packages?type=hajj" className={secondaryBtn} data-testid="hero-hajj">{t("pk.trip.hajjPackages")}</LocalizedClientLink>
              <LocalizedClientLink href="/request-quotation" className={secondaryBtn} data-testid="hero-quote">{t("mp.hero.quote")}</LocalizedClientLink>
            </>
          )}
        </div>
        </div>
        <HeroArches />
      </div>
    </section>
    <GoldBand />
    </>
  )
}

/** Live counts from the backend. Hidden entirely if the backend can't be reached. */
export async function StatsBar() {
  const [{ t, lang }, stats] = await Promise.all([getT(), getMarketplaceStats()])
  if (!stats) return null
  const fmt = (n: number) => new Intl.NumberFormat(lang === "ar" ? "ar-SA" : "en").format(n)
  const tiles = [
    [stats.providers, t("mp.stats.providers")],
    [stats.services, t("mp.stats.services")],
    [stats.service_types, t("mp.stats.types")],
    [stats.agencies, t("mp.stats.agencies")],
  ] as const
  return (
    <section className="container" data-testid="marketplace-stats">
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([value, label]) => (
          <div key={label} className="rounded-sm border bg-component p-5 text-center">
            <dd className="heading-xl text-action">{fmt(value)}</dd>
            <dt className="label-md mt-1 text-secondary">{label}</dt>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** Service categories, managed by the admin (Service Types). */
export async function ServicesGrid() {
  const [{ t, lang }, types] = await Promise.all([getT(), listServiceTypes()])
  if (!types.length) return null
  return (
    <section id="services" className="container scroll-mt-24" data-testid="marketplace-services">
      <h2 className="heading-lg text-primary">{t("mp.services.title")}</h2>
      <p className="label-md mb-6 mt-1 text-secondary">{t("mp.services.subtitle")}</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {types.map((type) => (
          <LocalizedClientLink
            key={type.id}
            href={type.handle === "hotel" && IS_AGENTS_SITE ? "/hotels" : `/marketplace?type=${type.handle}`}
            className="lift reveal flex flex-col gap-3 rounded-sm border bg-component p-5 hover:bg-component-hover"
            data-testid={`service-type-${type.handle}`}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-action-secondary text-action">
              <ServiceIcon handle={type.handle} />
            </span>
            <span className="heading-sm text-primary">{pick(lang, type.name, type.name_ar)}</span>
            <span className="label-sm line-clamp-2 text-secondary">{pick(lang, type.description, type.description_ar)}</span>
          </LocalizedClientLink>
        ))}
      </div>
    </section>
  )
}

export async function HowItWorks() {
  const { t } = await getT()
  const steps = [
    [t("mp.how.s1Title"), t("mp.how.s1Text")],
    [t("mp.how.s2Title"), t("mp.how.s2Text")],
    [t("mp.how.s3Title"), t(IS_AGENTS_SITE ? "mp.how.s3TextB2b" : "mp.how.s3TextB2c")],
  ]
  return (
    <section className="container" data-testid="marketplace-how">
      <h2 className="heading-lg mb-6 text-primary">{t("mp.how.title")}</h2>
      <ol className="grid gap-3 md:grid-cols-3">
        {steps.map(([title, text], i) => (
          <li key={title} className="reveal rounded-sm bg-component-secondary p-6">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-action label-md font-semibold text-action-on-primary">
              {i + 1}
            </span>
            <h3 className="heading-sm mt-4 text-primary">{title}</h3>
            <p className="label-md mt-1 text-secondary">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** A few approved services, straight from the marketplace feed. */
export async function MarketplacePreview() {
  const [{ t, lang }, { services }, types] = await Promise.all([
    getT(),
    listMarketplaceServices({ limit: 6 }),
    listServiceTypes(),
  ])
  const typeName = new Map(types.map((x) => [x.handle, pick(lang, x.name, x.name_ar)]))
  return (
    <section className="container" data-testid="marketplace-preview">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="heading-lg text-primary">{t("mp.preview.title")}</h2>
          <p className="label-md mt-1 text-secondary">{t("mp.preview.subtitle")}</p>
        </div>
        <LocalizedClientLink href="/marketplace" className="label-md font-semibold text-action underline">
          {t("mp.preview.viewAll")}
        </LocalizedClientLink>
      </div>
      {services.length ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <div key={s.id} className="reveal min-w-0">
              <ServiceCard s={s} lang={lang} t={t} typeName={typeName.get(s.type)} />
            </div>
          ))}
        </div>
      ) : (
        <p className="label-md rounded-sm border p-6 text-secondary">{t("mp.preview.empty")}</p>
      )}
    </section>
  )
}

/** Customer site: featured (then cheapest) published packages. */
export async function FeaturedPackages() {
  if (IS_AGENTS_SITE) return null
  const [{ t, lang }, { packages }] = await Promise.all([getT(), listPackages({ sort: "featured" })])
  if (!packages.length) return null
  return (
    <section className="container" data-testid="featured-packages">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <h2 className="heading-lg text-primary">{t("pk.list.featuredTitle")}</h2>
        <LocalizedClientLink href="/packages" className="label-md font-semibold text-action underline">{t("pk.list.viewAll")}</LocalizedClientLink>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {packages.slice(0, 6).map((p) => (
          <div key={p.id} className="reveal min-w-0"><PackageCard p={p} lang={lang} t={t} /></div>
        ))}
      </div>
    </section>
  )
}

/** Customer site: the way into Hajj packages and Hajj quotes. */
export async function HajjBand() {
  if (IS_AGENTS_SITE) return null
  const [{ t, lang }, { packages, types }] = await Promise.all([getT(), listPackages({ type: "hajj", sort: "date" })])
  return (
    <section className="container" data-testid="hajj-band">
      <div className="rounded-sm border bg-component-secondary p-6 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="label-md mb-2 w-fit rounded-full bg-warning-secondary px-3 py-1 font-semibold text-warning">{t("pk.trip.hajj")}</p>
            <h2 className="heading-lg text-primary">{t("pk.hajj.homeTitle")}</h2>
            <p className="label-md mt-2 text-secondary">{t("pk.hajj.homeText")}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <LocalizedClientLink href="/packages?type=hajj" className={primaryBtn}>{t("pk.hajj.seeAll", { n: types?.hajj ?? 0 })}</LocalizedClientLink>
            <LocalizedClientLink href="/request-quotation?trip=hajj" className={secondaryBtn} data-testid="hajj-quote">{t("pk.hajj.quote")}</LocalizedClientLink>
          </div>
        </div>
        {packages.length ? (
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {packages.slice(0, 3).map((p) => (
              <div key={p.id} className="reveal min-w-0"><PackageCard p={p} lang={lang} t={t} /></div>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}

export async function ClosingCta() {
  const { t } = await getT()
  return (
    <section className="container pb-8" data-testid="marketplace-cta">
      <div className="labayak-hero rounded-sm border p-8 text-center md:p-12">
        <h2 className="heading-lg text-primary">{t("mp.cta.title")}</h2>
        <p className="label-md mx-auto mt-2 max-w-xl text-secondary">{t("mp.cta.text")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {!IS_AGENTS_SITE && (
            <LocalizedClientLink href="/register" className={primaryBtn}>
              {t("mp.cta.create")}
            </LocalizedClientLink>
          )}
          <LocalizedClientLink href={IS_AGENTS_SITE ? "/marketplace" : "/packages"} className={secondaryBtn}>
            {IS_AGENTS_SITE ? t("mp.hero.explore") : t("pk.list.viewAll")}
          </LocalizedClientLink>
        </div>
      </div>
    </section>
  )
}

