import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ORDER_TRANSFER_MODULE, OrderTransferModuleService } from "../../../modules/order-transfer"

/** GET /admin/order-transfers?status=submitted — customer-site orders paid by bank transfer. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: OrderTransferModuleService = req.scope.resolve(ORDER_TRANSFER_MODULE)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const status = req.query.status as string | undefined
  const [transfers, count] = await svc.listAndCountOrderTransfers(status ? { status: status as any } : {}, {
    order: { created_at: "DESC" },
    take: 200,
  })

  const customerIds = [...new Set(transfers.map((t) => t.customer_id).filter(Boolean))] as string[]
  const groupIds = transfers.map((t) => t.order_group_id)
  const [{ data: customers }, { data: groups }] = await Promise.all([
    customerIds.length
      ? query.graph({ entity: "customer", fields: ["id", "email", "first_name", "last_name", "company_name"], filters: { id: customerIds } })
      : Promise.resolve({ data: [] as any[] }),
    groupIds.length
      ? query.graph({ entity: "order_group", fields: ["id", "orders.id", "orders.display_id"], filters: { id: groupIds } })
      : Promise.resolve({ data: [] as any[] }),
  ])
  const cById = new Map<string, any>(customers.map((c: any) => [c.id, c] as [string, any]))
  const gById = new Map<string, any>(groups.map((g: any) => [g.id, g] as [string, any]))

  res.json({
    transfers: transfers.map((t) => ({
      ...t,
      amount: Number(t.amount),
      customer: t.customer_id ? cById.get(t.customer_id) ?? null : null,
      orders: (gById.get(t.order_group_id)?.orders ?? []).map((o: any) => ({ id: o.id, display_id: o.display_id })),
    })),
    count,
  })
}
