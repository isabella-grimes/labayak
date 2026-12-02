import { z } from "@medusajs/framework/zod"

const handle = z.string().trim().regex(/^[a-z][a-z0-9_]{1,39}$/, "Use lowercase letters, digits and _")

export const AdminCreateDepartment = z.object({
  name: z.string().trim().min(2).max(120),
  name_ar: z.string().trim().max(120).nullish(),
  handle: handle.optional(),
})
export type AdminCreateDepartmentType = z.infer<typeof AdminCreateDepartment>

export const AdminUpdateDepartment = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  name_ar: z.string().trim().max(120).nullish(),
  is_active: z.boolean().optional(),
  rank: z.number().int().min(0).max(999).optional(),
})
export type AdminUpdateDepartmentType = z.infer<typeof AdminUpdateDepartment>

export const AdminCreateTeam = z.object({
  name: z.string().trim().min(2).max(120),
  /** The department's handle. */
  department: handle,
  // The team head's login for the Team panel.
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(200),
  first_name: z.string().trim().min(1).max(80),
  last_name: z.string().trim().max(80).nullish(),
  phone: z.string().trim().max(40).nullish(),
})
export type AdminCreateTeamType = z.infer<typeof AdminCreateTeam>

export const AdminUpdateTeam = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  /** Move the team to another department. */
  department: handle.optional(),
})
export type AdminUpdateTeamType = z.infer<typeof AdminUpdateTeam>

export const AdminFreezeTeam = z.object({
  frozen: z.boolean(),
  reason: z.string().trim().max(500).nullish(),
})
export type AdminFreezeTeamType = z.infer<typeof AdminFreezeTeam>
