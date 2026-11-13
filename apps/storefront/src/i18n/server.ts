import "server-only"
import { cookies } from "next/headers"
import { DEFAULT_LANG, isLang, type Lang } from "./config"
import { translate, type TKey } from "./translate"

/** The visitor's language from the cookie. Call only inside a Suspense boundary. */
export async function getLang(): Promise<Lang> {
  const value = (await cookies()).get("labayak_lang")?.value
  return isLang(value) ? value : DEFAULT_LANG
}

export async function getT() {
  const lang = await getLang()
  return {
    lang,
    t: (key: TKey | string, vars?: Record<string, string | number>) =>
      translate(lang, key, vars),
  }
}
