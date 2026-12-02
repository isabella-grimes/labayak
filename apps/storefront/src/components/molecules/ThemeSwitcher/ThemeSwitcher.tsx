"use client"

import { useEffect, useState } from "react"

import { useT } from "@/i18n/I18nProvider"
import { IS_AGENTS_SITE } from "@/lib/site"

type Theme = "light" | "dark"

/**
 * Light (Cloudy Day) ⇄ dark (Storm Night). The choice is remembered in a
 * cookie; the inline script in the root layout applies it before first paint.
 */
export function ThemeSwitcher({ className }: { className?: string }) {
  const t = useT()
  const [theme, setTheme] = useState<Theme | null>(null)

  useEffect(() => {
    setTheme((document.documentElement.dataset.theme as Theme) || (IS_AGENTS_SITE ? "light" : "dark"))
  }, [])

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark"
    const root = document.documentElement
    root.classList.add("theme-transition")
    root.dataset.theme = next
    document.cookie = `labayak_theme=${next}; path=/; max-age=31536000; samesite=lax`
    setTheme(next)
    window.setTimeout(() => root.classList.remove("theme-transition"), 300)
  }

  const label = theme === "dark" ? t("common.lightMode") : t("common.darkMode")

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      data-testid="theme-switcher"
      className={"rounded-sm border p-1.5 transition-colors hover:bg-component-hover " + (className ?? "")}
    >
      {/* Render both icons; CSS picks one so the server HTML is theme-agnostic. */}
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="hidden dark:block"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="block dark:hidden"
      >
        {/* storm cloud with lightning */}
        <path d="M17.5 17H18a4 4 0 0 0 0-8h-.7A6 6 0 1 0 6 15.3" />
        <path d="m13 12-3 5h4l-3 5" />
      </svg>
    </button>
  )
}
