import { MedusaError } from "@medusajs/framework/utils"
import type { ServiceTypeField } from "../../modules/provider-catalog"

/**
 * Checks a listing's `details` against its service type's field definitions:
 * keeps only known keys, coerces numbers, checks select options and required
 * fields. Returns the cleaned object.
 */
export function cleanListingDetails(
  fields: ServiceTypeField[] | null | undefined,
  details: Record<string, unknown> | null | undefined
) {
  const out: Record<string, string | number> = {}
  for (const f of fields ?? []) {
    const raw = details?.[f.key]
    const empty = raw === undefined || raw === null || raw === ""
    if (empty) {
      if (f.required) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, `${f.label} is required`)
      }
      continue
    }
    if (f.type === "number") {
      const n = Number(raw)
      if (!Number.isFinite(n) || n < 0) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, `${f.label} must be a positive number`)
      }
      out[f.key] = n
    } else if (f.type === "select") {
      const v = String(raw)
      if (!f.options?.some((o) => o.value === v)) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, `${f.label}: invalid choice "${v}"`)
      }
      out[f.key] = v
    } else {
      out[f.key] = String(raw).slice(0, 300)
    }
  }
  return out
}

export function assertPricingUnit(allowed: unknown, unit: string) {
  const list = Array.isArray(allowed) && allowed.length ? (allowed as string[]) : null
  if (list && !list.includes(unit)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Pricing unit must be one of: ${list.join(", ")}`
    )
  }
}
