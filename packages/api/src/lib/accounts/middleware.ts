import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getRequestMode } from "../channels"

/** Metadata keys only Labayak (the server or an admin) may set. */
const PROTECTED_KEYS = ["account_type", "agency_status", "agency_note", "agency_reviewed_at"]

function scrub(meta: unknown) {
  if (!meta || typeof meta !== "object") {
    return {}
  }
  const copy = { ...(meta as Record<string, unknown>) }
  for (const k of PROTECTED_KEYS) delete copy[k]
  return copy
}

function setMetadata(req: MedusaRequest, metadata: Record<string, unknown>) {
  const body = (req.body ?? {}) as Record<string, unknown>
  body.metadata = metadata
  req.body = body
  const validated = (req as any).validatedBody
  if (validated && typeof validated === "object") {
    validated.metadata = metadata
  }
}

/**
 * POST /store/customers: the site decides the account type, never the
 * browser. Signing up on the agents site creates an agency account waiting
 * for admin approval; on the customer site, an individual account.
 */
export async function tagNewCustomer(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  const mode = await getRequestMode(req as any)
  const meta = scrub(((req.body ?? {}) as Record<string, unknown>).metadata)
  setMetadata(
    req,
    mode === "b2b"
      ? { ...meta, account_type: "agency", agency_status: "pending" }
      : { ...meta, account_type: "individual" }
  )
  next()
}

/** POST /store/customers/me: customers can't change their own account type or approval. */
export async function protectAccountType(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  const body = (req.body ?? {}) as Record<string, unknown>
  if (body.metadata !== undefined) {
    setMetadata(req, scrub(body.metadata))
  }
  next()
}
