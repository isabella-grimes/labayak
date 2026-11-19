import { Suspense } from "react"
import { redirect } from "next/navigation"

import { CartDrawer } from "@/components/cells/CartDrawer/CartDrawer"
import { LocaleProvider } from "@/components/providers/Locale/LocaleProvider"
import { listCountryCodes } from "@/lib/data/regions"
import { I18nProvider } from "@/i18n/I18nProvider"
import { getLang } from "@/i18n/server"
import { PluginScripts } from "@/components/providers/PluginScripts/PluginScripts"

const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || "us"

export async function generateStaticParams() {
  const countryCodes = await listCountryCodes()
  const locales = countryCodes.length ? countryCodes : [DEFAULT_REGION]
  return locales.map((locale) => ({ locale }))
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params

  const countryCodes = await listCountryCodes()
  if (countryCodes.length && !countryCodes.includes(locale)) {
    redirect("/")
  }

  return (
    <LocaleProvider locale={locale}>
      <Suspense fallback={null}>
        <LanguageBoundary>
          {children}
          <CartDrawer />
          <PluginScripts />
        </LanguageBoundary>
      </Suspense>
    </LocaleProvider>
  )
}

// Reads the language cookie, so everything below renders per request in the
// agency's language (no English flash for Arabic users).
async function LanguageBoundary({ children }: { children: React.ReactNode }) {
  const lang = await getLang()
  return <I18nProvider lang={lang}>{children}</I18nProvider>
}
