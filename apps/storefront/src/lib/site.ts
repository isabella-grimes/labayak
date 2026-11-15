/**
 * One storefront codebase, two sites:
 *   - b2c: the public Labayak site for pilgrims and families
 *   - b2b: the agents site for Umrah agencies (prepaid wallet only)
 * Each deployment sets NEXT_PUBLIC_LABAYAK_MODE and its own publishable key
 * (which ties it to its sales channel on the backend). The backend enforces
 * the rules; this file only shapes what each site shows.
 */
export type SiteMode = "b2b" | "b2c"

export const SITE_MODE: SiteMode = process.env.NEXT_PUBLIC_LABAYAK_MODE === "b2b" ? "b2b" : "b2c"
export const IS_AGENTS_SITE = SITE_MODE === "b2b"

/** Link to the other site (agents ↔ customers), if configured. */
export const OTHER_SITE_URL = process.env.NEXT_PUBLIC_OTHER_SITE_URL || ""

/**
 * Fallback only: the live list comes from the backend (Admin → Integrations,
 * GET /store/site-config). Matches the backend defaults.
 */
export const PAYMENT_PROVIDERS_BY_MODE: Record<SiteMode, string[]> = {
  b2b: ["pp_wallet_wallet"],
  b2c: ["pp_stripe_stripe", "pp_tabby_tabby", "pp_tamara_tamara", "pp_bank_transfer_bank_transfer", "pp_wallet_wallet"],
}

export const sitePaymentProviders = () => PAYMENT_PROVIDERS_BY_MODE[SITE_MODE]

/** Order in which payment methods are listed at checkout. */
export const PAYMENT_DISPLAY_ORDER = [
  "pp_stripe_stripe",
  "pp_tabby_tabby",
  "pp_tamara_tamara",
  "pp_bank_transfer_bank_transfer",
  "pp_wallet_wallet",
]

/**
 * Cookie names per site, so the two sites never share a session or cart
 * when they run on the same host (e.g. localhost:3000 and :3001).
 */
export const cookieName = (base: string) => (IS_AGENTS_SITE ? `${base}_b2b` : base)
