import { useEffect, useState } from "react"
import { clx, toast } from "@medusajs/ui"
import { fetchPrivateBlob, openPrivateFile } from "../lib/api"

export type ChatAttachment = { name: string; mime: string; size: number; kind: "image" | "file" }

export const fmtSize = (n: number) =>
  n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`

export const FileIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </svg>
)

/** Chat photos are private, so they're fetched with the sign-in and shown from memory. */
const PrivateImage = ({ path, alt }: { path: string; alt: string }) => {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    let made: string | null = null
    fetchPrivateBlob(path)
      .then((blob) => {
        if (!live) return
        made = URL.createObjectURL(blob)
        setUrl(made)
      })
      .catch(() => {})
    return () => {
      live = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [path])
  return url ? (
    <img src={url} alt={alt} width={160} height={160} className="h-40 w-40 object-cover" />
  ) : (
    <span className="block h-40 w-40 bg-ui-bg-component" aria-hidden="true" />
  )
}

async function download(path: string, name: string) {
  const url = URL.createObjectURL(await fetchPrivateBlob(path))
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/** The photos and files on one chat message. `base` is e.g. /vendor/messages/conv_123. */
export const ChatAttachments = ({
  base,
  messageId,
  attachments,
  mine = false,
}: {
  base: string
  messageId: string
  attachments: ChatAttachment[]
  mine?: boolean
}) => (
  <div className="flex flex-wrap gap-2">
    {attachments.map((a, i) => {
      const path = `${base}/attachments/${messageId}/${i}`
      const open = () =>
        (a.kind === "image" || a.mime === "application/pdf" ? openPrivateFile(path) : download(path, a.name)).catch(
          (e: Error) => toast.error(e.message)
        )
      return a.kind === "image" ? (
        <button key={i} type="button" onClick={open} className="block overflow-hidden rounded-md" aria-label={`Open ${a.name}`}>
          <PrivateImage path={path} alt={a.name} />
        </button>
      ) : (
        <button
          key={i}
          type="button"
          onClick={open}
          className={clx(
            "flex min-w-0 max-w-full items-center gap-2 rounded-md px-2 py-1.5 text-start",
            mine ? "bg-black/15 hover:bg-black/25" : "bg-ui-bg-base border border-ui-border-base hover:bg-ui-bg-base-hover"
          )}
          aria-label={`${a.mime === "application/pdf" ? "Open" : "Download"} ${a.name}`}
        >
          <FileIcon />
          <span className="min-w-0">
            <span className="block truncate txt-compact-small" dir="auto">{a.name}</span>
            <span className="block txt-compact-xsmall opacity-75">{fmtSize(a.size)}</span>
          </span>
        </button>
      )
    })}
  </div>
)
