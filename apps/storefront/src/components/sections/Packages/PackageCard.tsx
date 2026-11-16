import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { countryName } from "@/lib/countries"
import type { PublicPackage } from "@/lib/data/packages"
import { money, pick, type T } from "@/components/sections/Marketplace/shared"

export const fmtDay = (v: string | null, lang: string) =>
  v ? new Date(v).toLocaleDateString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"

export function PackageCard({ p, lang, t }: { p: PublicPackage; lang: string; t: T }) {
  const place = [p.origin_city, countryName(p.origin_country, lang)].filter(Boolean).join(", ")
  return (
    <article className="lift flex h-full min-w-0 flex-col rounded-sm border bg-component p-5" data-testid="package-card">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {p.featured ? <span className="label-sm rounded-full bg-action px-2 py-0.5 font-semibold text-action-on-primary">{t("pk.list.featured")}</span> : null}
        <span className="label-sm text-secondary">{p.origin_country ? t("pk.list.from", { place }) : t("pk.list.anywhere")}</span>
      </div>
      <h3 className="heading-sm text-primary">{pick(lang, p.title, p.title_ar)}</h3>
      {p.agency_name ? <p className="label-sm text-secondary">{t("pk.list.by", { agency: p.agency_name })}</p> : null}
      {p.package_type ? <p className="label-sm text-secondary">{p.package_type}</p> : null}
      <p className="label-md mt-2 text-primary">
        {p.travel_from
          ? t("pk.list.travelBetween", { from: fmtDay(p.travel_from, lang), until: fmtDay(p.travel_until ?? null, lang) })
          : `${fmtDay(p.departure_date, lang)} → ${fmtDay(p.return_date, lang)}`}
      </p>
      <p className="label-sm text-secondary">{t("pk.list.nights", { m: p.nights_makkah, d: p.nights_madinah })}</p>
      <ul className="label-sm mt-3 space-y-1 text-secondary">
        {p.includes.slice(0, 4).map((i, n) => (
          <li key={n} className="truncate">✓ {pick(lang, i.title, i.title_ar)}</li>
        ))}
        {p.includes.length > 4 ? <li>+ {p.includes.length - 4}</li> : null}
      </ul>
      <div className="mt-auto flex items-end justify-between gap-3 pt-4">
        <p className="text-primary">
          <span className="heading-md tabular-nums" dir="ltr">{money(lang, p.price_per_person, p.currency_code)}</span>
          <span className="label-sm block text-secondary">{t("pk.list.perPerson")} · {t("pk.list.seatsLeft", { n: p.seats_left })}</span>
        </p>
        <LocalizedClientLink href={`/packages/${p.id}`} className="label-md rounded-sm bg-action px-3 py-2 text-action-on-primary hover:bg-action-hover">
          {t("pk.list.view")}
        </LocalizedClientLink>
      </div>
    </article>
  )
}
