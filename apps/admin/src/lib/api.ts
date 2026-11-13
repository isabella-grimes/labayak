import { getAuthHeaders } from "@mercurjs/admin"

declare const __BACKEND_URL__: string

/** Thin fetch helper for Labayak's custom admin routes (/admin/wallet/*). */
export async function adminApi<T = any>(
  path: string,
  init: { method?: string; body?: unknown } = {}
): Promise<T> {
  const headers = await getAuthHeaders()
  const res = await fetch(`${__BACKEND_URL__}${path}`, {
    method: init.method ?? "GET",
    credentials: "omit",
    headers: { ...headers, "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(json?.message ?? `Request failed (${res.status})`)
  }
  return json as T
}

export const formatSar = (amount: number | string) =>
  new Intl.NumberFormat("en-SA", {
    style: "currency",
    currency: "SAR",
    minimumFractionDigits: 2,
  }).format(Number(amount))
