"use client"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useT } from "@/i18n/I18nProvider"

export function HeaderHotelsLink() {
  const t = useT()
  return (
    <LocalizedClientLink
      href="/hotels"
      className="label-md rounded-sm bg-action px-3 py-1.5 text-action-on-primary hover:bg-action-hover"
      data-testid="header-hotels-link"
    >
      {t("hotels.nav")}
    </LocalizedClientLink>
  )
}
