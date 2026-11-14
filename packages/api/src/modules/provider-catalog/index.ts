import { Module } from "@medusajs/framework/utils"
import ProviderCatalogModuleService from "./service"

export const PROVIDER_CATALOG_MODULE = "provider_catalog"

export default Module(PROVIDER_CATALOG_MODULE, {
  service: ProviderCatalogModuleService,
})

export { ProviderCatalogModuleService }

export const PRICING_UNITS = [
  "per_person",
  "per_group",
  "per_vehicle",
  "per_trip",
  "per_day",
  "per_night",
  "per_meal",
] as const
export type PricingUnit = (typeof PRICING_UNITS)[number]

export type ServiceTypeField = {
  key: string
  label: string
  label_ar?: string
  type: "text" | "number" | "select"
  options?: { value: string; label: string; label_ar?: string }[]
  required?: boolean
}
