import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { deleteProductCategoriesWorkflow, deleteProductsWorkflow } from "@medusajs/medusa/core-flows"
import { deleteOffersWorkflow } from "@mercurjs/core/workflows"

/**
 * Removes the Mercur demo catalogue (the shoe products, their offers and
 * categories) so the marketplace only holds Umrah services and packages.
 * It cannot be undone. Orders already placed keep their own copy of what
 * was bought. Provider accounts are not touched.
 *
 *   bunx medusa exec ./src/scripts/remove-demo-catalog.ts
 */
export default async function removeDemoCatalog({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const ids = async (entity: string) => {
    const { data } = await query.graph({ entity, fields: ["id"], pagination: { take: 10000 } } as any)
    return data.map((r: any) => r.id as string)
  }
  const chunks = <T,>(list: T[], n = 50) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))

  const offers = await ids("offer").catch(() => [] as string[])
  for (const part of chunks(offers)) {
    await deleteOffersWorkflow(container).run({ input: { ids: part } })
  }
  logger.info(`Removed ${offers.length} offers.`)

  const products = await ids("product")
  for (const part of chunks(products)) {
    await deleteProductsWorkflow(container).run({ input: { ids: part } })
  }
  logger.info(`Removed ${products.length} products.`)

  // Children before parents.
  const { data: categories } = await query.graph({ entity: "product_category", fields: ["id", "parent_category_id"], pagination: { take: 10000 } } as any)
  const children = categories.filter((c: any) => c.parent_category_id).map((c: any) => c.id)
  const parents = categories.filter((c: any) => !c.parent_category_id).map((c: any) => c.id)
  for (const part of [children, parents]) {
    if (part.length) await deleteProductCategoriesWorkflow(container).run({ input: part })
  }
  logger.info(`Removed ${categories.length} product categories.`)
  logger.info("Demo catalogue removed.")
}
