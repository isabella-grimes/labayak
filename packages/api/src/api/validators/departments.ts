import { z } from "@medusajs/framework/zod"
import { DEPARTMENT_TYPE_IDS } from "../../lib/departments"

export const AdminCreateDepartment = z.object({
  name: z.string().trim().min(2).max(120),
  type: z.enum(DEPARTMENT_TYPE_IDS),
  // The department head's login for the department dashboard.
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(200),
  first_name: z.string().trim().min(1).max(80),
  last_name: z.string().trim().max(80).nullish(),
  phone: z.string().trim().max(40).nullish(),
})
export type AdminCreateDepartmentType = z.infer<typeof AdminCreateDepartment>

export const AdminUpdateDepartment = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  type: z.enum(DEPARTMENT_TYPE_IDS).optional(),
})
export type AdminUpdateDepartmentType = z.infer<typeof AdminUpdateDepartment>
