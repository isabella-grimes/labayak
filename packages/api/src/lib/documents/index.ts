import type { MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"

/**
 * Provider documents (licences, CR, insurance) are private: they are stored
 * with access "private", outside the public /static folder, and only reach
 * the admin or the provider that owns them through signed-in routes.
 *
 * The provider's id is part of the stored name, so a provider can only
 * attach its own uploads to a document.
 */
export const ownerTag = (sellerId: string) => `${sellerId}--`

const escapeRe = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** The stored name starts with this provider's tag (a tag inside the file name doesn't count). */
export const isOwnFile = (fileKey: string, sellerId: string) =>
  new RegExp(`^private-\\d+-${escapeRe(ownerTag(sellerId))}[0-9a-f-]{36}--[A-Za-z0-9._-]+$`).test(fileKey) && !fileKey.includes("..")

const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
}

/** Sends a stored private file to the browser. */
export async function sendPrivateFile(scope: { resolve: (k: string) => any }, res: MedusaResponse, fileKey: string, name: string | null) {
  const files = scope.resolve(Modules.FILE)
  let content: Buffer
  try {
    content = await files.getAsBuffer(fileKey)
  } catch {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "The file could not be found")
  }
  const ext = (fileKey.split(".").pop() ?? "").toLowerCase()
  const filename = (name || fileKey.replace(/^private-\d+-[^-]+--[0-9a-f-]+--/, "")).replace(/[^a-zA-Z0-9._-]+/g, "_")
  res.setHeader("Content-Type", TYPES[ext] ?? "application/octet-stream")
  res.setHeader("Content-Disposition", `inline; filename="${filename}"`)
  res.setHeader("Cache-Control", "private, no-store")
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox")
  res.status(200).send(content)
}
