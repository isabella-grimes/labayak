"use client"

import { createContext, PropsWithChildren, useContext } from "react"

const LocaleContext = createContext<string | null>(null)

export function LocaleProvider({ children, locale }: PropsWithChildren<{ locale: string }>) {
  // <html lang/dir> follow the visitor's language (see I18nProvider), not the
  // [locale] segment, which is the shipping country.
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
}

// Reading the locale from the [locale] layout instead of useParams() keeps links
// out of Suspense, so they render in every route's static shell.
export function useLocale() {
  return useContext(LocaleContext) || process.env.NEXT_PUBLIC_DEFAULT_REGION || "us"
}
