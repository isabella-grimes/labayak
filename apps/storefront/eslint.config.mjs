import nextVitals from "eslint-config-next/core-web-vitals"

/** Next.js's recommended rules (React, hooks, accessibility, Core Web Vitals). */
const config = [
  ...nextVitals,
  { ignores: [".next/**", ".next-agents/**", "node_modules/**", "next-env.d.ts"] },
  {
    rules: {
      // A render-performance hint, not a bug: several form and checkout
      // components sync state from props in an effect. Reported as warnings
      // until those components are rebuilt in the redesign.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]

export default config
