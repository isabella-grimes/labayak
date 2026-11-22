"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useI18n } from "@/i18n/I18nProvider"
import { Button } from "@/components/atoms/Button/Button"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { COUNTRIES } from "@/lib/countries"
import { purchasePackage, updateAgentPackage, type AgentPackage } from "@/lib/data/packages"

const d = (v: string | null) => (v ? v.slice(0, 10) : "")
const r2 = (n: number) => Math.round(n * 100) / 100

/**
 * The agency's package: items from the departments and GraceLink Travel
 * flights and hotels, then one of two things (or both):
 *   - buy it for its own group, paid from the wallet or by bank transfer
 *   - publish it to the customer site at its own price; the profit on every
 *     seat sold goes to its wallet
 */
export function PackageBuilder({ pkg, walletBalance }: { pkg: AgentPackage; walletBalance: number }) {
  const { t, lang, formatMoney } = useI18n()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [f, setF] = useState({
    title: pkg.title ?? "",
    title_ar: pkg.title_ar ?? "",
    description: pkg.description ?? "",
    description_ar: pkg.description_ar ?? "",
    origin_country: pkg.origin_country ?? "",
    origin_city: pkg.origin_city ?? "",
    departure_date: d(pkg.departure_date),
    return_date: d(pkg.return_date),
    nights_makkah: String(pkg.nights_makkah ?? 0),
    nights_madinah: String(pkg.nights_madinah ?? 0),
    price_per_person: pkg.price_per_person == null ? "" : String(pkg.price_per_person),
    seats_total: pkg.seats_total ? String(pkg.seats_total) : "",
    trip_type: (pkg.trip_type ?? "umrah") as "umrah" | "hajj",
    hajj_class: pkg.hajj_details?.class ?? "standard",
    mina_camp: pkg.hajj_details?.mina_camp ?? "",
    shifting: pkg.hajj_details?.shifting ? "yes" : "no",
    nights_aziziyah: String(pkg.hajj_details?.nights_aziziyah ?? 0),
  })
  const [buy, setBuy] = useState({ travellers: "", group_name: "", payment_method: "wallet" as "wallet" | "bank_transfer" })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })
  const input = "w-full rounded-sm border bg-component px-3 py-2 label-md"
  const today = new Date().toISOString().slice(0, 10)

  const cost = pkg.cost ?? { per_person: pkg.cost_reference, fixed: 0 }
  const seats = Number(f.seats_total) || 0
  const seatCost = seats > 0 ? r2(cost.per_person + cost.fixed / seats) : null
  const price = Number(f.price_per_person) || 0
  const profitPerSeat = seatCost != null && price > 0 ? r2(price - seatCost) : null
  const travellers = Number(buy.travellers) || 0
  const buyTotal = travellers > 0 ? r2(cost.per_person * travellers + cost.fixed) : null

  const body = () => {
    const b: Record<string, unknown> = {
      title_ar: f.title_ar || null,
      description: f.description || null,
      description_ar: f.description_ar || null,
      origin_city: f.origin_city || null,
      departure_date: f.departure_date || null,
      return_date: f.return_date || null,
      nights_makkah: Number(f.nights_makkah) || 0,
      nights_madinah: Number(f.nights_madinah) || 0,
      trip_type: f.trip_type,
    }
    if (f.trip_type === "hajj") {
      b.hajj_details = {
        class: f.hajj_class,
        mina_camp: f.mina_camp.trim() || null,
        shifting: f.shifting === "yes",
        nights_aziziyah: f.shifting === "yes" ? Number(f.nights_aziziyah) || 0 : 0,
      }
    }
    if (f.title.trim()) b.title = f.title.trim()
    if (f.origin_country) b.origin_country = f.origin_country
    if (price > 0) b.price_per_person = price
    if (seats > 0) b.seats_total = seats
    return b
  }

  const save = (publish: boolean) =>
    start(async () => {
      setMsg(null)
      const r = await updateAgentPackage(pkg.id, { ...body(), ...(publish ? { action: "publish" } : {}) })
      if (!r.ok) return setMsg({ ok: false, text: r.error })
      if (publish) return router.push("../agent/packages")
      setMsg({ ok: true, text: t("pk.builder.saved") })
    })

  const purchase = () =>
    start(async () => {
      setMsg(null)
      const saved = await updateAgentPackage(pkg.id, body())
      if (!saved.ok) return setMsg({ ok: false, text: saved.error })
      const r = await purchasePackage(pkg.id, { travellers, payment_method: buy.payment_method, group_name: buy.group_name || null })
      if (!r.ok) return setMsg({ ok: false, text: r.error })
      router.push(`../agent/dashboard?purchase=${r.data.purchase.id}`)
    })

  const remove = (id: string) =>
    start(async () => {
      const r = await updateAgentPackage(pkg.id, { remove_item_id: id })
      if (!r.ok) setMsg({ ok: false, text: r.error })
      router.refresh()
    })

  const card = "rounded-sm border bg-component p-4"
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]" data-testid="package-builder">
      <section>
        <h2 className="heading-md mb-3 text-primary">{t("pk.builder.items")}</h2>
        {pkg.items.length === 0 ? <p className="label-md mb-3 text-secondary">{t("pk.builder.empty")}</p> : null}
        <ul className="space-y-2" data-testid="package-items">
          {pkg.items.map((i) => {
            const perPerson = i.kind === "flight" || (i.kind === "service" && (i.pricing_unit ?? "per_person") === "per_person")
            return (
              <li key={i.id} className="flex items-start justify-between gap-3 rounded-sm border bg-component p-3">
                <div className="min-w-0">
                  <p className="label-sm uppercase text-secondary">{t(`pk.builder.kind.${i.kind}`)}{i.provider_name ? ` · ${i.provider_name}` : ""}</p>
                  <p className="label-md text-primary">{lang === "ar" && i.title_ar ? i.title_ar : i.title}</p>
                </div>
                <div className="shrink-0 text-end">
                  <p className="label-md tabular-nums text-primary" dir="ltr">{formatMoney(i.unit_cost)}</p>
                  <p className="label-sm text-secondary">{t(perPerson ? "ag.perPerson" : "ag.fixed")}</p>
                  <button type="button" onClick={() => remove(i.id)} disabled={pending} className="label-sm text-negative underline">
                    {t("pk.builder.remove")}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
        {pkg.items.length ? (
          <div className="mt-3 space-y-1 rounded-sm bg-component-secondary p-3" data-testid="cost-summary">
            <p className="label-md flex justify-between text-primary"><span>{t("ag.costPerPerson")}</span><span className="tabular-nums" dir="ltr">{formatMoney(cost.per_person)}</span></p>
            <p className="label-md flex justify-between text-primary"><span>{t("ag.costFixed")}</span><span className="tabular-nums" dir="ltr">{formatMoney(cost.fixed)}</span></p>
            <p className="label-sm text-secondary">{t("ag.costHelp")}</p>
          </div>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          {[[`/agent/package?id=${pkg.id}&tab=flight`, "pk.builder.addFlights"], [`/agent/package?id=${pkg.id}&tab=hotel`, "pk.builder.addHotels"], [`/agent/package?id=${pkg.id}&tab=visa`, "pk.builder.addServices"]].map(([href, key]) => (
            <LocalizedClientLink key={href} href={href} className="label-md rounded-sm border bg-component px-3 py-2 text-primary hover:bg-component-hover">
              + {t(key)}
            </LocalizedClientLink>
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <div>
          <h2 className="heading-md mb-3 text-primary">{t("pk.builder.details")}</h2>
          <fieldset className="mb-3" data-testid="trip-type">
            <legend className="label-md mb-1">{t("pk.trip.label")}</legend>
            <div className="flex flex-wrap gap-2">
              {(["umrah", "hajj"] as const).map((v) => (
                <label key={v} className={`label-md flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 ${f.trip_type === v ? "border-action bg-action-secondary font-semibold text-action" : ""}`}>
                  <input type="radio" name="trip_type" value={v} checked={f.trip_type === v} onChange={() => setF({ ...f, trip_type: v })} className="accent-current" />
                  {t(`pk.trip.${v}`)}
                </label>
              ))}
            </div>
          </fieldset>
          {f.trip_type === "hajj" ? (
            <div className="mb-3 grid gap-3 rounded-sm border bg-component-secondary p-3 sm:grid-cols-2" data-testid="hajj-fields">
              <p className="label-sm text-secondary sm:col-span-2">{t("pk.hajj.builderHelp")}</p>
              <label className="label-md space-y-1">
                <span>{t("pk.hajj.class")}</span>
                <select value={f.hajj_class} onChange={set("hajj_class")} className={input} data-testid="hajj-class">
                  {(["economy", "standard", "premium", "vip"] as const).map((c) => <option key={c} value={c}>{t(`pk.hajj.classes.${c}`)}</option>)}
                </select>
              </label>
              <label className="label-md space-y-1">
                <span>{t("pk.hajj.minaCamp")}</span>
                <input value={f.mina_camp} onChange={set("mina_camp")} maxLength={200} placeholder={t("pk.hajj.minaPlaceholder")} className={input} data-testid="hajj-mina" />
              </label>
              <label className="label-md space-y-1">
                <span>{t("pk.hajj.type")}</span>
                <select value={f.shifting} onChange={set("shifting")} className={input} data-testid="hajj-shifting">
                  <option value="no">{t("pk.hajj.nonShifting")}</option>
                  <option value="yes">{t("pk.hajj.shifting")}</option>
                </select>
              </label>
              {f.shifting === "yes" ? (
                <label className="label-md space-y-1">
                  <span>{t("pk.hajj.nightsAziziyah")}</span>
                  <input type="number" min={0} max={30} value={f.nights_aziziyah} onChange={set("nights_aziziyah")} className={input} />
                </label>
              ) : null}
            </div>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="label-md space-y-1"><span>{t("pk.builder.name")} *</span><input value={f.title} onChange={set("title")} maxLength={160} className={input} data-testid="package-title" /></label>
            <label className="label-md space-y-1"><span>{t("pk.builder.nameAr")}</span><input dir="rtl" value={f.title_ar} onChange={set("title_ar")} maxLength={160} className={input} /></label>
            <label className="label-md space-y-1"><span>{t("pk.builder.departure")} *</span><input type="date" min={today} value={f.departure_date} onChange={set("departure_date")} className={input} data-testid="package-departure" /></label>
            <label className="label-md space-y-1"><span>{t("pk.builder.returnDate")} *</span><input type="date" min={f.departure_date || today} value={f.return_date} onChange={set("return_date")} className={input} data-testid="package-return" /></label>
            <label className="label-md space-y-1"><span>{t("pk.builder.nightsMakkah")}</span><input type="number" min={0} max={60} value={f.nights_makkah} onChange={set("nights_makkah")} className={input} /></label>
            <label className="label-md space-y-1"><span>{t("pk.builder.nightsMadinah")}</span><input type="number" min={0} max={60} value={f.nights_madinah} onChange={set("nights_madinah")} className={input} /></label>
          </div>
        </div>

        <div className={card} data-testid="buy-card">
          <h3 className="heading-sm text-primary">{t("ag.buyTitle")}</h3>
          <p className="label-sm mb-3 text-secondary">{t("ag.buyHelp")}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="label-md space-y-1"><span>{t("ag.travellers")} *</span><input type="number" min={1} max={5000} value={buy.travellers} onChange={(e) => setBuy({ ...buy, travellers: e.target.value })} className={input} data-testid="buy-travellers" /></label>
            <label className="label-md space-y-1"><span>{t("ag.groupName")}</span><input value={buy.group_name} onChange={(e) => setBuy({ ...buy, group_name: e.target.value })} maxLength={120} className={input} /></label>
          </div>
          <fieldset className="mt-3 flex flex-wrap gap-4">
            {(["wallet", "bank_transfer"] as const).map((m) => (
              <label key={m} className="label-md flex items-center gap-2">
                <input type="radio" name="pay" checked={buy.payment_method === m} onChange={() => setBuy({ ...buy, payment_method: m })} />
                {m === "wallet" ? <>{t("ag.payWallet")} <span className="text-secondary" dir="ltr">({formatMoney(walletBalance)})</span></> : t("ag.payTransfer")}
              </label>
            ))}
          </fieldset>
          {buyTotal != null ? (
            <p className="label-md mt-3 flex justify-between font-semibold text-primary" data-testid="buy-total">
              <span>{t("ag.youPay")}</span><span dir="ltr">{formatMoney(buyTotal)}</span>
            </p>
          ) : null}
          {buy.payment_method === "wallet" && buyTotal != null && buyTotal > walletBalance ? (
            <p className="label-sm text-negative">{t("ag.notEnough")}</p>
          ) : null}
          <Button className="mt-3" onClick={purchase} disabled={pending || !pkg.items.length || travellers < 1} data-testid="buy-now">
            {t("ag.buyNow")}
          </Button>
        </div>

        <div className={card} data-testid="sell-card">
          <h3 className="heading-sm text-primary">{t("ag.sellTitle")}</h3>
          <p className="label-sm mb-3 text-secondary">{t("ag.sellHelp")}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="label-md space-y-1">
              <span>{t("pk.builder.country")} *</span>
              <select value={f.origin_country} onChange={set("origin_country")} className={input} data-testid="package-country">
                <option value="">{t("pk.builder.chooseCountry")}</option>
                {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{lang === "ar" ? c.ar : c.en}</option>)}
              </select>
            </label>
            <label className="label-md space-y-1"><span>{t("pk.builder.city")}</span><input value={f.origin_city} onChange={set("origin_city")} maxLength={80} className={input} /></label>
            <label className="label-md space-y-1"><span>{t("pk.builder.seats")} *</span><input type="number" min={1} max={5000} value={f.seats_total} onChange={set("seats_total")} className={input} data-testid="package-seats" /></label>
            <label className="label-md space-y-1"><span>{t("ag.yourPrice")} *</span><input type="number" min={1} step="0.01" value={f.price_per_person} onChange={set("price_per_person")} className={input} data-testid="package-price" /></label>
            <label className="label-md space-y-1 sm:col-span-2"><span>{t("pk.builder.description")}</span><textarea rows={3} value={f.description} onChange={set("description")} maxLength={3000} className={input} /></label>
            <label className="label-md space-y-1 sm:col-span-2"><span>{t("pk.builder.descriptionAr")}</span><textarea dir="rtl" rows={3} value={f.description_ar} onChange={set("description_ar")} maxLength={3000} className={input} /></label>
          </div>
          {seatCost != null ? (
            <div className="mt-3 space-y-1 rounded-sm bg-component-secondary p-3" data-testid="profit">
              <p className="label-md flex justify-between text-primary"><span>{t("ag.seatCost", { n: seats })}</span><span dir="ltr">{formatMoney(seatCost)}</span></p>
              {profitPerSeat != null ? (
                <p className={`label-md flex justify-between font-semibold ${profitPerSeat < 0 ? "text-negative" : "text-positive"}`}>
                  <span>{t("ag.profitPerSeat")}</span><span dir="ltr">{formatMoney(profitPerSeat)}</span>
                </p>
              ) : null}
              {profitPerSeat != null && profitPerSeat >= 0 ? (
                <p className="label-sm text-secondary">{t("ag.profitAll", { amount: formatMoney(r2(profitPerSeat * seats)), n: seats })}</p>
              ) : null}
            </div>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button variant="tonal" onClick={() => save(false)} disabled={pending} loading={pending}>{t("pk.builder.save")}</Button>
            <Button onClick={() => save(true)} disabled={pending || (profitPerSeat != null && profitPerSeat < 0)} data-testid="package-publish">{t("ag.publish")}</Button>
          </div>
        </div>
        {msg ? <p className={`label-md ${msg.ok ? "text-positive" : "text-negative"}`} role="status" data-testid="package-msg">{msg.text}</p> : null}
      </section>
    </div>
  )
}
