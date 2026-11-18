import { cache } from "react"

const BACKEND = process.env.MEDUSA_BACKEND_URL || process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string

export type PublicPlugins = {
  google_analytics: { measurement_id: string } | null
  meta_pixel: { pixel_id: string } | null
  tawk: { property_id: string; widget_id: string } | null
  moyasar: { publishable_key: string; methods: string[] } | null
}

const NONE: PublicPlugins = { google_analytics: null, meta_pixel: null, tawk: null, moyasar: null }

/** Plugins the admin switched on for this site (Admin → Plugins). No secrets. Cached for a minute. */
export const getPublicPlugins = cache(async (): Promise<PublicPlugins> => {
  try {
    const res = await fetch(`${BACKEND}/store/plugins`, { headers: { "x-publishable-api-key": PUBLISHABLE_KEY }, next: { revalidate: 60 } })
    if (!res.ok) return NONE
    return ((await res.json()).plugins as PublicPlugins) ?? NONE
  } catch {
    return NONE
  }
})
