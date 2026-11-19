import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import type { MarketplaceService } from "@/lib/data/marketplace"
import { AddToPackageButton } from "@/components/sections/Packages/AddToPackageButton"
import { IS_AGENTS_SITE } from "@/lib/site"

export type T = (key: string, vars?: Record<string, string | number>) => string

/** Arabic text when the visitor reads Arabic and a translation exists. */
export const pick = (lang: string, en?: string | null, ar?: string | null) => (lang === "ar" && ar ? ar : en ?? "")

export const money = (lang: string, amount: number, currency = "sar") =>
  new Intl.NumberFormat(lang === "ar" ? "ar-SA" : "en-SA", {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: amount % 1 ? 2 : 0,
  }).format(amount)

const ICONS: Record<string, string> = {
  visa: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  hotel: "M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 10h4a1 1 0 0 1 1 1v10M3 21h18M8 8h3M8 12h3M8 16h3",
  transport: "M5 17V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v11M5 11h14M4 17h16M7.5 20a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM16.5 20a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  catering: "M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-3 4-3 7h3zM17 10v11",
  ziyarah: "M12 21s-6-5.5-6-10a6 6 0 1 1 12 0c0 4.500-6 10-6 10zM12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  mutawwif: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21a7 7 0 0 1 14 0",
  handling: "M4 8h16v11H4zM9 8V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M4 13h16",
  default: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
}

export function ServiceIcon({ handle, size = 24 }: { handle: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[handle] ?? ICONS.default} />
    </svg>
  )
}

export const quoteHref = (s: { id: string; type: string }) => `/request-quotation?service=${s.type}&listing=${s.id}`

export function ServiceCard({ s, lang, t, typeName }: { s: MarketplaceService; lang: string; t: T; typeName?: string }) {
  const title = pick(lang, s.title, s.title_ar)
  const description = pick(lang, s.description, s.description_ar)
  return (
    <article
      className="lift flex h-full min-w-0 flex-col rounded-sm border bg-component p-5"
      data-testid="marketplace-card"
    >
      <div className="mb-3 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-action-secondary text-action">
          <ServiceIcon handle={s.type} size={20} />
        </span>
        <div className="min-w-0">
          <p className="label-sm uppercase text-secondary">{typeName ?? s.type}</p>
          <p className="label-md truncate text-primary">{s.provider.name}</p>
        </div>
      </div>
      <h3 className="heading-sm text-primary">{title}</h3>
      {description ? <p className="label-md mt-1 line-clamp-2 text-secondary">{description}</p> : null}
      {s.provider.managed ? (
        <p className="label-sm mt-2 w-fit rounded-full bg-positive-secondary px-2 py-0.5 text-positive">{t("mp.card.managed")}</p>
      ) : null}
      <div className="mt-auto flex items-end justify-between gap-3 pt-4">
        <p className="text-primary">
          <span className="label-sm block text-secondary">{t("mp.card.from")}</span>
          <span className="heading-sm">{money(lang, s.fee, s.currency_code)}</span>{" "}
          <span className="label-sm text-secondary">{t(`mp.unit.${s.pricing_unit}`)}</span>
        </p>
        {IS_AGENTS_SITE ? null : (
          <LocalizedClientLink
            href={quoteHref(s)}
            className="label-md rounded-sm bg-action px-3 py-2 text-action-on-primary hover:bg-action-hover"
          >
            {t("mp.card.requestQuote")}
          </LocalizedClientLink>
        )}
      </div>
      {/* Agencies add provider services straight to the package they're building. */}
      {IS_AGENTS_SITE ? <AddToPackageButton className="mt-3" item={{ kind: "service", listing_id: s.id }} /> : null}
    </article>
  )
}
