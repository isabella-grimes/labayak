import { Suspense } from "react"
import type { Metadata } from "next"
import { getT } from "@/i18n/server"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { listAgentPackages } from "@/lib/data/packages"
import { countryName } from "@/lib/countries"
import { money } from "@/components/sections/Marketplace/shared"
import { DeletePackageButton, UnpublishButton } from "@/components/sections/Packages/AgentRows"
import { TripBadge } from "@/components/sections/Packages/Hajj"

export const metadata: Metadata = { title: "My packages" }

const style: Record<string, string> = {
  draft: "bg-component-secondary text-secondary",
  submitted: "bg-component-secondary text-secondary",
  accepted: "bg-component-secondary text-secondary",
  rejected: "bg-component-secondary text-secondary",
  published: "bg-positive-secondary text-positive",
  unpublished: "bg-component-secondary text-secondary",
  closed: "bg-component-secondary text-secondary",
}

export default function MyPackagesPage() {
  return (
    <main className="container py-8">
      <Suspense fallback={<div className="h-96" />}>
        <Content />
      </Suspense>
    </main>
  )
}

async function Content() {
  const [{ t, lang }, r] = await Promise.all([getT(), listAgentPackages()])
  const day = (v: string | null) => (v ? new Date(v).toLocaleDateString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-GB") : "—")
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="heading-xl text-primary">{t("pk.mine.title")}</h1>
        <LocalizedClientLink href="/agent/package" className="label-md rounded-sm bg-action px-4 py-2 text-action-on-primary hover:bg-action-hover">
          {t("pk.mine.new")}
        </LocalizedClientLink>
      </div>
      {!r.ok ? (
        <p className="label-md rounded-sm bg-warning-secondary p-4 text-warning">{r.error === "auth" ? t("pk.add.signIn") : r.error}</p>
      ) : r.data.packages.length === 0 ? (
        <p className="label-md rounded-sm border p-6 text-secondary">{t("pk.mine.none")}</p>
      ) : (
        <ul className="space-y-3" data-testid="my-packages">
          {r.data.packages.map((p) => (
            <li key={p.id} className="rounded-sm border bg-component p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <TripBadge type={p.trip_type ?? "umrah"} year={p.hajj_year} t={t} />
                  <p className="heading-sm mt-1 text-primary">{(lang === "ar" && p.title_ar) || p.title || t("pk.mine.status.draft")}</p>
                  <p className="label-sm text-secondary">
                    {[p.origin_country ? [p.origin_city, countryName(p.origin_country, lang)].filter(Boolean).join(", ") : null, p.departure_date ? `${day(p.departure_date)} → ${day(p.return_date)}` : null].filter(Boolean).join(" · ")}
                  </p>
                  {p.seats_total ? <p className="label-sm text-secondary">{t("pk.mine.seats", { sold: p.seats_sold, total: p.seats_total })}</p> : null}
                  {p.status === "published" && p.cost_per_seat != null && p.price_per_person ? (
                    <p className="label-sm text-positive">{t("ag.profitLine", { amount: money(lang, Math.round((p.price_per_person - p.cost_per_seat) * 100) / 100) })}</p>
                  ) : null}
                </div>
                <div className="flex flex-col items-end gap-2 text-end">
                  <span className={`label-sm rounded-full px-3 py-1 ${style[p.status]}`}>{t(`pk.mine.status.${p.status}`)}</span>
                  {p.price_per_person ? <p className="label-md font-semibold tabular-nums text-primary" dir="ltr">{money(lang, p.price_per_person)}</p> : null}
                  {p.status === "published" ? <UnpublishButton id={p.id} /> : null}
                  {["draft", "unpublished", "rejected", "submitted", "accepted"].includes(p.status) ? (
                    <div className="flex gap-3">
                      <LocalizedClientLink href={p.status === "draft" ? "/agent/package" : `/agent/package?id=${p.id}`} className="label-md font-semibold text-action underline">
                        {t(p.status === "draft" ? "pk.mine.continue" : "pk.mine.edit")}
                      </LocalizedClientLink>
                      {p.seats_sold === 0 ? <DeletePackageButton id={p.id} /> : null}
                    </div>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
