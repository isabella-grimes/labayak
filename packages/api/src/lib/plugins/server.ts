import { Modules } from "@medusajs/framework/utils"

/**
 * "Server plugins": official Medusa modules and Mercur blocks. They are wired
 * when the server starts (medusa-config.ts), so they are switched on with the
 * server's .env, not from the panel. Admin → Plugins shows their state.
 */
type Container = { resolve: (k: string, o?: any) => any }

const has = (c: Container, key: string) => {
  try {
    return Boolean(c.resolve(key, { allowUnregistered: true }))
  } catch {
    return false
  }
}

export function serverPlugins(container: Container) {
  const redis = Boolean(process.env.REDIS_URL) && process.env.MEDUSA_REDIS_MODULES !== "false"
  return [
    {
      id: "medusa-redis",
      name: "Redis events, workflows, locks and cache",
      source: "Medusa",
      active: redis,
      summary: "Official Medusa modules (event-bus-redis, workflow-engine-redis, locking-redis, cache-redis). Background jobs and the wallet's per-agency lock survive restarts and work across several server processes.",
      how: "On when REDIS_URL is set (the installer sets it). MEDUSA_REDIS_MODULES=false turns them off.",
    },
    {
      id: "medusa-file-s3",
      name: "S3 file storage",
      source: "Medusa",
      active: Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY),
      summary: "Uploads (service photos, receipts, private documents) go to S3-compatible storage instead of the server's disk.",
      how: "Set S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_REGION, S3_FILE_URL (and S3_ENDPOINT for non-AWS) in the server's .env, then restart. The bucket must honour private objects (ACLs enabled). Move existing files from the uploads folder first.",
    },
    {
      id: "medusa-analytics-posthog",
      name: "PostHog analytics (server events)",
      source: "Medusa",
      active: has(container, Modules.ANALYTICS),
      summary: "Medusa's Analytics module sends business events to PostHog: booking_created, payment_confirmed, purchase_paid, topup_approved.",
      how: "Set POSTHOG_EVENTS_KEY (and POSTHOG_HOST if not the EU cloud) in the server's .env, then restart.",
    },
    {
      id: "mercur-messaging",
      name: "Messages",
      source: "Mercur block",
      active: true,
      summary: "Agent ↔ department chat with content filters and admin oversight (Admin → Messages).",
      how: "Installed. Needs REDIS_URL.",
    },
    {
      id: "mercur-others",
      name: "Other Mercur blocks",
      source: "Mercur block",
      active: false,
      summary:
        "Not installed because they don't fit Labayak today: product import/export, wishlist, Algolia and Meilisearch search work on shop products (Labayak sells services and packages); requests reviews product and category requests; vendor-chat needs a paid TalkJS account; vendor-notifications targets an older panel (Labayak's departments have their own Notifications page).",
      how: "Re-check with `bunx @mercurjs/cli search` when Mercur adds blocks.",
    },
  ]
}

/** Send a business event to the Analytics module if one is configured. Never throws. */
export function trackEvent(container: Container, event: string, actorId: string | null | undefined, properties: Record<string, unknown> = {}) {
  let analytics: any
  try {
    analytics = container.resolve(Modules.ANALYTICS, { allowUnregistered: true })
  } catch {
    return
  }
  if (!analytics) return
  Promise.resolve(analytics.track({ event, actor_id: actorId ?? undefined, properties })).catch(() => undefined)
}
