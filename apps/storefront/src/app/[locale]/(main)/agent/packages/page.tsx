import { Suspense } from "react"
import type { Metadata } from "next"
import { getT } from "@/i18n/server"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { listAgentPackages, type AgentPackage } from "@/lib/data/packages"
import { countryName } from "@/lib/countries"
import { money } from "@/components/sections/Marketplace/shared"
import { DeletePackageButton, UnpublishButton } from "@/components/sections/Packages/AgentRows"
import { TripBadge } from "@/components/sections/Packages/Hajj"
import { Empty, ListSearch, Pager, PageHead, StatusChips, matches, paginate, readList, type ListParams } from "@/components/sections/AgentWorkspace/List"

export const metadata: Metadata = { title: "My packages" }

type Search = Promise<ListParams>

const chipOf = (s: AgentPackage["status"]) => (s === "submitted" || s === "accepted" ? "review" : s)
const tone: Record<string, string> = { published: "ok", draft: "wait", review: "warn", unpublished: "wait", rejected: "bad", closed: "wait" }

export default function MyPackagesPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="container py-6">
      <Suspense fallback={<div className="h-96" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Content({ searchParams }: { searchParams: Search }) {
  const [{ t, lang }, r, sp] = await Promise.all([getT(), listAgentPackages(), searchParams])
  const cur = readList(sp)
  const base = "/agent/packages"
  const all = r.ok ? r.data.packages : []
  const title = (p: AgentPackage) => (lang === "ar" && p.title_ar) || p.title || t("pk.mine.status.draft")
  const searched = all.filter((p) => matches(cur.q, p.id, p.title, p.title_ar, p.origin_city, p.origin_country ? countryName(p.origin_country, lang) : null))
  const ids = ["all", "published", "draft", "review", "unpublished", "rejected", "closed"]
  const chips = ids
    .map((id) => ({
      id,
      label: id === "all" ? t("ws.all") : t(`ws.chip.${id}`),
      count: id === "all" ? searched.length : searched.filter((p) => chipOf(p.status) === id).length,
    }))
    .filter((c) => c.id === "all" || c.count > 0 || c.id === cur.status)
  const list = cur.status === "all" ? searched : searched.filter((p) => chipOf(p.status) === cur.status)
  const pg = paginate(list, cur.page, cur.per)
  const day = (v: string | null) => (v ? new Date(v).toLocaleDateString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—")

  return (
    <>
      <PageHead
        title={t("ws.packagesTitle")}
        sub={t("ws.packagesSub")}
        testid="packages-title"
        actions={
          <LocalizedClientLink href="/agent/package" className="ag-btn-dark">
            <span aria-hidden="true">+</span> {t("pk.mine.new")}
          </LocalizedClientLink>
        }
      />
      {!r.ok ? (
        <p className="label-md rounded-lg bg-warning-secondary p-4 text-warning">{r.error === "auth" ? t("pk.add.signIn") : r.error}</p>
      ) : (
        <>
          <div className="ag-card overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
              <StatusChips base={base} cur={cur} chips={chips} label={t("ws.status")} />
              <ListSearch base={base} cur={cur} placeholder={t("ws.searchIn")} clearLabel={t("ws.clearSearch")} />
            </div>
            {pg.rows.length === 0 ? (
              <Empty text={all.length ? t("ws.nothingFound") : t("pk.mine.none")} />
            ) : (
              <div className="overflow-x-auto">
                <table className="ag-table" data-testid="my-packages">
                  <thead>
                    <tr>
                      <th scope="col">{t("ws.package")}</th>
                      <th scope="col">{t("ws.status")}</th>
                      <th scope="col">{t("ws.origin")}</th>
                      <th scope="col">{t("ws.dates")}</th>
                      <th scope="col">{t("ws.seats")}</th>
                      <th scope="col" className="!text-end">{t("ws.price")}</th>
                      <th scope="col" className="!text-end">{t("ws.profit")}</th>
                      <th scope="col"><span className="sr-only">{t("ws.actions")}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pg.rows.map((p) => (
                      <tr key={p.id} data-testid="package-row">
                        <td className="min-w-[14rem]">
                          <TripBadge type={p.trip_type ?? "umrah"} year={p.hajj_year} t={t} />
                          <span className="mt-1 block font-semibold">{title(p)}</span>
                        </td>
                        <td><span className={`ag-status ${tone[chipOf(p.status)] ?? "wait"}`}>{t(`pk.mine.status.${p.status}`)}</span></td>
                        <td className="whitespace-nowrap">{p.origin_country ? [p.origin_city, countryName(p.origin_country, lang)].filter(Boolean).join(", ") : "—"}</td>
                        <td className="whitespace-nowrap">{p.departure_date ? `${day(p.departure_date)} → ${day(p.return_date)}` : "—"}</td>
                        <td className="whitespace-nowrap tabular-nums">{p.seats_total ? `${p.seats_sold} / ${p.seats_total}` : "—"}</td>
                        <td className="whitespace-nowrap text-end font-semibold tabular-nums" dir="ltr">{p.price_per_person ? money(lang, p.price_per_person) : "—"}</td>
                        <td className="whitespace-nowrap text-end tabular-nums text-positive" dir="ltr">
                          {p.status === "published" && p.cost_per_seat != null && p.price_per_person ? money(lang, Math.round((p.price_per_person - p.cost_per_seat) * 100) / 100) : "—"}
                        </td>
                        <td className="whitespace-nowrap">
                          <div className="flex items-center justify-end gap-3">
                            {p.status === "published" ? <UnpublishButton id={p.id} /> : null}
                            {["draft", "unpublished", "rejected", "submitted", "accepted"].includes(p.status) ? (
                              <LocalizedClientLink href={p.status === "draft" ? "/agent/package" : `/agent/package?id=${p.id}`} className="label-md font-semibold underline">
                                {t(p.status === "draft" ? "pk.mine.continue" : "pk.mine.edit")}
                              </LocalizedClientLink>
                            ) : null}
                            {["draft", "unpublished", "rejected", "submitted", "accepted"].includes(p.status) && p.seats_sold === 0 ? <DeletePackageButton id={p.id} /> : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <Pager base={base} cur={cur} page={pg.page} pages={pg.pages} from={pg.from} to={pg.to} total={list.length} t={t} />
        </>
      )}
    </>
  )
}
