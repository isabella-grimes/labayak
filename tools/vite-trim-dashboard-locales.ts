import type { Plugin } from "vite"

/**
 * Mercur's admin and vendor dashboards bundle their UI translations for 29
 * languages into the first script every visitor downloads (about 7 MB of the
 * 7.4 MB). Labayak's panels are used in English and Arabic, so this keeps those
 * and drops the rest at build time. A dropped language falls back to English.
 *
 * It rewrites only Mercur's own dist files, where each language is emitted as
 *   // src/i18n/translations/de.json
 *   var de_default = { ... };
 * and the languages are listed in `var translations = { de: { translation: de_default }, ... }`.
 */
export function trimDashboardLocales(keep: string[] = ["en", "ar"]): Plugin {
  const kept = new Set(keep)
  return {
    name: "labayak-trim-dashboard-locales",
    enforce: "pre",
    transform(code, id) {
      if (!/@mercurjs[\\/+](admin|vendor)/.test(id) || !code.includes("// src/i18n/translations/index.ts")) return null
      let out = code
      let dropped = 0
      // 1. Empty each unwanted language's dictionary.
      out = out.replace(
        /\/\/ src\/i18n\/translations\/([A-Za-z]+)\.json\nvar ([A-Za-z]+_default) = \{[\s\S]*?\n\};\n/g,
        (whole, file: string, name: string) => {
          const lang = file === "ptBR" ? "pt-BR" : file === "zhCN" ? "zh-CN" : file
          if (kept.has(lang)) return whole
          dropped++
          return `// src/i18n/translations/${file}.json (dropped by Labayak)\nvar ${name} = {};\n`
        }
      )
      // 2. Take them off the language list so they aren't offered in Settings.
      out = out.replace(/\n {2}("?[A-Za-z-]+"?): \{\n {4}translation: [A-Za-z]+_default\n {2}\},?/g, (whole, key: string) =>
        kept.has(key.replace(/"/g, "")) ? whole : ""
      )
      if (!dropped) {
        this.warn("no dashboard translations were trimmed; Mercur's bundle format may have changed")
        return null
      }
      return { code: out, map: null }
    },
  }
}
