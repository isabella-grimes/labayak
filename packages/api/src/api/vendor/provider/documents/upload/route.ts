import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { randomUUID } from "crypto"
import { uploadFilesWorkflow } from "@medusajs/medusa/core-flows"
import { ownerTag } from "../../../../../lib/documents"
import type { VendorUploadDocumentType } from "../../../../validators/provider-catalog"

const ALLOWED: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
}
const MAX_BYTES = 5 * 1024 * 1024

/**
 * POST /vendor/provider/documents/upload { filename, mime_type, content }
 * Uploads a licence or document file (PDF or image, up to 5 MB; content is
 * base64). The file is stored privately; returns its key to send with
 * POST /vendor/provider/documents.
 * (Mercur's /vendor/uploads only takes images, and licences are often PDFs.)
 */
export async function POST(req: AuthenticatedMedusaRequest<VendorUploadDocumentType>, res: MedusaResponse) {
  const { filename, mime_type, content } = req.validatedBody
  const ext = (filename.match(/\.[a-z0-9]+$/i)?.[0] ?? "").toLowerCase()
  if (!ALLOWED[mime_type]?.includes(ext)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Upload a PDF, JPG, PNG or WebP file")
  }
  const bytes = Buffer.from(content, "base64")
  if (!bytes.length || bytes.length > MAX_BYTES) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "The file must be smaller than 5 MB")
  }
  // The content must really be what it claims to be.
  const head = bytes.subarray(0, 12)
  const looksRight =
    (mime_type === "application/pdf" && head.subarray(0, 4).toString("latin1") === "%PDF") ||
    (mime_type === "image/jpeg" && head[0] === 0xff && head[1] === 0xd8) ||
    (mime_type === "image/png" && head.subarray(1, 4).toString("latin1") === "PNG") ||
    (mime_type === "image/webp" && head.subarray(8, 12).toString("latin1") === "WEBP")
  if (!looksRight) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "That file doesn't look like a valid PDF or image")
  }
  const safeName = filename.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/-{2,}/g, "-").slice(-80)
  const sellerId = (req as any).seller_context!.seller_id as string
  const { result } = await uploadFilesWorkflow(req.scope).run({
    input: {
      files: [
        {
          filename: `${ownerTag(sellerId)}${randomUUID()}--${safeName}`,
          mimeType: mime_type,
          content: bytes.toString("base64"),
          access: "private",
        },
      ],
    },
  })
  res.json({ file: { key: result[0].id, name: safeName } })
}
