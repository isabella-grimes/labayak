import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { randomUUID } from "crypto"
import { ownerTag } from "../lib/documents"
import { PROVIDER_CATALOG_MODULE, ProviderCatalogModuleService } from "../modules/provider-catalog"

/**
 * Moves provider documents uploaded before documents became private: the
 * public file is copied into private storage, the document points to the
 * private copy, and the public copy is removed. Safe to run again: it only
 * touches documents that still have a public link. Files that no longer exist
 * are left as they are and listed.
 *
 *   bunx medusa exec ./src/scripts/make-documents-private.ts
 */
export default async function makeDocumentsPrivate({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const svc: ProviderCatalogModuleService = container.resolve(PROVIDER_CATALOG_MODULE)
  const files = container.resolve(Modules.FILE)
  const docs = (await svc.listProviderDocuments({}, { take: 10000 })).filter((d) => d.file_url && !d.file_key)
  let moved = 0
  const missing: string[] = []
  for (const d of docs) {
    const publicKey = decodeURIComponent(new URL(d.file_url!).pathname.split("/").pop() ?? "")
    let content: Buffer
    try {
      content = await files.getAsBuffer(publicKey)
    } catch {
      missing.push(`${d.id} (${d.title})`)
      continue
    }
    const ext = (publicKey.split(".").pop() ?? "pdf").toLowerCase()
    const mime = ext === "pdf" ? "application/pdf" : ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg"
    const name = (d.file_name || publicKey).replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/-{2,}/g, "-").slice(-80)
    const [stored] = await files.createFiles([
      { filename: `${ownerTag(d.seller_id)}${randomUUID()}--${name}`, mimeType: mime, content: content.toString("base64"), access: "private" },
    ])
    await svc.updateProviderDocuments({ id: d.id, file_key: stored.id, file_url: null, file_name: d.file_name ?? name })
    await files.deleteFiles([publicKey]).catch(() => undefined)
    moved++
  }
  logger.info(`Provider documents made private: ${moved}`)
  if (missing.length) {
    logger.warn(`Documents whose file no longer exists (ask the provider to upload them again): ${missing.join(", ")}`)
  }
}
