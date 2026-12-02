import { getAuthHeaders } from "@mercurjs/vendor"

declare const __BACKEND_URL__: string

/** Fetch helper for Labayak's custom routes. Sends the member token and selected seller. */
export async function vendorApi<T = any>(
  path: string,
  init: { method?: string; body?: unknown; auth?: boolean } = {}
): Promise<T> {
  const headers = init.auth === false ? {} : await getAuthHeaders()
  const res = await fetch(`${__BACKEND_URL__}${path}`, {
    method: init.method ?? "GET",
    credentials: "omit",
    headers: { ...(headers as Record<string, string>), "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(json?.message ?? `Request failed (${res.status})`)
  }
  return json as T
}

/**
 * Opens a signed-in download (e.g. a provider document) in a new tab. A
 * plain link can't send the sign-in, so the file is fetched and shown from
 * memory. The tab is opened first so pop-up blockers allow it.
 */
/** Fetches a signed-in file (e.g. a chat photo) as a Blob. */
export async function fetchPrivateBlob(path: string): Promise<Blob> {
  const res = await fetch(`${__BACKEND_URL__}${path}`, { credentials: "omit", headers: { ...((await getAuthHeaders()) as Record<string, string>) } })
  if (!res.ok) {
    const json = await res.json().catch(() => ({}))
    throw new Error(json?.message ?? `Could not open the file (${res.status})`)
  }
  return res.blob()
}

export async function openPrivateFile(path: string) {
  const tab = window.open("", "_blank")
  try {
    const res = await fetch(`${__BACKEND_URL__}${path}`, { credentials: "omit", headers: { ...((await getAuthHeaders()) as Record<string, string>) } })
    if (!res.ok) {
      const json = await res.json().catch(() => ({}))
      throw new Error(json?.message ?? `Could not open the file (${res.status})`)
    }
    const url = URL.createObjectURL(await res.blob())
    if (tab) tab.location.href = url
    else window.location.assign(url)
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (e) {
    tab?.close()
    throw e
  }
}

export const formatSar = (amount: number | string) =>
  new Intl.NumberFormat("en-SA", { style: "currency", currency: "SAR", minimumFractionDigits: 2 }).format(Number(amount))

export const PRICING_UNIT_LABELS: Record<string, string> = {
  per_person: "per person",
  per_group: "per group",
  per_vehicle: "per vehicle",
  per_trip: "per trip",
  per_day: "per day",
  per_night: "per night",
  per_meal: "per meal",
}

export type ServiceTypeField = {
  key: string
  label: string
  label_ar?: string
  type: "text" | "number" | "select"
  options?: { value: string; label: string; label_ar?: string }[]
  required?: boolean
}
