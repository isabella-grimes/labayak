import { MedusaError } from "@medusajs/framework/utils"

/** Small JSON fetch wrapper with readable errors for the BNPL providers. */
export async function bnplRequest<T = any>(
  provider: string,
  url: string,
  init: { method?: string; token: string; body?: unknown }
): Promise<T> {
  const res = await fetch(url, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${init.token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })

  const text = await res.text()
  let json: any = undefined
  try {
    json = text ? JSON.parse(text) : undefined
  } catch {
    json = { raw: text }
  }

  if (!res.ok) {
    const detail =
      json?.message ??
      json?.error ??
      json?.errors?.[0]?.message ??
      (typeof json?.raw === "string" ? json.raw.slice(0, 200) : res.statusText)
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `${provider} API error (${res.status}): ${detail}`
    )
  }

  return json as T
}

/** Medusa v2 amounts are in major units (e.g. 1250.5 SAR). */
export const toMoney = (amount: unknown): number =>
  Math.round(Number(amount) * 100) / 100

export type BnplCheckoutData = {
  /** cart id, sent to the provider as the merchant order reference */
  reference_id?: string
  lang?: "ar" | "en"
  buyer?: { name?: string; email?: string; phone?: string }
  shipping_address?: {
    first_name?: string
    last_name?: string
    city?: string
    address?: string
    zip?: string
    country_code?: string
  }
  items?: {
    title: string
    quantity: number
    unit_price: number
    reference_id?: string
    sku?: string
    category?: string
  }[]
  registered_since?: string
  success_url?: string
  cancel_url?: string
  failure_url?: string
}

const CLIENT_KEYS = ["reference_id", "lang", "buyer", "shipping_address", "items", "registered_since", "success_url", "cancel_url", "failure_url"] as const

/**
 * Only what the storefront may send. Provider-owned fields (payment or order
 * ids, amounts, checkout links) are set by the server when it creates the
 * session; a browser that sends them, for example the id of another order it
 * already paid, must not get them stored.
 */
export function clientCheckoutData(data: unknown): BnplCheckoutData {
  const src = (data ?? {}) as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const k of CLIENT_KEYS) if (src[k] !== undefined) out[k] = src[k]
  return out as BnplCheckoutData
}

/** The provider's amount matches what we asked for (same currency, to the halala). */
export function sameAmount(expected: unknown, expectedCurrency: unknown, actual: unknown, actualCurrency: unknown) {
  const a = Math.round(Number(expected) * 100)
  const b = Math.round(Number(actual) * 100)
  return Number.isFinite(a) && a > 0 && a === b && String(expectedCurrency ?? "").toUpperCase() === String(actualCurrency ?? "").toUpperCase()
}
