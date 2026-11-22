"use client"

import { useT } from "@/i18n/I18nProvider"
import { IS_AGENTS_SITE, OTHER_SITE_URL } from "@/lib/site"

/** "Agents" pill next to the logo on the agents site. */
export function SiteBadge() {
  const t = useT()
  if (!IS_AGENTS_SITE) return null
  return (
    <span
      className="ms-1 rounded-full bg-action px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase text-action-on-primary sm:ms-2 sm:px-2 sm:label-sm"
      data-testid="site-badge"
    >
      {t("site.agentsBadge")}
    </span>
  )
}

/** Link to the other Labayak site (agents ↔ pilgrims), when configured. */
export function OtherSiteLink() {
  const t = useT()
  if (!OTHER_SITE_URL) return null
  return (
    <a
      href={OTHER_SITE_URL}
      className="hidden md:inline label-md text-secondary hover:text-primary whitespace-nowrap"
      data-testid="other-site-link"
    >
      {IS_AGENTS_SITE ? t("site.forPilgrims") : t("site.forAgencies")}
    </a>
  )
}
