"use client"

import { createContext, useCallback, useContext, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { DEFAULT_LANG, LANG_COOKIE, dirOf, intlLocale, type Lang } from "./config"
import { translate, type TKey } from "./translate"

type I18nValue = {
  lang: Lang
  dir: "rtl" | "ltr"
  t: (key: TKey | string, vars?: Record<string, string | number>) => string
  setLang: (lang: Lang) => void
  formatMoney: (amount: number | string, currency?: string) => string
  formatDate: (value: string | Date) => string
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({
  lang,
  children,
}: {
  lang: Lang
  children: React.ReactNode
}) {
  const router = useRouter()

  // The inline script in the root layout already set these before first paint;
  // this keeps them right after client-side language switches.
  useEffect(() => {
    document.documentElement.lang = lang === "ar" ? "ar-SA" : "en-SA"
    document.documentElement.dir = dirOf(lang)
  }, [lang])

  const setLang = useCallback(
    (next: Lang) => {
      document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
      document.documentElement.lang = next === "ar" ? "ar-SA" : "en-SA"
      document.documentElement.dir = dirOf(next)
      router.refresh()
    },
    [router]
  )

  const value = useMemo<I18nValue>(() => {
    const locale = intlLocale(lang)
    return {
      lang,
      dir: dirOf(lang),
      t: (key, vars) => translate(lang, key, vars),
      setLang,
      formatMoney: (amount, currency = "SAR") =>
        new Intl.NumberFormat(locale, {
          style: "currency",
          currency,
          minimumFractionDigits: 2,
        }).format(Number(amount)),
      formatDate: (v) =>
        new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(v)),
    }
  }, [lang, setLang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

const fallback: I18nValue = {
  lang: DEFAULT_LANG,
  dir: dirOf(DEFAULT_LANG),
  t: (key, vars) => translate(DEFAULT_LANG, key, vars),
  setLang: () => {},
  formatMoney: (a, c = "SAR") =>
    new Intl.NumberFormat("en-SA", { style: "currency", currency: c }).format(Number(a)),
  formatDate: (v) => new Date(v).toLocaleString("en-SA"),
}

export function useI18n() {
  return useContext(I18nContext) ?? fallback
}

export const useT = () => useI18n().t
