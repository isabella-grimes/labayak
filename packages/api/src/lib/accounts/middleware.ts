import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { getRequestMode } from "../channels"

/** Metadata keys only Labayak (the server or an admin) may set. */
const PROTECTED_KEYS = ["account_type", "agency_status", "agency_note", "agency_reviewed_at", "agency_department_id", "agency_created_by"]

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
 * browser. Only the customer site allows sign-up, and it always creates an
 * individual account. The agents site refuses it.
 */
export async function tagNewCustomer(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  const mode = await getRequestMode(req as any)
  // Agency logins are created by a Labayak admin (POST /admin/agencies).
  if (mode === "b2b") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Agency accounts are created by Labayak. Please contact us for a login.")
  }
  const meta = scrub(((req.body ?? {}) as Record<string, unknown>).metadata)
  setMetadata(req, { ...meta, account_type: "individual" })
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
