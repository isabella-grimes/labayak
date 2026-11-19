import { PLATFORM_SETTING_MODULE, PlatformSettingModuleService } from "../../modules/platform-setting"
import { decryptSecret, encryptSecret, isEncrypted } from "../plugins/crypto"

/**
 * Integration settings the admin controls from the panel (Admin → Integrations),
 * stored in the database:
 *   - hotels / flights search: on or off, the LiteAPI key, markups
 *   - which payment methods each site offers
 * Values left empty fall back to the server's environment (.env).
 *
 * Gateway secret keys for Stripe, Tabby and Tamara are NOT stored here: those
 * gateways are wired in when the server starts, so their keys stay in the
 * server's .env and the panel only switches the methods on or off per site.
 */
export type SiteMode = "b2b" | "b2c"

export const PAYMENT_METHODS = [
  { id: "pp_wallet_wallet", name: "Wallet (prepaid balance)" },
  { id: "pp_bank_transfer_bank_transfer", name: "Bank transfer per order" },
  { id: "pp_stripe_stripe", name: "Card (Stripe)" },
  { id: "pp_tabby_tabby", name: "Tabby" },
  { id: "pp_tamara_tamara", name: "Tamara" },
] as const

const METHOD_IDS = PAYMENT_METHODS.map((m) => m.id) as string[]

export type IntegrationSettings = {
  hotels: { enabled: boolean; api_key: string | null; markup_b2b: number | null; markup_b2c: number | null }
  flights: { enabled: boolean }
  payments: Record<SiteMode, string[]>
  // Emails go out only when the server has SMTP details in .env.
  email: { enabled: boolean; from_name: string | null; admin_email: string | null }
}

export const DEFAULT_SETTINGS: IntegrationSettings = {
  hotels: { enabled: true, api_key: null, markup_b2b: null, markup_b2c: null },
  flights: { enabled: true },
  payments: {
    b2b: ["pp_wallet_wallet"],
    b2c: ["pp_wallet_wallet", "pp_stripe_stripe", "pp_tabby_tabby", "pp_tamara_tamara", "pp_bank_transfer_bank_transfer"],
  },
  email: { enabled: true, from_name: "Labayak", admin_email: null },
}

const KEY = "integrations"
const TTL_MS = 15_000
let snapshot: IntegrationSettings = DEFAULT_SETTINGS
let loadedAt = 0

type Container = { resolve: (k: string) => any }

const pct = (v: unknown) => {
  const n = v === null || v === undefined || v === "" ? NaN : Number(v)
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null
}
const methods = (v: unknown, fallback: string[]) => {
  const list = Array.isArray(v) ? [...new Set(v.filter((x): x is string => METHOD_IDS.includes(x as string)))] : fallback
  return list.length ? list : fallback
}

function normalise(raw: any): IntegrationSettings {
  const d = DEFAULT_SETTINGS
  return {
    hotels: {
      enabled: raw?.hotels?.enabled ?? d.hotels.enabled,
      // Stored encrypted (like plugin keys); older plain values still read.
      api_key: typeof raw?.hotels?.api_key === "string" && raw.hotels.api_key.trim() ? decryptSecret(raw.hotels.api_key.trim()) : null,
      markup_b2b: pct(raw?.hotels?.markup_b2b),
      markup_b2c: pct(raw?.hotels?.markup_b2c),
    },
    flights: { enabled: raw?.flights?.enabled ?? d.flights.enabled },
    payments: {
      b2b: methods(raw?.payments?.b2b, d.payments.b2b),
      b2c: methods(raw?.payments?.b2c, d.payments.b2c),
    },
    email: {
      enabled: raw?.email?.enabled ?? d.email.enabled,
      from_name: text(raw?.email?.from_name, 80) ?? d.email.from_name,
      admin_email: typeof raw?.email?.admin_email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.email.admin_email.trim()) ? raw.email.admin_email.trim() : null,
    },
  }
}

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null)

/** Reads the settings (cached briefly). Call at the start of a request or job. */
export async function loadSettings(container: Container, force = false): Promise<IntegrationSettings> {
  if (!force && Date.now() - loadedAt < TTL_MS) {
    return snapshot
  }
  try {
    const svc: PlatformSettingModuleService = container.resolve(PLATFORM_SETTING_MODULE)
    const [row] = await svc.listPlatformSettings({ key: KEY })
    snapshot = normalise(row?.value)
    loadedAt = Date.now()
  } catch {
    // Keep the last known settings if the database can't be read.
  }
  return snapshot
}

/** The settings as last loaded. Synchronous, for code without a container at hand. */
export const settings = () => snapshot

export async function saveSettings(container: Container, next: unknown, adminId?: string) {
  const svc: PlatformSettingModuleService = container.resolve(PLATFORM_SETTING_MODULE)
  const plain = normalise(next)
  const value = { ...plain, hotels: { ...plain.hotels, api_key: plain.hotels.api_key && !isEncrypted(plain.hotels.api_key) ? encryptSecret(plain.hotels.api_key) : plain.hotels.api_key } }
  const [row] = await svc.listPlatformSettings({ key: KEY })
  if (row) {
    await svc.updatePlatformSettings({ id: row.id, value: value as any, updated_by: adminId ?? null })
  } else {
    await svc.createPlatformSettings({ key: KEY, value: value as any, updated_by: adminId ?? null })
  }
  return loadSettings(container, true)
}

/** The LiteAPI key in use: the one saved in the panel, else the server's .env. */
export const liteApiKey = () => settings().hotels.api_key || process.env.LITEAPI_KEY || ""

export const allowedPaymentProviders = (mode: SiteMode) => settings().payments[mode]

/** Which gateways the server has keys for (they are read from .env at start-up). */
export function gatewayStatus() {
  return {
    pp_wallet_wallet: true,
    pp_bank_transfer_bank_transfer: Boolean(process.env.LABAYAK_BANK_NAME),
    pp_stripe_stripe: Boolean(process.env.STRIPE_API_KEY),
    pp_tabby_tabby: Boolean(process.env.TABBY_SECRET_KEY && process.env.TABBY_MERCHANT_CODE),
    pp_tamara_tamara: Boolean(process.env.TAMARA_API_TOKEN),
  } as Record<string, boolean>
}

const mask = (key: string) => (key.length <= 8 ? "••••" : `${key.slice(0, 5)}••••${key.slice(-4)}`)

/** What the admin panel sees: never the full API key. */
export function adminView() {
  const s = settings()
  const key = liteApiKey()
  return {
    hotels: {
      enabled: s.hotels.enabled,
      key_set: Boolean(key),
      key_preview: key ? mask(key) : null,
      key_source: s.hotels.api_key ? "panel" : process.env.LITEAPI_KEY ? "server" : null,
      sandbox: key.startsWith("sand_"),
      markup_b2b: s.hotels.markup_b2b,
      markup_b2c: s.hotels.markup_b2c,
    },
    flights: s.flights,
    payments: s.payments,
    payment_methods: PAYMENT_METHODS.map((m) => ({ ...m, configured: gatewayStatus()[m.id] })),
    email: {
      ...s.email,
      smtp_configured: Boolean(process.env.SMTP_HOST && process.env.EMAIL_FROM),
      from_address: process.env.EMAIL_FROM || null,
      smtp_host: process.env.SMTP_HOST || null,
    },
  }
}
