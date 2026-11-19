import { http } from "."

/**
 * Moyasar (https://docs.moyasar.com): the customer pays in Moyasar's form in
 * the browser; the server then fetches the payment with the secret key and
 * only accepts it if it is paid, in SAR, for the right amount and booking.
 */
const API = () => process.env.MOYASAR_API_URL || "https://api.moyasar.com/v1"

export type MoyasarPayment = {
  id: string
  status: string
  amount: number
  currency: string
  metadata?: Record<string, string> | null
  source?: { type?: string; company?: string; message?: string | null } | null
}

const auth = (secret: string) => `Basic ${Buffer.from(`${secret}:`).toString("base64")}`

export async function fetchMoyasarPayment(cfg: Record<string, any>, id: string): Promise<MoyasarPayment> {
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) throw new Error("That isn't a Moyasar payment id")
  const r = await http(`${API()}/payments/${id}`, { headers: { authorization: auth(cfg.secret_key) } })
  if (!r.ok) throw new Error(r.json?.message || `Moyasar answered ${r.status}`)
  return r.json as MoyasarPayment
}

/** Paid (or captured) in SAR for exactly this amount and booking. */
export function moyasarPaid(p: MoyasarPayment, halalas: number, currency: string, bookingId: string) {
  return (
    ["paid", "captured"].includes(p.status) &&
    Number(p.amount) === halalas &&
    String(p.currency).toUpperCase() === currency.toUpperCase() &&
    p.metadata?.booking_id === bookingId
  )
}

/** Connection check for Admin → Plugins: the secret key can list payments. */
export async function testMoyasar(cfg: Record<string, any>) {
  const r = await http(`${API()}/payments?page=1`, { headers: { authorization: auth(cfg.secret_key) } })
  if (!r.ok) throw new Error(r.json?.message || `Moyasar answered ${r.status}`)
  const live = String(cfg.secret_key).startsWith("sk_live")
  return `Keys work (${live ? "live" : "test"} mode).`
}
