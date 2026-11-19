"use client"

import { useActionState, useState } from "react"
import { useI18n } from "@/i18n/I18nProvider"
import { Button } from "@/components/atoms/Button/Button"
import { submitQuoteRequest } from "@/lib/data/quote"

type TypeOption = { handle: string; name: string }

export function QuoteForm({
  types,
  preselected,
  trip = "umrah",
  listing,
  defaults,
}: {
  types: TypeOption[]
  preselected: string[]
  trip?: "umrah" | "hajj"
  listing?: { id: string; label: string } | null
  defaults: { name: string; email: string; phone: string; company: string }
}) {
  const { t } = useI18n()
  const [state, action, pending] = useActionState(submitQuoteRequest, null)
  const [formKey, setFormKey] = useState(0)
  const [dismissed, setDismissed] = useState<object | null>(null)
  const input = "w-full rounded-sm border bg-component px-3 py-2 label-md"

  if (state?.ok && dismissed !== state) {
    return (
      <div className="rounded-sm border bg-positive-secondary p-8 text-center" role="status" data-testid="quote-sent">
        <h2 className="heading-md text-positive">{t("mp.quote.sentTitle")}</h2>
        <p className="label-md mt-2 text-primary">{t("mp.quote.sentText")}</p>
        <Button
          className="mt-5"
          variant="tonal"
          onClick={() => {
            setDismissed(state)
            setFormKey((k) => k + 1)
          }}
        >
          {t("mp.quote.another")}
        </Button>
      </div>
    )
  }

  return (
    <form key={formKey} action={action} className="grid gap-4 sm:grid-cols-2" data-testid="quote-form">
      {listing ? (
        <div className="rounded-sm bg-component-secondary p-4 sm:col-span-2">
          <p className="label-sm text-secondary">{t("mp.quote.about")}</p>
          <p className="label-md font-semibold text-primary">{listing.label}</p>
          <input type="hidden" name="listing_id" value={listing.id} />
        </div>
      ) : null}

      <fieldset className="sm:col-span-2" data-testid="quote-trip">
        <legend className="label-md mb-2">{t("pk.trip.label")}</legend>
        <div className="flex flex-wrap gap-2">
          {(["umrah", "hajj"] as const).map((v) => (
            <label key={v} className="label-md flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 has-[:checked]:border-action has-[:checked]:bg-action-secondary has-[:checked]:font-semibold has-[:checked]:text-action">
              <input type="radio" name="trip_type" value={v} defaultChecked={v === trip} className="accent-current" />
              {t(`pk.trip.${v}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="sm:col-span-2">
        <legend className="label-md mb-2">{t("mp.quote.services")} *</legend>
        <div className="flex flex-wrap gap-2">
          {types.map((x) => (
            <label
              key={x.handle}
              className="label-md flex cursor-pointer items-center gap-2 rounded-full border bg-component px-4 py-2 has-[:checked]:border-transparent has-[:checked]:bg-action has-[:checked]:text-action-on-primary"
            >
              <input
                type="checkbox"
                name="services"
                value={x.handle}
                defaultChecked={preselected.includes(x.handle)}
                className="sr-only"
              />
              {x.name}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="label-md space-y-1">
        <span>{t("mp.quote.name")} *</span>
        <input name="name" required minLength={2} maxLength={120} defaultValue={defaults.name} className={input} />
      </label>
      <label className="label-md space-y-1">
        <span>{t("mp.quote.email")} *</span>
        <input type="email" name="email" required maxLength={200} defaultValue={defaults.email} className={input} dir="ltr" />
      </label>
      <label className="label-md space-y-1">
        <span>{t("mp.quote.phone")}</span>
        <input type="tel" name="phone" maxLength={30} defaultValue={defaults.phone} className={input} dir="ltr" />
      </label>
      <label className="label-md space-y-1">
        <span>{t("mp.quote.company")}</span>
        <input name="company_name" maxLength={160} defaultValue={defaults.company} className={input} />
      </label>
      <label className="label-md space-y-1">
        <span>{t("mp.quote.travellers")}</span>
        <input type="number" name="travellers" min={1} max={5000} defaultValue={1} className={input} />
      </label>
      <label className="label-md space-y-1">
        <span>{t("mp.quote.nationality")}</span>
        <input name="nationality" maxLength={80} className={input} />
      </label>
      <label className="label-md space-y-1">
        <span>{t("mp.quote.arrival")}</span>
        <input type="date" name="arrival_date" className={input} />
      </label>
      <label className="label-md space-y-1">
        <span>{t("mp.quote.departure")}</span>
        <input type="date" name="departure_date" className={input} />
      </label>
      <label className="label-md space-y-1 sm:col-span-2">
        <span>{t("mp.quote.notes")}</span>
        <textarea name="notes" rows={4} maxLength={2000} placeholder={t("mp.quote.notesPlaceholder")} className={input} />
      </label>

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" size="large" loading={pending} disabled={pending} data-testid="quote-submit">
          {t("mp.quote.submit")}
        </Button>
        {state && !state.ok ? (
          <span className="label-md text-negative" role="alert" data-testid="quote-error">
            {state.error === "missing" ? t("mp.quote.errMissing") : state.error === "failed" ? t("mp.quote.errFailed") : state.error}
          </span>
        ) : null}
      </div>
    </form>
  )
}
