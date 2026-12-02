import type { MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { randomUUID } from "crypto"

/**
 * Photos and files sent in chat. They are stored privately (outside the
 * public /static folder) and only reach the two people in the conversation,
 * and the admin, through signed-in routes.
 *
 * The stored name carries the conversation and the sender, so a file can only
 * be attached to a message in the conversation it was uploaded to, by the
 * person who uploaded it.
 */

export const MAX_BYTES = 10 * 1024 * 1024
export const MAX_FILES = 5

export type ChatAttachment = {
  key: string
  name: string
  mime: string
  size: number
  kind: "image" | "file"
}

const TYPES: Record<string, { mime: string; kind: "image" | "file"; ok: (h: Buffer) => boolean }> = {
  jpg: { mime: "image/jpeg", kind: "image", ok: (h) => h[0] === 0xff && h[1] === 0xd8 },
  jpeg: { mime: "image/jpeg", kind: "image", ok: (h) => h[0] === 0xff && h[1] === 0xd8 },
  png: { mime: "image/png", kind: "image", ok: (h) => h.subarray(1, 4).toString("latin1") === "PNG" },
  webp: { mime: "image/webp", kind: "image", ok: (h) => h.subarray(0, 4).toString("latin1") === "RIFF" && h.subarray(8, 12).toString("latin1") === "WEBP" },
  gif: { mime: "image/gif", kind: "image", ok: (h) => h.subarray(0, 4).toString("latin1") === "GIF8" },
  pdf: { mime: "application/pdf", kind: "file", ok: (h) => h.subarray(0, 4).toString("latin1") === "%PDF" },
  // Word and Excel files are zip archives.
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", kind: "file", ok: (h) => h.subarray(0, 4).toString("latin1") === "PK\u0003\u0004" },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", kind: "file", ok: (h) => h.subarray(0, 4).toString("latin1") === "PK\u0003\u0004" },
}
export const ALLOWED_EXTENSIONS = Object.keys(TYPES)

const extOf = (name: string) => (name.match(/\.([a-z0-9]+)$/i)?.[1] ?? "").toLowerCase()
const safe = (name: string) => name.replace(/[^\p{L}\p{N}._-]+/gu, "_").replace(/_{2,}/g, "_").replace(/\.{2,}/g, ".").slice(-80) || "file"
const tag = (conversationId: string, actorId: string) => `chat-${conversationId}-${actorId}--`
const escapeRe = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** Checks and stores one upload; returns what to attach to the message. */
export async function storeChatFile(
  scope: { resolve: (k: string) => any },
  conversationId: string,
  actorId: string,
  file: { filename: string; content: string }
): Promise<ChatAttachment> {
  const ext = extOf(file.filename)
  const type = TYPES[ext]
  if (!type) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Send a photo (JPG, PNG, WebP, GIF) or a PDF, Word or Excel file")
  }
  const bytes = Buffer.from(file.content, "base64")
  if (!bytes.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The file is empty")
  if (bytes.length > MAX_BYTES) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Each file must be 10 MB or smaller")
  if (!type.ok(bytes.subarray(0, 12))) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `That file doesn't look like a real .${ext} file`)
  }
  const name = safe(file.filename)
  const files = scope.resolve(Modules.FILE)
  const [stored] = await files.createFiles([
    { filename: `${tag(conversationId, actorId)}${randomUUID()}--${name}`, mimeType: type.mime, content: bytes.toString("base64"), access: "private" },
  ])
  return { key: stored.id, name, mime: type.mime, size: bytes.length, kind: type.kind }
}

/**
 * The attachments for a new message, rebuilt on the server from the keys the
 * sender gives: each must be their own upload in this conversation and still
 * exist. Name, type and size come from the stored file, not the browser.
 */
export async function attachmentsFor(
  scope: { resolve: (k: string) => any },
  conversationId: string,
  actorId: string,
  keys: string[]
): Promise<ChatAttachment[]> {
  if (keys.length > MAX_FILES) throw new MedusaError(MedusaError.Types.INVALID_DATA, `Send up to ${MAX_FILES} files at a time`)
  const own = new RegExp(`^private-\\d+-${escapeRe(tag(conversationId, actorId))}[0-9a-f-]{36}--([^/\\\\]+)$`, "u")
  const files = scope.resolve(Modules.FILE)
  const out: ChatAttachment[] = []
  for (const key of [...new Set(keys)]) {
    const m = key.match(own)
    const type = m ? TYPES[extOf(m[1])] : undefined
    if (!m || !type || key.includes("..")) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "That file can't be attached here. Upload it again.")
    }
    let size = 0
    try {
      size = (await files.getAsBuffer(key)).length
    } catch {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "A file is missing. Upload it again.")
    }
    out.push({ key, name: m[1], mime: type.mime, size, kind: type.kind })
  }
  return out
}

/** Sends one attachment to a signed-in participant (or the admin). */
export async function sendChatFile(scope: { resolve: (k: string) => any }, res: MedusaResponse, a: ChatAttachment) {
  const files = scope.resolve(Modules.FILE)
  let content: Buffer
  try {
    content = await files.getAsBuffer(a.key)
  } catch {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "The file could not be found")
  }
  const ascii = a.name.replace(/[^A-Za-z0-9._-]+/g, "_")
  // Photos and PDFs open in the browser; Word and Excel files download.
  const disposition = a.kind === "image" || a.mime === "application/pdf" ? "inline" : "attachment"
  res.setHeader("Content-Type", a.mime)
  res.setHeader("Content-Disposition", `${disposition}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(a.name)}`)
  res.setHeader("Cache-Control", "private, max-age=3600")
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox")
  res.status(200).send(content)
}

/** The attachment at `index` on a message of this conversation, or 404. */
export async function findAttachment(
  service: { listMessages: (f: any, c?: any) => Promise<any[]> },
  conversationId: string,
  messageId: string,
  index: string
): Promise<ChatAttachment> {
  const [msg] = await service.listMessages({ id: messageId, conversation_id: conversationId }, { take: 1 })
  const list = (msg?.attachments ?? []) as ChatAttachment[]
  const a = list[Number(index)]
  if (!msg || !a || !/^\d+$/.test(index)) throw new MedusaError(MedusaError.Types.NOT_FOUND, "File not found")
  return a
}

/** Short preview for the conversation list when a message is only files. */
export const attachmentPreview = (list: ChatAttachment[]) =>
  list.length === 1 ? `📎 ${list[0].name}` : `📎 ${list.length} files`
