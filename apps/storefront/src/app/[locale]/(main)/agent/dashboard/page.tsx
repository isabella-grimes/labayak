import { Suspense } from "react"
import type { Metadata } from "next"
import { getT } from "@/i18n/server"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { getAgentDashboard, getAgentPurchase, listAgentBookings, listAgentPurchases } from "@/lib/data/packages"
import { money } from "@/components/sections/Marketplace/shared"
import { PurchaseTransfer } from "@/components/sections/Packages/AgentRows"

export const metadata: Metadata = { title: "Dashboard" }

type Search = Promise<{ purchase?: string }>

export default function AgentDashboardPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="container py-8">
      <Suspense fallback={<div className="h-96" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

const tone: Record<string, string> = {
  pending: "bg-warning-secondary text-warning",
  paid: "bg-warning-secondary text-warning",
  confirmed: "bg-warning-secondary text-warning",
  assigned: "bg-component-secondary text-primary",
  in_progress: "bg-component-secondary text-primary",
  completed: "bg-positive-secondary text-positive",
  cancelled: "bg-component-secondary text-secondary",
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
    <div className="rounded-sm border bg-component p-4" data-testid={testid}>
      <p className="label-sm text-secondary">{label}</p>
      <p className="heading-md tabular-nums text-primary" dir="ltr">{value}</p>
      {sub ? <p className="label-sm text-secondary">{sub}</p> : null}
    </div>
  )
  const saleRows = sales.ok ? sales.data.bookings : []
  const purchaseRows = purchases.ok ? purchases.data.purchases : []
  const bank = fresh && fresh.ok ? fresh.data.bank_accounts : []

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="heading-xl text-primary">{t("ag.dashTitle")}</h1>
          <p className="label-md mt-1 max-w-3xl text-secondary">{t("ag.dashIntro")}</p>
        </div>
        <LocalizedClientLink href="/agent/package" className="label-md rounded-sm bg-action px-4 py-2 text-action-on-primary hover:bg-action-hover">{t("pk.mine.new")}</LocalizedClientLink>
      </div>

      {fresh && fresh.ok ? (
        <div className="mb-6 rounded-sm border border-positive bg-positive-secondary p-4" data-testid="purchase-done">
          <p className="label-md font-semibold text-primary">
            {fresh.data.purchase.payment_method === "wallet" ? t("ag.boughtWallet", { amount: money(lang, fresh.data.purchase.cost_total) }) : t("ag.boughtTransfer", { amount: money(lang, fresh.data.purchase.cost_total) })}
          </p>
          {bank.map((a) => (
            <p key={a.iban || a.account_number} className="label-md text-primary" dir="ltr">{[a.bank_name, a.account_name, a.iban && `IBAN ${a.iban}`, a.account_number].filter(Boolean).join(" · ")}</p>
          ))}
        </div>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stat(t("ag.wallet"), money(lang, d.wallet_balance), undefined, "stat-wallet")}
        {stat(t("ag.salesRevenue"), money(lang, d.sales.revenue), t("ag.salesCount", { n: d.sales.bookings, travellers: d.sales.travellers }))}
        {stat(t("ag.profitEarned"), money(lang, d.sales.profit), t("ag.profitToWallet"), "stat-profit")}
        {stat(t("ag.purchasesSpent"), money(lang, d.purchases.spent), t("ag.purchasesCount", { n: d.purchases.count, travellers: d.purchases.travellers }))}
      </section>
      <p className="label-sm mt-2 text-secondary">
        {t("ag.packagesLine", { live: d.packages.published, off: d.packages.unpublished, drafts: d.packages.draft, seats: d.packages.seats_sold })}{" "}
        <LocalizedClientLink href="/agent/packages" className="text-action underline">{t("pk.nav.myPackages")}</LocalizedClientLink>
      </p>

      {d.sales.by_month.length ? (
        <section className="mt-8">
          <h2 className="heading-md mb-3 text-primary">{t("ag.report")}</h2>
          <div className="overflow-x-auto rounded-sm border">
            <table className="w-full label-md" data-testid="sales-report">
              <thead className="bg-component-secondary text-secondary">
                <tr><th className="p-3 text-start">{t("ag.month")}</th><th className="p-3 text-end">{t("ag.travellers")}</th><th className="p-3 text-end">{t("ag.revenue")}</th><th className="p-3 text-end">{t("ag.profit")}</th></tr>
              </thead>
              <tbody>
                {d.sales.by_month.map((m) => (
                  <tr key={m.month} className="border-t">
                    <td className="p-3">{month(m.month)}</td>
                    <td className="p-3 text-end tabular-nums">{m.sales}</td>
                    <td className="p-3 text-end tabular-nums" dir="ltr">{money(lang, m.revenue)}</td>
                    <td className="p-3 text-end tabular-nums text-positive" dir="ltr">{money(lang, m.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="heading-md mb-1 text-primary">{t("ag.salesTitle")}</h2>
        <p className="label-sm mb-3 text-secondary">{t("ag.salesHelp")}</p>
        {!saleRows.length ? (
          <p className="label-md rounded-sm border p-6 text-secondary">{t("ag.noSales")}</p>
        ) : (
          <ul className="space-y-2" data-testid="sales">
            {saleRows.map((b) => (
              <li key={b.id} className="flex flex-wrap items-start justify-between gap-3 rounded-sm border bg-component p-4">
                <div className="min-w-0">
                  <p className="heading-sm text-primary">{b.package_title}</p>
                  <p className="label-md text-primary">{b.lead_name} · {t("pk.agentBookings.travellers", { n: b.travellers })} · <span dir="ltr">{money(lang, b.total, b.currency_code)}</span></p>
                  {b.payment_status === "confirmed" ? <p className="label-sm text-secondary" dir="ltr">{[b.phone, b.email].filter(Boolean).join(" · ")}</p> : null}
                  <p className="label-sm text-secondary">{day(b.created_at)}</p>
                </div>
                <div className="flex flex-col items-end gap-1 text-end">
                  <span className={`label-sm rounded-full px-3 py-1 ${tone[b.status] ?? tone.pending}`}>{t(`ag.saleStatus.${b.status === "cancelled" || b.payment_status === "confirmed" ? b.status : `pay_${b.payment_status}`}`)}</span>
                  {b.agency_profit != null ? (
                    <p className={`label-md font-semibold ${b.profit_credited ? "text-positive" : "text-secondary"}`} dir="ltr">
                      {t(b.profit_credited ? "ag.profitIn" : "ag.profitPending", { amount: money(lang, b.agency_profit) })}
                    </p>
                  ) : null}
                  {b.payment_status === "confirmed" ? (
                    <LocalizedClientLink href={`/agent/invoices/sale/${b.id}`} className="label-sm text-action underline" data-testid="sale-invoice">{t("ag.statement")}</LocalizedClientLink>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <h2 className="heading-md mb-1 text-primary">{t("ag.purchasesTitle")}</h2>
        <p className="label-sm mb-3 text-secondary">{t("ag.purchasesHelp")}</p>
        {!purchaseRows.length ? (
          <p className="label-md rounded-sm border p-6 text-secondary">{t("ag.noPurchases")}</p>
        ) : (
          <ul className="space-y-2" data-testid="purchases">
            {purchaseRows.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 rounded-sm border bg-component p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="heading-sm text-primary">{p.package_title}</p>
                    <p className="label-md text-primary">
                      {t("pk.agentBookings.travellers", { n: p.travellers })}{p.group_name ? ` · ${p.group_name}` : ""} · <span dir="ltr">{money(lang, p.cost_total, p.currency_code)}</span>
                    </p>
                    <p className="label-sm text-secondary">{t(p.payment_method === "wallet" ? "ag.payWallet" : "ag.payTransfer")} · {day(p.created_at)}</p>
                    {p.payment_status === "rejected" && p.admin_note ? <p className="label-sm text-negative">{t("ag.adminNote")}: {p.admin_note}</p> : null}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className={`label-sm rounded-full px-3 py-1 ${tone[p.status] ?? tone.pending}`}>
                      {t(`ag.purchaseStatus.${p.status === "pending" && p.payment_status !== "confirmed" ? `pay_${p.payment_status}` : p.status}`)}
                    </span>
                    {p.payment_status === "confirmed" ? (
                      <LocalizedClientLink href={`/agent/invoices/purchase/${p.id}`} className="label-sm text-action underline" data-testid="purchase-invoice">{t("ag.invoice")}</LocalizedClientLink>
                    ) : null}
                  </div>
                </div>
                {p.payment_method === "bank_transfer" && ["unpaid", "rejected"].includes(p.payment_status) && p.status !== "cancelled" ? (
                  <PurchaseTransfer id={p.id} canCancel />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
