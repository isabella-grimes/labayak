#!/usr/bin/env node
/**
 * Labayak calls its sellers "Teams" (Hotels, Flights, Visa…). Mercur's panels
 * say store / vendor / seller. This reads Mercur's own English and Arabic
 * panel text and writes only the changed strings into each panel's
 * src/i18n/labels.<lang>.json, which the panels deep-merge over the built-in
 * text (src/i18n/index.ts). Re-run after upgrading Mercur:
 *
 *   node tools/build-team-labels.mjs
 *
 * Team panel: store, vendor and seller all become team.
 * Admin panel: seller and vendor become team; "store" stays, because there it
 * also means the platform's own store settings.
 */
import { readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")

function dictionaries(app) {
  const dist = join(realpathSync(join(root, "apps", app, "node_modules", "@mercurjs", app)), "dist")
  for (const f of readdirSync(dist).filter((f) => f.endsWith(".js"))) {
    const code = readFileSync(join(dist, f), "utf8")
    if (!code.includes("// src/i18n/translations/en.json")) continue
    const grab = (lang) => {
      const m = code.match(new RegExp(`// src/i18n/translations/${lang}\\.json\\nvar [A-Za-z]+_default = (\\{[\\s\\S]*?\\n\\});\\n`))
      return m ? Function(`return (${m[1]})`)() : {}
    }
    return { en: grab("en"), ar: grab("ar") }
  }
  throw new Error(`No translations found in @mercurjs/${app}`)
}

const caseLike = (from, to) => (from === from.toUpperCase() && from.length > 1 ? to.toUpperCase() : from[0] === from[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to)

const RULES = {
  vendor: {
    en: {
      skip: /store credit|securely store|in store|language of your store/i,
      words: { stores: "teams", store: "team", vendors: "teams", vendor: "team", sellers: "teams", seller: "team" },
    },
    ar: {
      skip: /رصيد|لغة|واجهة|مفعّل في/,
      pairs: [["المتاجر", "الفرق"], ["متاجر", "فرق"], ["متجر", "فريق"], ["البائعين", "الفرق"], ["البائع", "الفريق"], ["بائعين", "فرق"], ["بائع", "فريق"]],
    },
  },
  admin: {
    en: { skip: /^$/, words: { vendors: "teams", vendor: "team", sellers: "teams", seller: "team" } },
    ar: { skip: /^$/, pairs: [["البائعين", "الفرق"], ["البائع", "الفريق"], ["بائعين", "فرق"], ["بائع", "فريق"]] },
  },
}

function relabel(value, rule) {
  if (typeof value !== "string" || rule.skip.test(value)) return value
  let out = value
  if (rule.words) {
    for (const [from, to] of Object.entries(rule.words)) {
      out = out.replace(new RegExp(`\\b${from}\\b`, "gi"), (m) => caseLike(m, to))
    }
    out = out.replace(/\b([Aa])n (team)/g, "$1 $2")
  }
  for (const [from, to] of rule.pairs ?? []) out = out.split(from).join(to)
  return out
}

/** Only the strings that changed, in the same nesting. */
function diff(dict, rule) {
  const out = {}
  for (const [k, v] of Object.entries(dict)) {
    if (v && typeof v === "object") {
      const sub = diff(v, rule)
      if (Object.keys(sub).length) out[k] = sub
    } else {
      const nv = relabel(v, rule)
      if (nv !== v) out[k] = nv
    }
  }
  return out
}

const count = (o) => Object.values(o).reduce((n, v) => n + (v && typeof v === "object" ? count(v) : 1), 0)

for (const app of ["vendor", "admin"]) {
  const dicts = dictionaries(app)
  for (const lang of ["en", "ar"]) {
    const labels = diff(dicts[lang], RULES[app][lang])
    writeFileSync(join(root, "apps", app, "src", "i18n", `labels.${lang}.json`), JSON.stringify(labels, null, 2) + "\n")
    console.log(`${app} ${lang}: ${count(labels)} strings relabelled`)
  }
}
