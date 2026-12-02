import { Suspense } from "react"
import type { Metadata } from "next"
import { getT } from "@/i18n/server"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { getAgentDashboard, getAgentPurchase, listAgentBookings, listAgentPurchases } from "@/lib/data/packages"
import { money } from "@/components/sections/Marketplace/shared"
import { PageHead } from "@/components/sections/AgentWorkspace/List"

export const metadata: Metadata = { title: "Dashboard" }

type Search = Promise<{ purchase?: string }>

export default function AgentDashboardPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="container py-6">
      <Suspense fallback={<div className="h-96" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Content({ searchParams }: { searchParams: Search }) {
  const { purchase: justBought } = await searchParams
  const [{ t, lang }, dash, sales, purchases, fresh] = await Promise.all([
    getT(),
    getAgentDashboard(),
    listAgentBookings(),
    listAgentPurchases(),
    justBought ? getAgentPurchase(justBought) : Promise.resolve(null),
  ])
  if (!dash.ok) {
    return <p className="label-md rounded-sm bg-warning-secondary p-4 text-warning">{dash.error === "auth" ? t("pk.add.signIn") : dash.error}</p>
  }
  const d = dash.data
  const day = (v: string | null) => (v ? new Date(v).toLocaleDateString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-GB") : "—")
  const month = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-GB", { month: "long", year: "numeric" })
  const stat = (label: string, value: string, sub?: string, testid?: string) => (
    <div className="ag-card p-5" data-testid={testid}>
      <p className="label-sm text-secondary">{label}</p>
      <p className="mt-1 text-[26px] font-medium tabular-nums text-primary" dir="ltr">{value}</p>
      {sub ? <p className="label-sm text-secondary">{sub}</p> : null}
    </div>
  )
  const saleRows = sales.ok ? sales.data.bookings : []
  const purchaseRows = purchases.ok ? purchases.data.purchases : []
  const bank = fresh && fresh.ok ? fresh.data.bank_accounts : []

  const saleStage = (b: (typeof saleRows)[number]) =>
    b.status === "cancelled" ? "bad" : b.payment_status !== "confirmed" ? "wait" : "ok"
  const buyStage = (p: (typeof purchaseRows)[number]) =>
    p.status === "cancelled" ? "bad" : p.payment_status !== "confirmed" ? "wait" : "ok"

  return (
    <>
      <PageHead
        title={t("ws.dashTitle")}
        sub={t("ag.dashIntro")}
        testid="dash-title"
        actions={
          <LocalizedClientLink href="/agent/package" className="ag-btn-dark">
            <span aria-hidden="true">+</span> {t("pk.mine.new")}
          </LocalizedClientLink>
        }
      />

      {fresh && fresh.ok ? (
        <div className="mb-6 rounded-xl border border-positive bg-positive-secondary p-4" data-testid="purchase-done">
          <p className="label-md font-semibold text-primary">
            {fresh.data.purchase.payment_method === "wallet" ? t("ag.boughtWallet", { amount: money(lang, fresh.data.purchase.cost_total) }) : t("ag.boughtTransfer", { amount: money(lang, fresh.data.purchase.cost_total) })}
          </p>
          {bank.map((a) => (
            <p key={a.iban || a.account_number} className="label-md text-primary" dir="ltr">{[a.bank_name, a.account_name, a.iban && `IBAN ${a.iban}`, a.account_number].filter(Boolean).join(" · ")}</p>
          ))}
          {fresh.data.purchase.payment_method === "bank_transfer" ? (
            <LocalizedClientLink href="/agent/purchases?status=unpaid" className="label-md mt-2 inline-block font-semibold underline">{t("ws.sendTransfer")}</LocalizedClientLink>
          ) : null}
        </div>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stat(t("ag.wallet"), money(lang, d.wallet_balance), undefined, "stat-wallet")}
        {stat(t("ag.salesRevenue"), money(lang, d.sales.revenue), t("ag.salesCount", { n: d.sales.bookings, travellers: d.sales.travellers }))}
        {stat(t("ag.profitEarned"), money(lang, d.sales.profit), t("ag.profitToWallet"), "stat-profit")}
        {stat(t("ag.purchasesSpent"), money(lang, d.purchases.spent), t("ag.purchasesCount", { n: d.purchases.count, travellers: d.purchases.travellers }))}
      </section>
      <p className="label-sm mt-2 text-secondary">
        {t("ag.packagesLine", { live: d.packages.published, off: d.packages.unpublished, drafts: d.packages.draft, seats: d.packages.seats_sold })}{" "}
        <LocalizedClientLink href="/agent/packages" className="font-semibold text-primary underline">{t("pk.nav.myPackages")}</LocalizedClientLink>
      </p>

      {d.sales.by_month.length ? (
        <section className="ag-card mt-6 overflow-hidden">
          <h2 className="heading-sm border-b px-4 py-3 text-primary">{t("ag.report")}</h2>
          <div className="overflow-x-auto">
            <table className="ag-table" data-testid="sales-report">
              <thead>
                <tr><th scope="col">{t("ag.month")}</th><th scope="col" className="!text-end">{t("ag.travellers")}</th><th scope="col" className="!text-end">{t("ag.revenue")}</th><th scope="col" className="!text-end">{t("ag.profit")}</th></tr>
              </thead>
              <tbody>
                {d.sales.by_month.map((m) => (
                  <tr key={m.month}>
                    <td>{month(m.month)}</td>
                    <td className="text-end tabular-nums">{m.sales}</td>
                    <td className="text-end tabular-nums" dir="ltr">{money(lang, m.revenue)}</td>
                    <td className="text-end tabular-nums text-positive" dir="ltr">{money(lang, m.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section className="ag-card overflow-hidden" data-testid="sales">
          <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
            <h2 className="heading-sm text-primary">{t("ws.recentBookings")}</h2>
            <LocalizedClientLink href="/agent/bookings" className="ag-btn-soft !h-8 !text-[13px]">{t("ws.viewAll")}</LocalizedClientLink>
          </div>
          {!saleRows.length ? (
            <p className="label-md px-4 py-8 text-center text-secondary">{t("ag.noSales")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="ag-table">
                <tbody>
                  {saleRows.slice(0, 5).map((b) => (
                    <tr key={b.id}>
                      <td className="min-w-[10rem]"><span className="font-medium">{b.lead_name}</span><span className="block text-[12px] text-secondary">{b.package_title}</span></td>
                      <td><span className={`ag-status ${saleStage(b)}`}>{t(`ag.saleStatus.${b.status === "cancelled" || b.payment_status === "confirmed" ? b.status : `pay_${b.payment_status}`}`)}</span></td>
                      <td className="whitespace-nowrap text-end font-semibold tabular-nums" dir="ltr">{money(lang, b.total, b.currency_code)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="ag-card overflow-hidden" data-testid="purchases">
          <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
            <h2 className="heading-sm text-primary">{t("ws.recentPurchases")}</h2>
            <LocalizedClientLink href="/agent/purchases" className="ag-btn-soft !h-8 !text-[13px]">{t("ws.viewAll")}</LocalizedClientLink>
          </div>
          {!purchaseRows.length ? (
            <p className="label-md px-4 py-8 text-center text-secondary">{t("ag.noPurchases")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="ag-table">
                <tbody>
                  {purchaseRows.slice(0, 5).map((p) => (
                    <tr key={p.id}>
                      <td className="min-w-[10rem]"><span className="font-medium">{p.package_title}</span><span className="block text-[12px] text-secondary">{t("ws.travellers", { n: p.travellers })} · {day(p.created_at)}</span></td>
                      <td><span className={`ag-status ${buyStage(p)}`}>{t(`ag.purchaseStatus.${p.status === "pending" && p.payment_status !== "confirmed" ? `pay_${p.payment_status}` : p.status}`)}</span></td>
                      <td className="whitespace-nowrap text-end font-semibold tabular-nums" dir="ltr">{money(lang, p.cost_total, p.currency_code)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  )
}
