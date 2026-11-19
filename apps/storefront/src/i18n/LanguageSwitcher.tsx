"use client"

import { useI18n } from "./I18nProvider"

/** One-tap toggle between English and Arabic. Shows the language you'd switch to. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { lang, setLang, t } = useI18n()
  const next = lang === "ar" ? "en" : "ar"

  return (
    <button
      type="button"
      onClick={() => setLang(next)}
      lang={next}
      aria-label={`${t("common.language")}: ${t("common.switchTo")}`}
      data-testid="language-switcher"
      className={
        "label-md rounded-sm border px-3 py-1.5 transition-colors hover:bg-component-hover " +
        (className ?? "")
      }
    >
      {t("common.switchTo")}
    </button>
  )
}
