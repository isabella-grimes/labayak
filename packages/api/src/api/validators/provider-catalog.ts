import { z } from "@medusajs/framework/zod"
import { PRICING_UNITS } from "../../modules/provider-catalog"

const fieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/, "lowercase letters, digits and _"),
  label: z.string().min(1).max(80),
  label_ar: z.string().max(80).optional(),
  type: z.enum(["text", "number", "select"]),
  required: z.boolean().optional(),
  options: z
    .array(z.object({ value: z.string().min(1).max(60), label: z.string().min(1).max(80), label_ar: z.string().max(80).optional() }))
    .max(50)
    .optional(),
})

export const AdminUpsertServiceType = z.object({
  handle: z.string().regex(/^[a-z][a-z0-9-]{1,39}$/, "lowercase letters, digits and -").optional(),
  name: z.string().min(2).max(80).optional(),
  name_ar: z.string().max(80).nullish(),
  description: z.string().max(500).nullish(),
  description_ar: z.string().max(500).nullish(),
  icon: z.string().max(40).nullish(),
  fields: z.array(fieldSchema).max(20).nullish(),
  pricing_units: z.array(z.enum(PRICING_UNITS)).min(1).nullish(),
  is_active: z.boolean().optional(),
  rank: z.number().int().min(0).max(999).optional(),
})
export type AdminUpsertServiceTypeType = z.infer<typeof AdminUpsertServiceType>

export const AdminReviewProviderType = z.object({
  status: z.enum(["approved", "rejected"]).optional(),
  admin_note: z.string().trim().max(500).nullish(),
  // Approval time limit (a date). null removes the limit.
  valid_until: z.coerce.date().nullish(),
  frozen: z.boolean().optional(),
  frozen_reason: z.string().trim().max(500).nullish(),
})

export const AdminFreezeProvider = z.object({
  frozen: z.boolean(),
  reason: z.string().trim().max(500).nullish(),
})
export type AdminFreezeProviderType = z.infer<typeof AdminFreezeProvider>

export const AdminReviewDocument = z.object({
  status: z.enum(["accepted", "rejected"]),
  admin_note: z.string().trim().max(500).nullish(),
})
export type AdminReviewDocumentType = z.infer<typeof AdminReviewDocument>

export const VendorSubmitDocument = z.object({
  service_type_id: z.string().startsWith("svt_").nullish(),
  title: z.string().trim().min(2).max(160),
  licence_number: z.string().trim().max(120).nullish(),
  expires_on: z.coerce.date().nullish(),
  // From POST /vendor/provider/documents/upload.
  file_key: z.string().trim().max(400).nullish(),
  file_name: z.string().trim().max(255).nullish(),
  note: z.string().trim().max(1000).nullish(),
})
export type VendorSubmitDocumentType = z.infer<typeof VendorSubmitDocument>
export type AdminReviewProviderTypeType = z.infer<typeof AdminReviewProviderType>

const listingBase = {
  title: z.string().trim().min(2).max(120),
  title_ar: z.string().trim().max(120).nullish(),
  description: z.string().trim().max(2000).nullish(),
  description_ar: z.string().trim().max(2000).nullish(),
  details: z.record(z.string(), z.any()).nullish(),
  fee: z.coerce.number().positive().max(10_000_000),
  pricing_unit: z.enum(PRICING_UNITS),
}

export const VendorCreateListing = z.object({
  service_type_id: z.string().startsWith("svt_"),
  ...listingBase,
})
export type VendorCreateListingType = z.infer<typeof VendorCreateListing>

export const VendorUpdateListing = z
  .object({ ...listingBase, is_active: z.boolean() })
  .partial()
export type VendorUpdateListingType = z.infer<typeof VendorUpdateListing>

export const VendorRequestServiceTypes = z.object({
  service_type_ids: z.array(z.string().startsWith("svt_")).min(1).max(20),
})
export type VendorRequestServiceTypesType = z.infer<typeof VendorRequestServiceTypes>

export const AdminCreateManagedListing = z.object({
  service_type_id: z.string().startsWith("svt_"),
  provider_name: z.string().trim().min(2).max(160),
  ...listingBase,
  fee: z.coerce.number().positive().max(10_000_000).nullish(),
})
export type AdminCreateManagedListingType = z.infer<typeof AdminCreateManagedListing>

export const AdminUpdateListing = z
  .object({
    status: z.enum(["pending", "approved", "rejected"]),
    admin_note: z.string().max(500).nullish(),
    is_active: z.boolean(),
    frozen: z.boolean(),
    frozen_reason: z.string().trim().max(500).nullable(),
    fee: z.coerce.number().positive().max(10_000_000).nullable(),
    provider_name: z.string().trim().min(2).max(160),
    title: listingBase.title,
    title_ar: listingBase.title_ar,
    description: listingBase.description,
    description_ar: listingBase.description_ar,
    details: listingBase.details,
    pricing_unit: listingBase.pricing_unit,
  })
  .partial()
export type AdminUpdateListingType = z.infer<typeof AdminUpdateListing>

export const VendorUploadDocument = z.object({
  filename: z.string().trim().min(3).max(200),
  mime_type: z.string().trim().max(60),
  // base64; about 7 MB of text for a 5 MB file
  content: z.string().min(10).max(7_200_000),
})
export type VendorUploadDocumentType = z.infer<typeof VendorUploadDocument>
