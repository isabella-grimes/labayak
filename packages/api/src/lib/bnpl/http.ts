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
