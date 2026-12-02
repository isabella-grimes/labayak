import { Suspense } from "react"
import type { Metadata } from "next"
import { getT } from "@/i18n/server"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { listAgentBookings, type AgentSale } from "@/lib/data/packages"
import { money } from "@/components/sections/Marketplace/shared"
import { Empty, ListSearch, Pager, PageHead, StatusChips, matches, paginate, readList, type ListParams } from "@/components/sections/AgentWorkspace/List"

export const metadata: Metadata = { title: "Customer bookings" }

type Search = Promise<ListParams>

/** Which chip a sale belongs to. */
function stage(b: AgentSale) {
  if (b.status === "cancelled") return "cancelled"
  if (b.payment_status !== "confirmed") return "unpaid"
  if (b.status === "completed") return "completed"
  if (["assigned", "in_progress", "documents", "with_provider"].includes(b.status)) return "teams"
  return "paid"
}
const tone: Record<string, string> = { unpaid: "wait", paid: "ok", teams: "ok", completed: "ok", cancelled: "bad" }

export default function CustomerBookingsPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="container py-6">
      <Suspense fallback={<div className="h-96" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Content({ searchParams }: { searchParams: Search }) {
  const [{ t, lang }, r, sp] = await Promise.all([getT(), listAgentBookings(), searchParams])
  const cur = readList(sp)
  const base = "/agent/bookings"
  const all = r.ok ? r.data.bookings : []
  const searched = all.filter((b) => matches(cur.q, b.id, b.lead_name, b.package_title, b.email, b.phone, b.nationality))
  const ids = ["all", "unpaid", "paid", "teams", "completed", "cancelled"]
  const chips = ids.map((id) => ({
    id,
    label: id === "all" ? t("ws.all") : t(`ws.chip.${id}`),
    count: id === "all" ? searched.length : searched.filter((b) => stage(b) === id).length,
  }))
  const list = cur.status === "all" ? searched : searched.filter((b) => stage(b) === cur.status)
  const pg = paginate(list, cur.page, cur.per)
  const day = (v: string) =>
    new Date(v).toLocaleString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Riyadh" })
  const status = (b: AgentSale) => t(`ag.saleStatus.${b.status === "cancelled" || b.payment_status === "confirmed" ? b.status : `pay_${b.payment_status}`}`)

  return (
    <>
      <PageHead
        title={t("ws.bookingsTitle")}
        sub={t("ws.bookingsSub")}
        testid="bookings-title"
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
              <Empty text={all.length ? t("ws.nothingFound") : t("ag.noSales")} />
            ) : (
              <div className="overflow-x-auto">
                <table className="ag-table" data-testid="bookings-table">
                  <thead>
                    <tr>
                      <th scope="col">{t("ws.reference")}</th>
                      <th scope="col">{t("ws.status")}</th>
                      <th scope="col">{t("ws.pax")}</th>
                      <th scope="col">{t("ws.package")}</th>
                      <th scope="col">{t("ws.created")}</th>
                      <th scope="col" className="!text-end">{t("ws.amount")}</th>
                      <th scope="col" className="!text-end">{t("ws.profit")}</th>
                      <th scope="col"><span className="sr-only">{t("ws.actions")}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pg.rows.map((b) => (
                      <tr key={b.id} data-testid="booking-row">
                        <td className="whitespace-nowrap">
                          <span className="ag-ref" dir="ltr">#{b.id.slice(-8).toUpperCase()}</span>
                        </td>
                        <td><span className={`ag-status ${tone[stage(b)]}`}>{status(b)}</span></td>
                        <td className="min-w-[10rem]">
                          <span className="font-medium underline underline-offset-4">{b.lead_name}</span>
                          <span className="block text-[12px] text-secondary">{t("ws.travellers", { n: b.travellers })}</span>
                        </td>
                        <td className="min-w-[12rem]">{b.package_title ?? "—"}</td>
                        <td className="whitespace-nowrap">{day(b.created_at)}</td>
                        <td className="whitespace-nowrap text-end font-semibold tabular-nums" dir="ltr">{money(lang, b.total, b.currency_code)}</td>
                        <td className={`whitespace-nowrap text-end tabular-nums ${b.profit_credited ? "text-positive" : "text-secondary"}`} dir="ltr">
                          {b.agency_profit != null ? money(lang, b.agency_profit, b.currency_code) : "—"}
                        </td>
                        <td className="whitespace-nowrap text-end">
                          {b.payment_status === "confirmed" ? (
                            <LocalizedClientLink href={`/agent/invoices/sale/${b.id}`} className="label-sm font-semibold underline" data-testid="sale-invoice">
                              {t("ws.statement")}
                            </LocalizedClientLink>
                          ) : null}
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
