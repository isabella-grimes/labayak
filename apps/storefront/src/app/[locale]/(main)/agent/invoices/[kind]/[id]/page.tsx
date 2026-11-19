import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getT } from "@/i18n/server"
import { retrieveCustomer } from "@/lib/data/customer"
import { getAgentPurchase, listAgentBookings } from "@/lib/data/packages"
import { money } from "@/components/sections/Marketplace/shared"
import { PrintButton } from "@/components/sections/Packages/PrintButton"
import { IS_AGENTS_SITE } from "@/lib/site"

export const metadata: Metadata = { title: "Invoice" }

type Params = Promise<{ kind: string; id: string }>

/**
 * A printable invoice for a package the agency bought, or a statement for a
 * customer sale (what the customer paid, the departments' cost and the
 * agency's profit). "Download PDF" uses the browser's Save as PDF.
 */
export default function InvoicePage({ params }: { params: Params }) {
  if (!IS_AGENTS_SITE) notFound()
  return (
    <main className="container max-w-3xl py-8 print:max-w-none print:py-0">
      <Suspense fallback={<div className="h-96" />}>
        <Content params={params} />
      </Suspense>
    </main>
  )
}

async function Content({ params }: { params: Params }) {
  const { kind, id } = await params
  if (kind !== "purchase" && kind !== "sale") notFound()
  const [{ t, lang }, me] = await Promise.all([getT(), retrieveCustomer().catch(() => null)])
  const day = (v: string | null | undefined) => (v ? new Date(v).toLocaleDateString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-GB") : "—")
  const agency = me ? me.company_name || [me.first_name, me.last_name].filter(Boolean).join(" ") || me.email : ""
  const number = `${kind === "purchase" ? "LBK-P" : "LBK-S"}-${id.slice(-8).toUpperCase()}`

  let lines: { label: string; detail?: string; amount: number }[] = []
  let total = 0
  let date: string | null = null
  let heading = ""
  let extra: { label: string; value: string; strong?: boolean }[] = []

  if (kind === "purchase") {
    const r = await getAgentPurchase(id)
    if (!r.ok || r.data.purchase.payment_status !== "confirmed") notFound()
    const p = r.data.purchase
    heading = t("ag.invoice")
    date = p.paid_at ?? p.created_at
    lines = p.items.map((i) => {
      const perPerson = i.kind === "flight" || (i.kind === "service" && (i.pricing_unit ?? "per_person") === "per_person")
      return {
        label: (lang === "ar" && i.title_ar) || i.title,
        detail: perPerson ? `${money(lang, i.unit_cost)} × ${p.travellers}` : t("ag.fixed"),
        amount: Math.round((perPerson ? i.unit_cost * p.travellers : i.unit_cost) * 100) / 100,
      }
    })
    total = p.cost_total
    extra = [
      { label: t("ag.packageLabel"), value: p.package_title ?? "" },
      { label: t("ag.travellers"), value: String(p.travellers) },
      ...(p.group_name ? [{ label: t("ag.groupName"), value: p.group_name }] : []),
      { label: t("ag.paidBy"), value: t(p.payment_method === "wallet" ? "ag.payWallet" : "ag.payTransfer") },
    ]
  } else {
    const r = await listAgentBookings()
    const b = r.ok ? r.data.bookings.find((x) => x.id === id) : null
    if (!b || b.payment_status !== "confirmed") notFound()
    heading = t("ag.statement")
    date = b.confirmed_at ?? b.created_at
    lines = [{ label: b.package_title ?? "", detail: `${money(lang, b.price_per_person)} × ${b.travellers}`, amount: b.total }]
    total = b.total
    const cost = b.agency_profit != null ? Math.round((b.total - b.agency_profit) * 100) / 100 : null
    extra = [
      { label: t("ag.customer"), value: b.lead_name },
      { label: t("ag.travellers"), value: String(b.travellers) },
      ...(cost != null ? [{ label: t("ag.deptCost"), value: money(lang, cost) }] : []),
      ...(b.agency_profit != null ? [{ label: t("ag.profit"), value: money(lang, b.agency_profit), strong: true }] : []),
    ]
  }

  return (
    <article className="rounded-sm border bg-component p-8 print:border-0 print:p-0" data-testid="invoice">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-6">
        <div>
          <p className="heading-md tracking-widest text-primary" dir="ltr">LABAYAK <span className="font-normal">لبيك</span></p>
          <p className="label-sm text-secondary">{t("ag.poweredBy")}</p>
        </div>
        <div className="text-end">
          <h1 className="heading-lg text-primary">{heading}</h1>
          <p className="label-md text-primary" dir="ltr">{number}</p>
          <p className="label-sm text-secondary">{day(date)}</p>
        </div>
      </header>
      <section className="grid gap-4 border-b py-6 sm:grid-cols-2">
        <div>
          <p className="label-sm text-secondary">{t("ag.billedTo")}</p>
          <p className="label-md font-semibold text-primary">{agency}</p>
          <p className="label-sm text-secondary" dir="ltr">{me?.email}</p>
        </div>
        <dl className="space-y-1">
          {extra.map((e) => (
            <div key={e.label} className="flex justify-between gap-4 label-md">
              <dt className="text-secondary">{e.label}</dt>
              <dd className={e.strong ? "font-semibold text-positive" : "text-primary"} dir="auto">{e.value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <table className="my-6 w-full label-md">
        <thead className="text-secondary">
          <tr className="border-b"><th className="py-2 text-start">{t("ag.item")}</th><th className="py-2 text-end">{t("ag.amount")}</th></tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i} className="border-b">
              <td className="py-2">
                <p className="text-primary">{l.label}</p>
                {l.detail ? <p className="label-sm text-secondary" dir="ltr">{l.detail}</p> : null}
              </td>
              <td className="py-2 text-end tabular-nums" dir="ltr">{money(lang, l.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><td className="pt-4 font-semibold">{t(kind === "purchase" ? "ag.totalPaid" : "ag.customerPaid")}</td><td className="pt-4 text-end heading-sm tabular-nums" dir="ltr">{money(lang, total)}</td></tr>
        </tfoot>
      </table>
      <p className="label-sm text-secondary">{t("ag.invoiceNote")}</p>
      <div className="mt-6"><PrintButton /></div>
    </article>
  )
}
