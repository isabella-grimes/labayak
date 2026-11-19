export const LANGS = ["en", "ar"] as const
export type Lang = (typeof LANGS)[number]

export const LANG_COOKIE = "labayak_lang"

export const DEFAULT_LANG: Lang =
  process.env.NEXT_PUBLIC_DEFAULT_LANG === "ar" ? "ar" : "en"

export const isLang = (v: unknown): v is Lang =>
  typeof v === "string" && (LANGS as readonly string[]).includes(v)

export const dirOf = (lang: Lang) => (lang === "ar" ? "rtl" : "ltr")

/** BCP-47 locale for number/date formatting. Arabic keeps Latin digits for amounts. */
export const intlLocale = (lang: Lang) =>
  lang === "ar" ? "ar-SA-u-nu-latn" : "en-SA"
