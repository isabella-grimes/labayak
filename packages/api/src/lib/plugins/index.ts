import { MedusaError } from "@medusajs/framework/utils"
import { PLATFORM_SETTING_MODULE, PlatformSettingModuleService } from "../../modules/platform-setting"
import { decryptSecret, encryptSecret, maskSecret } from "./crypto"
import { PLUGINS, pluginDef, type PluginDef, type PluginField } from "./registry"

export { PLUGINS, pluginDef } from "./registry"

type Container = { resolve: (k: string) => any }
type Stored = { enabled: boolean; config: Record<string, unknown>; updated_at?: string; updated_by?: string | null }
export type PluginConfig = Record<string, any>

const KEY = (id: string) => `plugin:${id}`
const TTL_MS = 15_000
let cache: Record<string, Stored> = {}
let loadedAt = 0

const svc = (c: Container): PlatformSettingModuleService => c.resolve(PLATFORM_SETTING_MODULE)

async function loadAll(container: Container, force = false) {
  if (!force && Date.now() - loadedAt < TTL_MS) return cache
  try {
    const rows = await svc(container).listPlatformSettings({ key: PLUGINS.map((p) => KEY(p.id)) })
    const next: Record<string, Stored> = {}
    for (const r of rows) next[r.key.slice("plugin:".length)] = r.value as unknown as Stored
    cache = next
    loadedAt = Date.now()
  } catch {
    // Keep the last known state if the database can't be read.
  }
  return cache
}

const defaults = (def: PluginDef) => Object.fromEntries(def.fields.filter((f) => f.default !== undefined).map((f) => [f.key, f.default]))

/**
 * A plugin's settings with secrets decrypted, or null when it is off or
 * incomplete. Server-side only: never send this to a browser.
 */
export async function activePlugin(container: Container, id: string): Promise<PluginConfig | null> {
  const def = pluginDef(id)
  const s = (await loadAll(container))[id]
  if (!def || !s?.enabled) return null
  const out: PluginConfig = { ...defaults(def) }
  for (const f of def.fields) {
    const v = s.config?.[f.key]
    if (v === undefined || v === null || v === "") continue
    out[f.key] = f.type === "secret" ? decryptSecret(String(v)) : v
  }
  return missing(def, out).length ? null : out
}

const missing = (def: PluginDef, cfg: PluginConfig) =>
  def.fields.filter((f) => f.required && (cfg[f.key] === undefined || cfg[f.key] === null || cfg[f.key] === "")).map((f) => f.label)

/** What Admin → Plugins shows: values, but secrets only as "set" with a masked preview. */
export async function adminPluginsView(container: Container) {
  const all = await loadAll(container, true)
  return PLUGINS.map((def) => {
    const s = all[def.id]
    const config: Record<string, unknown> = { ...defaults(def) }
    const secrets: Record<string, { set: boolean; preview: string | null; readable: boolean }> = {}
    for (const f of def.fields) {
      const v = s?.config?.[f.key]
      if (f.type === "secret") {
        const plain = typeof v === "string" && v ? decryptSecret(v) : null
        secrets[f.key] = { set: Boolean(v), preview: plain ? maskSecret(plain) : null, readable: !v || plain !== null }
      } else if (v !== undefined) {
        config[f.key] = v
      }
    }
    const merged = { ...config, ...Object.fromEntries(Object.entries(secrets).map(([k, v]) => [k, v.set ? "set" : ""])) }
    return {
      ...def,
      enabled: Boolean(s?.enabled),
      config,
      secrets,
      missing: missing(def, merged),
      updated_at: s?.updated_at ?? null,
    }
  })
}

function clean(f: PluginField, v: unknown): unknown {
  if (v === null || v === undefined || v === "") return null
  switch (f.type) {
    case "boolean":
      return v === true || v === "true"
    case "number": {
      const n = Number(v)
      if (!Number.isFinite(n)) throw new MedusaError(MedusaError.Types.INVALID_DATA, `${f.label} must be a number`)
      return n
    }
    case "select":
      if (!f.options!.some((o) => o.value === v)) throw new MedusaError(MedusaError.Types.INVALID_DATA, `${f.label}: choose one of the options`)
      return v
    case "multiselect": {
      const list = Array.isArray(v) ? v.filter((x) => f.options!.some((o) => o.value === x)) : []
      return [...new Set(list)]
    }
    default: {
      const t = String(v).trim()
      if (t.length > 2000) throw new MedusaError(MedusaError.Types.INVALID_DATA, `${f.label} is too long`)
      return t
    }
  }
}

/**
 * Save a plugin. Secrets: a new value replaces the stored one (encrypted);
 * leaving it out keeps it; `null` removes it. Turning a plugin on needs every
 * required field.
 */
export async function savePlugin(
  container: Container,
  id: string,
  input: { enabled?: boolean; config?: Record<string, unknown>; secrets?: Record<string, string | null> },
  by: string | null
) {
  const def = pluginDef(id)
  if (!def) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Unknown plugin")
  const rows = await svc(container).listPlatformSettings({ key: KEY(id) })
  const current = (rows[0]?.value as unknown as Stored) ?? { enabled: false, config: {} }
  const config: Record<string, unknown> = { ...(current.config ?? {}) }
  for (const f of def.fields) {
    if (f.type === "secret") {
      if (input.secrets && f.key in input.secrets) {
        const v = input.secrets[f.key]
        config[f.key] = v === null || v === "" ? null : encryptSecret(String(v).trim())
      }
    } else if (input.config && f.key in input.config) {
      config[f.key] = clean(f, input.config[f.key])
    }
  }
  const enabled = input.enabled ?? current.enabled
  if (enabled) {
    const check: PluginConfig = { ...defaults(def), ...Object.fromEntries(Object.entries(config).filter(([, v]) => v !== null && v !== "")) }
    const gaps = missing(def, check)
    if (gaps.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, `Fill in ${gaps.join(", ")} before switching ${def.name} on`)
  }
  const value: Stored = { enabled, config, updated_at: new Date().toISOString(), updated_by: by }
  if (rows[0]) await svc(container).updatePlatformSettings({ id: rows[0].id, value: value as any, updated_by: by })
  else await svc(container).createPlatformSettings({ key: KEY(id), value: value as any, updated_by: by })
  await loadAll(container, true)
}

/** Settings a storefront may see (no secrets): analytics IDs, chat widget, Moyasar's publishable key. */
export async function publicPlugins(container: Container, site: "b2b" | "b2c") {
  const on = async (id: string) => {
    const cfg = await activePlugin(container, id)
    return cfg && (!("sites" in cfg) || (cfg.sites as string[]).includes(site)) ? cfg : null
  }
  const [ga, pixel, tawk, moyasar] = await Promise.all([on("google_analytics"), on("meta_pixel"), on("tawk"), activePlugin(container, "moyasar")])
  return {
    google_analytics: ga ? { measurement_id: String(ga.measurement_id) } : null,
    meta_pixel: pixel ? { pixel_id: String(pixel.pixel_id) } : null,
    tawk: tawk ? { property_id: String(tawk.property_id), widget_id: String(tawk.widget_id || "default") } : null,
    moyasar: moyasar && site === "b2c" ? { publishable_key: String(moyasar.publishable_key), methods: moyasar.methods as string[] } : null,
  }
}

/** Record what a plugin did (shown in Admin → Plugins). Never throws. */
export async function logPlugin(
  container: Container,
  entry: { plugin_id: string; event: string; status: "ok" | "error" | "skipped"; ref?: string | null; message?: string | null; external_id?: string | null }
) {
  try {
    await svc(container).createPluginLogs({ ...entry, ref: entry.ref ?? null, message: entry.message?.slice(0, 1000) ?? null, external_id: entry.external_id ?? null })
  } catch {
    // Logging must never break the action it describes.
  }
}

/** JSON over HTTP with a timeout, for plugins talking to outside services. */
export async function http(url: string, init: RequestInit & { timeoutMs?: number } = {}) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(init.timeoutMs ?? 15_000) })
  const text = await res.text()
  let json: any = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }
  return { ok: res.ok, status: res.status, json, text }
}
