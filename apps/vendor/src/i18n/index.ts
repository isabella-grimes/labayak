import en from "./en.json"
import labelsEn from "./labels.en.json"
import labelsAr from "./labels.ar.json"

/**
 * Deep-merged over Mercur's built-in panel text. labels.*.json say "Team"
 * where Mercur says store / vendor / seller (built by tools/build-team-labels.mjs).
 */
const i18nResources = {
  en: {
    translation: { ...labelsEn, ...en },
  },
  ar: {
    translation: labelsAr,
  },
}

export default i18nResources
