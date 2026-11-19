import { Modules } from "@medusajs/framework/utils"
import { PLATFORM_SETTING_MODULE, type PlatformSettingModuleService } from "../../modules/platform-setting"
import { UMRAH_PACKAGE_MODULE } from "../../modules/umrah-package"
import { activePlugin, http, logPlugin } from "."

/**
 * Accounting with Odoo (JSON-RPC, https://www.odoo.com/documentation/18.0/developer/reference/external_api.html).
 * When a customer booking's payment is confirmed, or an agent purchase is
 * paid, Labayak creates and posts a customer invoice in Odoo. Odoo's Saudi
 * localisation (l10n_sa_edi) then produces the ZATCA e-invoice. Each record
 * is sent once: the Odoo invoice's reference is the Labayak id.
 */
type Container = { resolve: (k: string) => any }
type Cfg = Record<string, any>
export type AccountingKind = "booking" | "purchase"

async function rpc(cfg: Cfg, service: string, method: string, args: unknown[]) {
  const url = `${String(cfg.url).replace(/\/+$/, "")}/jsonrpc`
  const r = await http(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", method: "call", params: { service, method, args }, id: Date.now() }),
    timeoutMs: 20_000,
  })
  if (!r.ok) throw new Error(`Odoo answered ${r.status}`)
  if (r.json?.error) throw new Error(r.json.error.data?.message || r.json.error.message || "Odoo error")
  return r.json?.result
}

async function login(cfg: Cfg): Promise<number> {
  const uid = await rpc(cfg, "common", "authenticate", [cfg.database, cfg.username, cfg.api_key, {}])
  if (!uid) throw new Error("Odoo refused the login: check the database, user and API key")
  return uid
}

const call = (cfg: Cfg, uid: number, model: string, method: string, args: unknown[], kwargs: Record<string, unknown> = {}) =>
  rpc(cfg, "object", "execute_kw", [cfg.database, uid, cfg.api_key, model, method, args, kwargs])

export async function testOdoo(cfg: Cfg) {
  const uid = await login(cfg)
  const [company] = (await call(cfg, uid, "res.company", "search_read", [[]], { fields: ["name", "currency_id"], limit: 1 })) ?? []
  return `Connected to ${company?.name ?? "Odoo"} as user #${uid}${company?.currency_id ? ` (${company.currency_id[1]})` : ""}.`
}

async function partner(cfg: Cfg, uid: number, p: { name: string; email?: string | null; phone?: string | null; company?: boolean }) {
  if (p.email) {
    const found: number[] = await call(cfg, uid, "res.partner", "search", [[["email", "=ilike", p.email]]], { limit: 1 })
    if (found?.length) return found[0]
  }
  return call(cfg, uid, "res.partner", "create", [{ name: p.name, email: p.email || false, phone: p.phone || false, is_company: Boolean(p.company), country_id: false }])
}

type Invoice = { ref: string; partner: { name: string; email?: string | null; phone?: string | null; company?: boolean }; date: Date; lines: { name: string; quantity: number; price_unit: number }[] }

async function pushInvoice(cfg: Cfg, inv: Invoice) {
  const uid = await login(cfg)
  const existing: number[] = await call(cfg, uid, "account.move", "search", [[["ref", "=", inv.ref], ["move_type", "=", "out_invoice"]]], { limit: 1 })
  if (existing?.length) return { id: existing[0], created: false }
  const partner_id = await partner(cfg, uid, inv.partner)
  const tax = cfg.tax_id ? [[6, 0, [Number(cfg.tax_id)]]] : [[6, 0, []]]
  const id: number = await call(cfg, uid, "account.move", "create", [
    {
      move_type: "out_invoice",
      partner_id,
      ref: inv.ref,
      invoice_date: inv.date.toISOString().slice(0, 10),
      invoice_line_ids: inv.lines.map((l) => [0, 0, { name: l.name, quantity: l.quantity, price_unit: l.price_unit, tax_ids: tax }]),
    },
  ])
  await call(cfg, uid, "account.move", "action_post", [[id]])
  return { id, created: true }
}

const round2 = (n: number) => Math.round(n * 100) / 100

async function invoiceFor(container: Container, kind: AccountingKind, id: string): Promise<Invoice> {
  const svc: any = container.resolve(UMRAH_PACKAGE_MODULE)
  if (kind === "booking") {
    const b = await svc.retrievePackageBooking(id)
    const n = Math.max(1, Number(b.travellers))
    return {
      ref: `LBK-${b.id}`,
      partner: { name: b.lead_name, email: b.email, phone: b.phone },
      date: new Date(b.confirmed_at ?? b.paid_at ?? Date.now()),
      lines: [{ name: `Umrah package: ${b.package_title ?? b.package_id} (${n} traveller${n > 1 ? "s" : ""})`, quantity: n, price_unit: round2(Number(b.total) / n) }],
    }
  }
  const p = await svc.retrievePackagePurchase(id)
  const c = await container.resolve(Modules.CUSTOMER).retrieveCustomer(p.agency_customer_id, { select: ["email", "phone", "company_name"] }).catch(() => null)
  const n = Math.max(1, Number(p.travellers))
  return {
    ref: `LBK-${p.id}`,
    partner: { name: p.agency_name || c?.company_name || c?.email || "Agency", email: c?.email, phone: c?.phone, company: true },
    date: new Date(p.paid_at ?? Date.now()),
    lines: [{ name: `Umrah package for ${p.group_name || "agency group"}: ${p.package_title ?? p.package_id} (${n} traveller${n > 1 ? "s" : ""})`, quantity: n, price_unit: round2(Number(p.cost_total) / n) }],
  }
}

/** Send one paid record to Odoo. Logs the result; returns the log status. */
export async function syncToAccounting(container: Container, kind: AccountingKind, id: string, opts: { force?: boolean } = {}) {
  const cfg = await activePlugin(container, "odoo")
  if (!cfg) return "off" as const
  if (!opts.force && !(cfg.sync as string[] | undefined)?.includes(kind === "booking" ? "bookings" : "purchases")) return "off" as const
  const logs: PlatformSettingModuleService = container.resolve(PLATFORM_SETTING_MODULE)
  const done = await logs.listPluginLogs({ plugin_id: "odoo", ref: id, status: "ok" }, { take: 1 })
  if (done.length) return "ok" as const
  try {
    const inv = await invoiceFor(container, kind, id)
    const r = await pushInvoice(cfg, inv)
    await logPlugin(container, { plugin_id: "odoo", event: `${kind}_invoice`, status: "ok", ref: id, external_id: String(r.id), message: `${r.created ? "Invoice created and posted" : "Invoice already in Odoo"} (${inv.ref})` })
    return "ok" as const
  } catch (e) {
    await logPlugin(container, { plugin_id: "odoo", event: `${kind}_invoice`, status: "error", ref: id, message: (e as Error).message })
    return "error" as const
  }
}

/** Fire and forget, for use right after a payment is confirmed. */
export function queueAccounting(container: Container, kind: AccountingKind, id: string) {
  syncToAccounting(container, kind, id).catch(() => undefined)
}
