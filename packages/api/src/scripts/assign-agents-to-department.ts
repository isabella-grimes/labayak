import type { ExecArgs } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { DEPARTMENT_KEY, listAgents } from "../lib/agents"
import { listDepartments } from "../lib/departments"

/**
 * One-off: agents created before departments owned them have no department.
 * Give them all to one department (by id, exact name or type):
 *
 *   bunx medusa exec ./src/scripts/assign-agents-to-department.ts "Hotel Department"
 *
 * Run it without an argument to list the departments and the agents without one.
 */
export default async function assignAgents({ container, args }: ExecArgs) {
  const logger = container.resolve("logger")
  const departments = await listDepartments(container)
  const orphans = (await listAgents(container)).filter((a) => !a.department_id || !departments.some((d) => d.id === a.department_id))
  const want = (args ?? []).join(" ").trim()
  if (!want) {
    logger.info(`Departments: ${departments.map((d) => `${d.name} [${d.type ?? "-"}] ${d.id}`).join(" | ") || "none"}`)
    logger.info(`Agents without a department: ${orphans.map((a) => a.company_name || a.email).join(", ") || "none"}`)
    return
  }
  const lower = want.toLowerCase()
  const matches = departments.filter((d) => d.id === want || d.name.toLowerCase() === lower || d.type === lower)
  if (matches.length !== 1) {
    throw new Error(matches.length ? `"${want}" matches ${matches.length} departments; use its id.` : `No department "${want}".`)
  }
  const dept = matches[0]
  const customers = container.resolve(Modules.CUSTOMER)
  for (const a of orphans) {
    const c = await customers.retrieveCustomer(a.id, { select: ["id", "metadata"] })
    await customers.updateCustomers(a.id, { metadata: { ...(c.metadata ?? {}), [DEPARTMENT_KEY]: dept.id } })
  }
  logger.info(`Gave ${orphans.length} agent(s) to ${dept.name}.`)
}
