import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { createRequire } from 'node:module'
import { trimDashboardLocales } from '../../tools/vite-trim-dashboard-locales'

// createRequire (not a static import): the plugin's ESM build can't dynamic-require
// medusa-config.ts, so it silently falls back to base "/" and 404s panel assets.
const require = createRequire(import.meta.url)
const { mercurDashboardPlugin } = require('@mercurjs/dashboard-sdk/vite')

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Baked into the panel at build time. For a backend-served production build
  // (e.g. Medusa Cloud) set it to the deployed backend origin so API calls are
  // same-origin; it defaults to http://localhost:9000 for development.
  const backendUrl = env.VITE_MERCUR_BACKEND_URL || env.MERCUR_BACKEND_URL
  // On its own domain (team.labayak.com) the Team panel lives at the root:
  // TEAM_PANEL_BASE=/ builds it for that. Unset, it stays at /team on the API
  // (development, and servers without the team domain).
  const teamBase = env.TEAM_PANEL_BASE
  const base = teamBase ? (teamBase.endsWith('/') ? teamBase : `${teamBase}/`) : '/team/'

  return {
    plugins: [
      // English and Arabic only: the other 27 languages were ~7 MB of every first load.
      trimDashboardLocales(['en', 'ar']),
      react(),
      mercurDashboardPlugin({
        medusaConfigPath: '../../packages/api/medusa-config.ts',
        // Team panel: name and Labayak's gold mark on the login screen and in the sidebar (public/labayak-icon.png).
        name: 'Labayak',
        logo: `${base}labayak-icon.png`,
        ...(backendUrl ? { backendUrl } : {}),
      }),
      // Runs after the Mercur plugin, so this base wins over the /team path it
      // reads from medusa-config.
      ...(teamBase
        ? [{ name: 'labayak-team-domain', config: () => ({ base, define: { __BASE__: JSON.stringify(base) } }) }]
        : []),
    ],
  }
})
