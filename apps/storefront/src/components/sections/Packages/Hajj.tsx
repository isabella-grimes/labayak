import type { HajjDetails, HajjSeason, TripType } from "@/lib/data/packages"
import type { T } from "@/components/sections/Marketplace/shared"
import { fmtDay } from "./PackageCard"

/** "Umrah" or "Hajj 2027 · 1448" label for cards and lists. */
export function TripBadge({ type, year, hijri, t }: { type: TripType; year?: number | null; hijri?: number | null; t: T }) {
  const hajj = type === "hajj"
  return (
    <span
      className={`label-sm rounded-full px-2 py-0.5 font-semibold ${hajj ? "bg-warning-secondary text-warning" : "bg-action-secondary text-action"}`}
      data-testid="trip-badge"
    >
      {hajj ? (year && hijri ? t("pk.trip.hajjYear", { year, hijri }) : year ? `${t("pk.trip.hajj")} ${year}` : t("pk.trip.hajj")) : t("pk.trip.umrah")}
    </span>
  )
}

/** Hajj details on a package page: season, class, Mina camp, shifting. */
export function HajjFacts({ details, season, t, lang }: { details: HajjDetails | null; season: HajjSeason | null; t: T; lang: string }) {
  const d = details ?? {}
  const facts: [string, string][] = [
    ...(season ? ([[t("pk.hajj.days"), `${fmtDay(season.start, lang)} – ${fmtDay(season.end, lang)}`]] as [string, string][]) : []),
    ...(d.class ? ([[t("pk.hajj.class"), t(`pk.hajj.classes.${d.class}`)]] as [string, string][]) : []),
    ...(d.mina_camp ? ([[t("pk.hajj.minaCamp"), d.mina_camp]] as [string, string][]) : []),
    [t("pk.hajj.type"), d.shifting ? t("pk.hajj.shiftingNights", { n: d.nights_aziziyah ?? 0 }) : t("pk.hajj.nonShifting")],
  ]
  return (
    <section className="mt-6 rounded-sm border bg-component p-4" data-testid="hajj-facts">
      <h2 className="heading-sm text-primary">{t("pk.hajj.title")}</h2>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        {facts.map(([k, v]) => (
          <div key={k} className="rounded-sm bg-component-secondary p-3">
            <dt className="label-sm text-secondary">{k}</dt>
            <dd className="label-md font-semibold text-primary">{v}</dd>
          </div>
        ))}
      </dl>
      {season ? <p className="label-sm mt-3 text-secondary">{t("pk.hajj.moonNote", { arafah: fmtDay(season.arafah, lang) })}</p> : null}
    </section>
  )
}
