import ar from "./dictionaries/ar"
import en, { type Dictionary } from "./dictionaries/en"
import type { Lang } from "./config"

export const dictionaries: Record<Lang, Dictionary> = { en, ar }

type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? `${P}${K}`
    : Leaves<T[K], `${P}${K}.`>
}[keyof T & string]

export type TKey = Leaves<Dictionary>

/** t("wallet.balance"), with {placeholders}. Falls back to English, then the key. */
export function translate(
  lang: Lang,
  key: TKey | string,
  vars?: Record<string, string | number>
): string {
  const pick = (dict: unknown) =>
    key.split(".").reduce<any>((node, part) => node?.[part], dict)
  let value = pick(dictionaries[lang]) ?? pick(dictionaries.en) ?? key
  if (typeof value !== "string") {
    return key
  }
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      value = value.replaceAll(`{${k}}`, String(v))
    }
  }
  return value
}
