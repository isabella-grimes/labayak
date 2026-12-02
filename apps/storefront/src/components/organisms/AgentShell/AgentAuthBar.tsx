"use client"

import { LabayakLogo } from "@/components/atoms/LabayakLogo/LabayakLogo"
import { LanguageSwitcher } from "@/i18n/LanguageSwitcher"
import { ThemeSwitcher } from "@/components/molecules/ThemeSwitcher/ThemeSwitcher"
import { OtherSiteLink } from "@/components/molecules/SiteBadge/SiteBadge"
import { useT } from "@/i18n/I18nProvider"

/** The agents workspace bar for the sign-in pages: logo, language and theme. */
export function AgentAuthBar() {
  const t = useT()
  return (
    <header className="ag-bar" data-testid="agent-auth-bar">
      <div className="flex h-full items-center gap-3 px-4">
        <span className="flex items-center gap-2">
          <LabayakLogo />
          <span className="text-[13px] font-semibold text-white">{t("site.agentsBadge")}</span>
        </span>
        <div className="ms-auto flex items-center gap-2 [&_a]:text-[#cfcfcf] [&_a:hover]:text-white">
          <OtherSiteLink />
          <LanguageSwitcher />
          <ThemeSwitcher className="ag-bar-btn !p-0" />
        </div>
      </div>
    </header>
  )
}
