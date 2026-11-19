import { z } from "@medusajs/framework/zod"

export const StorePlaceSearch = z.object({
  q: z.string().max(60).default(""),
  for: z.enum(["flights", "hotels"]).default("flights"),
  lang: z.enum(["en", "ar"]).default("en"),
  limit: z.coerce.number().int().min(1).max(20).default(8),
})
export type StorePlaceSearchType = z.infer<typeof StorePlaceSearch>
