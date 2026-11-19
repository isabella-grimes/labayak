import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { PackageItem } from "../packages"

/**
 * Departments are Labayak's own teams (Hotel, Flight Ticketing, Visa,
 * Transportation…). In Mercur terms each department is a seller: it has its
 * own dashboard (the provider panel), staff (Settings → Users), services and
 * the orders the admin assigns to it. The type is kept in the seller's
 * metadata (department_type).
 *
 * Every interface calls them Teams (the Team panel lives at /team); the code
 * and stored data keep the name "department".
 */
export const DEPARTMENT_TYPES = [
  { id: "hotel", en: "Hotels", ar: "الفنادق" },
  { id: "flight", en: "Flight ticketing", ar: "تذاكر الطيران" },
  { id: "visa", en: "Visa", ar: "التأشيرات" },
  { id: "transport", en: "Transportation", ar: "النقل" },
  { id: "catering", en: "Catering", ar: "الإعاشة" },
  { id: "ziyarat", en: "Ziyarat and guides", ar: "الزيارات والمرشدون" },
  { id: "hajj", en: "Hajj and Mashair (Mina, Arafat, Muzdalifah)", ar: "الحج والمشاعر (منى وعرفات ومزدلفة)" },
  { id: "other", en: "Other services", ar: "خدمات أخرى" },
] as const
export type DepartmentType = (typeof DEPARTMENT_TYPES)[number]["id"]
export const DEPARTMENT_TYPE_IDS = DEPARTMENT_TYPES.map((d) => d.id) as [DepartmentType, ...DepartmentType[]]

export type Department = { id: string; name: string; email: string; status: string; type: DepartmentType | null }

type Container = { resolve: (k: string) => any }

export async function listDepartments(container: Container): Promise<Department[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "seller",
    fields: ["id", "name", "email", "status", "metadata"],
    pagination: { take: 500 },
  })
  return (data as any[]).map((s) => ({
    id: s.id,
    name: s.name,
    email: s.email,
    status: s.status,
    type: (s.metadata?.department_type as DepartmentType | undefined) ?? null,
  }))
}

/**
 * The department that should normally handle an item: a service belongs to
 * the department that lists it; GraceLink Travel flights and hotels go to the
 * flight and hotel departments. The admin confirms or changes it.
 */
export function suggestDepartment(item: PackageItem, departments: Department[]) {
  const open = departments.filter((d) => d.status === "open")
  if (item.kind === "service" && item.seller_id) return open.find((d) => d.id === item.seller_id)?.id ?? null
  if (item.kind === "flight") return open.find((d) => d.type === "flight")?.id ?? null
  if (item.kind === "hotel") return open.find((d) => d.type === "hotel")?.id ?? null
  return null
}
