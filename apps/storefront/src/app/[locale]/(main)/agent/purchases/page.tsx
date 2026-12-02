import { Fragment, Suspense } from "react"
import type { Metadata } from "next"
import { getT } from "@/i18n/server"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { listAgentPurchases, type AgentPurchase } from "@/lib/data/packages"
import { money } from "@/components/sections/Marketplace/shared"
import { PurchaseTransfer } from "@/components/sections/Packages/AgentRows"
import { Empty, ListSearch, Pager, PageHead, StatusChips, matches, paginate, readList, type ListParams } from "@/components/sections/AgentWorkspace/List"

export const metadata: Metadata = { title: "Package purchases" }

type Search = Promise<ListParams>

function stage(p: AgentPurchase) {
  if (p.status === "cancelled") return "cancelled"
  if (p.payment_status !== "confirmed") return "unpaid"
  if (p.status === "completed") return "completed"
  if (p.status === "assigned" || p.status === "in_progress") return "teams"
  return "paid"
}
const tone: Record<string, string> = { unpaid: "wait", paid: "ok", teams: "ok", completed: "ok", cancelled: "bad" }

export default function PurchasesPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="container py-6">
      <Suspense fallback={<div className="h-96" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Content({ searchParams }: { searchParams: Search }) {
  const [{ t, lang }, r, sp] = await Promise.all([getT(), listAgentPurchases(), searchParams])
  const cur = readList(sp)
  const base = "/agent/purchases"
  const all = r.ok ? r.data.purchases : []
  const searched = all.filter((p) => matches(cur.q, p.id, p.package_title, p.group_name, p.payment_reference, p.bank_name))
  const ids = ["all", "unpaid", "paid", "teams", "completed", "cancelled"]
  const chips = ids.map((id) => ({
    id,
    label: id === "all" ? t("ws.all") : t(`ws.chip.${id}`),
    count: id === "all" ? searched.length : searched.filter((p) => stage(p) === id).length,
  }))
  const list = cur.status === "all" ? searched : searched.filter((p) => stage(p) === cur.status)
  const pg = paginate(list, cur.page, cur.per)
  const day = (v: string | null) =>
    v ? new Date(v).toLocaleDateString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"
  const status = (p: AgentPurchase) => t(`ag.purchaseStatus.${p.status === "pending" && p.payment_status !== "confirmed" ? `pay_${p.payment_status}` : p.status}`)
  const needsTransfer = (p: AgentPurchase) => p.payment_method === "bank_transfer" && ["unpaid", "rejected"].includes(p.payment_status) && p.status !== "cancelled"

  return (
    <>
      <PageHead
        title={t("ws.purchasesTitle")}
        sub={t("ws.purchasesSub")}
        testid="purchases-title"
        actions={
          <LocalizedClientLink href="/agent/packages" className="ag-btn-dark">
            {t("pk.nav.myPackages")}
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
              <Empty text={all.length ? t("ws.nothingFound") : t("ag.noPurchases")} />
            ) : (
              <div className="overflow-x-auto">
                <table className="ag-table" data-testid="purchases-table">
                  <thead>
                    <tr>
                      <th scope="col">{t("ws.reference")}</th>
                      <th scope="col">{t("ws.status")}</th>
                      <th scope="col">{t("ws.package")}</th>
                      <th scope="col">{t("ws.pax")}</th>
                      <th scope="col">{t("ws.dates")}</th>
                      <th scope="col">{t("ws.payment")}</th>
                      <th scope="col" className="!text-end">{t("ws.amount")}</th>
                      <th scope="col"><span className="sr-only">{t("ws.actions")}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pg.rows.map((p) => (
                      <Fragment key={p.id}>
                        <tr data-testid="purchase-row">
                          <td className="whitespace-nowrap"><span className="ag-ref" dir="ltr">#{p.id.slice(-8).toUpperCase()}</span></td>
                          <td><span className={`ag-status ${tone[stage(p)]}`}>{status(p)}</span></td>
                          <td className="min-w-[12rem]">{p.package_title ?? "—"}</td>
                          <td className="min-w-[9rem]">
                            {p.group_name ? <span className="font-medium underline underline-offset-4">{p.group_name}</span> : null}
                            <span className="block text-[12px] text-secondary">{t("ws.travellers", { n: p.travellers })}</span>
                          </td>
                          <td className="whitespace-nowrap">{p.departure_date ? `${day(p.departure_date)} → ${day(p.return_date)}` : day(p.created_at)}</td>
                          <td className="whitespace-nowrap">{t(p.payment_method === "wallet" ? "ag.payWallet" : "ag.payTransfer")}</td>
                          <td className="whitespace-nowrap text-end font-semibold tabular-nums" dir="ltr">{money(lang, p.cost_total, p.currency_code)}</td>
                          <td className="whitespace-nowrap text-end">
                            {p.payment_status === "confirmed" ? (
                              <LocalizedClientLink href={`/agent/invoices/purchase/${p.id}`} className="label-sm font-semibold underline" data-testid="purchase-invoice">
                                {t("ws.invoice")}
                              </LocalizedClientLink>
                            ) : null}
                          </td>
                        </tr>
                        {needsTransfer(p) || (p.payment_status === "rejected" && p.admin_note) ? (
                          <tr>
                            <td colSpan={8} className="!pt-0">
                              {p.payment_status === "rejected" && p.admin_note ? <p className="label-sm mb-2 text-negative">{t("ag.adminNote")}: {p.admin_note}</p> : null}
                              {needsTransfer(p) ? <PurchaseTransfer id={p.id} canCancel /> : null}
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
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
