"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useI18n } from "@/i18n/I18nProvider"
import { Button } from "@/components/atoms/Button/Button"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { COUNTRIES } from "@/lib/countries"
import { updateAgentPackage, type AgentPackage } from "@/lib/data/packages"

const d = (v: string | null) => (v ? v.slice(0, 10) : "")

export function PackageBuilder({ pkg, providers }: { pkg: AgentPackage; providers: { id: string; name: string }[] }) {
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
    lead_seller_id: pkg.lead_seller_id ?? "",
  })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })
  const input = "w-full rounded-sm border bg-component px-3 py-2 label-md"
  const today = new Date().toISOString().slice(0, 10)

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
    }
    if (f.title.trim()) b.title = f.title.trim()
    if (f.origin_country) b.origin_country = f.origin_country
    if (Number(f.price_per_person) > 0) b.price_per_person = Number(f.price_per_person)
    if (Number(f.seats_total) > 0) b.seats_total = Number(f.seats_total)
    if (f.lead_seller_id) b.lead_seller_id = f.lead_seller_id
    return b
  }

  const save = (submit: boolean) =>
    start(async () => {
      const r = await updateAgentPackage(pkg.id, { ...body(), ...(submit ? { submit: true } : {}) })
      if (!r.ok) return setMsg({ ok: false, text: r.error })
      if (submit) {
        router.push("../agent/packages")
        return
      }
      setMsg({ ok: true, text: t("pk.builder.saved") })
    })

  const remove = (id: string) =>
    start(async () => {
      const r = await updateAgentPackage(pkg.id, { remove_item_id: id })
      if (!r.ok) setMsg({ ok: false, text: r.error })
      router.refresh()
    })

  const margin = Number(f.price_per_person) - pkg.cost_reference

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]" data-testid="package-builder">
      <section>
        <h2 className="heading-md mb-3 text-primary">{t("pk.builder.items")}</h2>
        {pkg.status === "rejected" && pkg.provider_note ? (
          <p className="label-md mb-4 rounded-sm bg-warning-secondary p-3 text-warning">
            {t("pk.builder.providerNote")}: {pkg.provider_note}
          </p>
        ) : null}
        {pkg.items.length === 0 ? <p className="label-md mb-3 text-secondary">{t("pk.builder.empty")}</p> : null}
        <ul className="space-y-2" data-testid="package-items">
          {pkg.items.map((i) => (
            <li key={i.id} className="flex items-start justify-between gap-3 rounded-sm border bg-component p-3">
              <div className="min-w-0">
                <p className="label-sm uppercase text-secondary">{t(`pk.builder.kind.${i.kind}`)}{i.provider_name ? ` · ${i.provider_name}` : ""}</p>
                <p className="label-md text-primary">{lang === "ar" && i.title_ar ? i.title_ar : i.title}</p>
              </div>
              <div className="shrink-0 text-end">
                <p className="label-md tabular-nums text-primary" dir="ltr">{formatMoney(i.unit_cost)}</p>
                {i.pricing_unit ? <p className="label-sm text-secondary">{t(`mp.unit.${i.pricing_unit}`)}</p> : null}
                <button type="button" onClick={() => remove(i.id)} disabled={pending} className="label-sm text-negative underline">
                  {t("pk.builder.remove")}
                </button>
              </div>
            </li>
          ))}
        </ul>
        {pkg.items.length ? (
          <div className="mt-3 rounded-sm bg-component-secondary p-3">
            <p className="label-md flex justify-between text-primary">
              <span>{t("pk.builder.cost")}</span>
              <span className="font-semibold tabular-nums" dir="ltr">{formatMoney(pkg.cost_reference)}</span>
            </p>
            <p className="label-sm mt-1 text-secondary">{t("pk.builder.costHelp")}</p>
          </div>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          {[["/flights", "pk.builder.addFlights"], ["/hotels", "pk.builder.addHotels"], ["/marketplace", "pk.builder.addServices"]].map(([href, key]) => (
            <LocalizedClientLink key={href} href={href} className="label-md rounded-sm border bg-component px-3 py-2 text-primary hover:bg-component-hover">
              + {t(key)}
            </LocalizedClientLink>
          ))}
        </div>
      </section>

      <section>
        <h2 className="heading-md mb-3 text-primary">{t("pk.builder.details")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="label-md space-y-1"><span>{t("pk.builder.name")} *</span><input value={f.title} onChange={set("title")} maxLength={160} className={input} /></label>
          <label className="label-md space-y-1"><span>{t("pk.builder.nameAr")}</span><input dir="rtl" value={f.title_ar} onChange={set("title_ar")} maxLength={160} className={input} /></label>
          <label className="label-md space-y-1">
            <span>{t("pk.builder.country")} *</span>
            <select value={f.origin_country} onChange={set("origin_country")} className={input}>
              <option value="">{t("pk.builder.chooseCountry")}</option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>{lang === "ar" ? c.ar : c.en}</option>
              ))}
            </select>
          </label>
          <label className="label-md space-y-1"><span>{t("pk.builder.city")}</span><input value={f.origin_city} onChange={set("origin_city")} maxLength={80} className={input} /></label>
          <label className="label-md space-y-1"><span>{t("pk.builder.departure")} *</span><input type="date" min={today} value={f.departure_date} onChange={set("departure_date")} className={input} /></label>
          <label className="label-md space-y-1"><span>{t("pk.builder.returnDate")} *</span><input type="date" min={f.departure_date || today} value={f.return_date} onChange={set("return_date")} className={input} /></label>
          <label className="label-md space-y-1"><span>{t("pk.builder.nightsMakkah")}</span><input type="number" min={0} max={60} value={f.nights_makkah} onChange={set("nights_makkah")} className={input} /></label>
          <label className="label-md space-y-1"><span>{t("pk.builder.nightsMadinah")}</span><input type="number" min={0} max={60} value={f.nights_madinah} onChange={set("nights_madinah")} className={input} /></label>
          <label className="label-md space-y-1">
            <span>{t("pk.builder.price")} *</span>
            <input type="number" min={1} step="0.01" value={f.price_per_person} onChange={set("price_per_person")} className={input} data-testid="package-price" />
            {Number(f.price_per_person) > 0 && pkg.items.length ? (
              <span className={`label-sm block ${margin < 0 ? "text-negative" : "text-secondary"}`}>{t("pk.builder.margin", { amount: formatMoney(margin) })}</span>
            ) : null}
          </label>
          <label className="label-md space-y-1"><span>{t("pk.builder.seats")} *</span><input type="number" min={1} max={5000} value={f.seats_total} onChange={set("seats_total")} className={input} /></label>
          <label className="label-md space-y-1 sm:col-span-2"><span>{t("pk.builder.description")}</span><textarea rows={3} value={f.description} onChange={set("description")} maxLength={3000} className={input} /></label>
          <label className="label-md space-y-1 sm:col-span-2"><span>{t("pk.builder.descriptionAr")}</span><textarea dir="rtl" rows={3} value={f.description_ar} onChange={set("description_ar")} maxLength={3000} className={input} /></label>
          <label className="label-md space-y-1 sm:col-span-2">
            <span>{t("pk.builder.provider")} *</span>
            <select value={f.lead_seller_id} onChange={set("lead_seller_id")} className={input} data-testid="package-provider">
              <option value="">{t("pk.builder.chooseProvider")}</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <span className="label-sm block text-secondary">{t("pk.builder.providerHelp")}</span>
          </label>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button variant="tonal" onClick={() => save(false)} disabled={pending} loading={pending}>{t("pk.builder.save")}</Button>
          <Button onClick={() => save(true)} disabled={pending} data-testid="package-send">{t("pk.builder.send")}</Button>
          {msg ? <span className={`label-md ${msg.ok ? "text-positive" : "text-negative"}`} role="status" data-testid="package-msg">{msg.text}</span> : null}
        </div>
      </section>
    </div>
  )
}
