import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import type { ICacheService } from "@medusajs/framework/types"
import { getRequestMode, type ChannelMode } from "../channels"

/**
 * Runs fn while holding a lock on key, so two requests can't act on the same
 * record at once (double approvals, double refunds, overselling seats). The
 * second request waits, then sees the state the first one left.
 */
export async function withLock<T>(scope: MedusaRequest["scope"], key: string, fn: () => Promise<T>): Promise<T> {
  const locking = scope.resolve(Modules.LOCKING)
  return locking.execute(key, fn, { timeout: 30 })
}

/**
 * Which price list a signed-in buyer gets. Trade (B2B) prices go only to an
 * approved agency, whichever site key the browser sends; everyone else,
 * including suspended agencies, gets customer-site prices.
 */
export async function pricingMode(req: MedusaRequest): Promise<ChannelMode> {
  const site = await getRequestMode(req as any)
  if (site !== "b2b") return "b2c"
  const id = (req as any).auth_context?.actor_id as string | undefined
  if (!id) return "b2c"
  const c = await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(id, { select: ["id", "metadata"] }).catch(() => null)
  const m = (c?.metadata ?? {}) as Record<string, unknown>
  return m.account_type === "agency" && m.agency_status === "approved" ? "b2b" : "b2c"
}

/** Only http(s) links are kept (no javascript:, data: …). */
export const isHttpUrl = (v: string) => {
  try {
    const u = new URL(v)
    return u.protocol === "https:" || u.protocol === "http:"
  } catch {
    return false
  }
}

/**
 * The visitor's address. Behind Caddy (on this machine) it is the address
 * Caddy puts last in X-Forwarded-For; Caddy drops what a browser sends there.
 */
export function clientIp(req: MedusaRequest) {
  const remote = (req.socket?.remoteAddress ?? "").replace(/^::ffff:/, "")
  const local = remote === "127.0.0.1" || remote === "::1"
  const fwd = String(req.headers["x-forwarded-for"] ?? "").split(",").map((s) => s.trim()).filter(Boolean)
  return local && fwd.length ? fwd[fwd.length - 1] : remote || "unknown"
}

type Limit = { bucket: string; max: number; windowSec: number; by?: (req: MedusaRequest) => string | undefined }

/**
 * Fixed-window rate limit kept in the cache module (Redis in production).
 * Over the limit the request gets 429 with Retry-After.
 */
export function rateLimit(...limits: Limit[]) {
  return async (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
    if (process.env.RATE_LIMITS === "off") return next()
    try {
      const cache = req.scope.resolve<ICacheService>(Modules.CACHE)
      const ip = clientIp(req)
      for (const l of limits) {
        const who = l.by ? l.by(req) : ip
        if (!who) continue
        const window = Math.floor(Date.now() / 1000 / l.windowSec)
        const k = `rl:${l.bucket}:${who}:${window}`
        const n = Number((await cache.get<number>(k)) ?? 0) + 1
        await cache.set(k, n, l.windowSec)
        if (n > l.max) {
          const retry = l.windowSec - (Math.floor(Date.now() / 1000) % l.windowSec)
          res.setHeader("Retry-After", String(retry))
          return res.status(429).json({ type: "too_many_requests", message: `Too many attempts. Try again in ${Math.ceil(retry / 60)} minute(s).` })
        }
      }
    } catch {
      // The limiter must never take the site down: if the cache fails, carry on.
    }
    next()
  }
}

/** Lower-cased email from a login or reset body, to limit attempts per account too. */
export const bodyEmail = (req: MedusaRequest) => {
  const e = (req.body as any)?.email ?? (req.body as any)?.identifier
  return typeof e === "string" ? e.trim().toLowerCase().slice(0, 200) : undefined
}

export const notAllowed = (msg: string) => new MedusaError(MedusaError.Types.NOT_ALLOWED, msg)

/**
 * A suspended agency can't sign in, and an agency suspended while signed in
 * can't move money or book: its open session stops working for wallet,
 * hotel and booking requests at once.
 */
async function suspendedAgency(scope: MedusaRequest["scope"], filter: { id?: string; email?: string }) {
  const customers = await scope.resolve(Modules.CUSTOMER).listCustomers(filter as any, { select: ["id", "metadata"], take: 5 })
  return customers.some((c) => {
    const m = (c.metadata ?? {}) as Record<string, unknown>
    return m.account_type === "agency" && m.agency_status !== "approved"
  })
}

export async function blockSuspendedLogin(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const email = bodyEmail(req)
  if (email && (await suspendedAgency(req.scope, { email }).catch(() => false))) {
    return res.status(403).json({ type: "not_allowed", message: "This agency account is suspended. Please contact Labayak." })
  }
  next()
}

export async function blockSuspendedSession(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const id = (req as any).auth_context?.actor_id as string | undefined
  if (id && (req as any).auth_context?.actor_type === "customer" && (await suspendedAgency(req.scope, { id }).catch(() => false))) {
    return res.status(403).json({ type: "not_allowed", message: "This agency account is suspended. Please contact Labayak." })
  }
  next()
}
