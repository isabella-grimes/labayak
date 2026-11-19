import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"

/**
 * Plugin secrets (API keys, tokens) are stored encrypted with AES-256-GCM.
 * The key comes from PLUGIN_SECRETS_KEY in the server's .env (any long random
 * string; `openssl rand -base64 32`). Without it, a key is derived from
 * COOKIE_SECRET so a fresh install still works, but then changing
 * COOKIE_SECRET makes saved plugin secrets unreadable: set PLUGIN_SECRETS_KEY
 * in production.
 */
const PREFIX = "enc:v1:"

function key() {
  const base = process.env.PLUGIN_SECRETS_KEY || (process.env.COOKIE_SECRET ? `cookie:${process.env.COOKIE_SECRET}` : "")
  if (!base) throw new Error("Set PLUGIN_SECRETS_KEY in the server's .env to store plugin keys")
  return createHash("sha256").update(`labayak-plugins:${base}`).digest()
}

export const isEncrypted = (v: unknown): v is string => typeof v === "string" && v.startsWith(PREFIX)

export function encryptSecret(plain: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key(), iv)
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()])
  return PREFIX + [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64")).join(".")
}

/** Returns null when the value can't be decrypted (wrong key or tampered). */
export function decryptSecret(stored: string): string | null {
  if (!isEncrypted(stored)) return stored
  try {
    const [iv, tag, data] = stored.slice(PREFIX.length).split(".").map((s) => Buffer.from(s, "base64"))
    const d = createDecipheriv("aes-256-gcm", key(), iv)
    d.setAuthTag(tag)
    return Buffer.concat([d.update(data), d.final()]).toString("utf8")
  } catch {
    return null
  }
}

/** What the panel may show of a secret: never the whole value. */
export const maskSecret = (v: string) => (v.length <= 8 ? "••••••" : `${v.slice(0, 4)}••••${v.slice(-4)}`)
