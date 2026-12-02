"use client"

import { useCallback, useEffect, useRef, useState, useTransition } from "react"
import { useI18n } from "@/i18n/I18nProvider"
import { Button } from "@/components/atoms/Button/Button"
import {
  getThread,
  listConversations,
  sendMessage,
  startConversation,
  type Conversation,
  type Message,
} from "@/lib/data/messages"

const POLL_MS = 10_000
const MAX_FILES = 5
const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED = /\.(jpe?g|png|webp|gif|pdf|docx|xlsx)$/i
const IMAGE = /\.(jpe?g|png|webp|gif)$/i

type Pending = { file: File; url: string | null }

const fmtSize = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`)

function ClipIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
    </svg>
  )
}

function FileIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </svg>
  )
}

/**
 * Agency <-> provider chat on the agents site. Conversations refresh every
 * few seconds; providers answer from their panel (Messages).
 */
export function Messages({
  providers,
  initialId,
}: {
  providers: { id: string; name: string; department?: string | null; department_ar?: string | null }[]
  initialId: string | null
}) {
  const { t, lang } = useI18n()
  const [list, setList] = useState<Conversation[]>([])
  const [activeId, setActiveId] = useState<string | null>(initialId)
  const [thread, setThread] = useState<Message[]>([])
  const [draft, setDraft] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [composing, setComposing] = useState(false)
  const [newTo, setNewTo] = useState("")
  const [pending, start] = useTransition()
  const end = useRef<HTMLDivElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<Pending[]>([])
  const filesRef = useRef<Pending[]>([])
  filesRef.current = files
  const name = useCallback((sellerId: string) => providers.find((p) => p.id === sellerId)?.name ?? t("msg.provider"), [providers, t])
  const fmt = (d: string) =>
    new Date(d).toLocaleString(lang === "ar" ? "ar-SA" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })

  const refresh = useCallback(async () => {
    const r = await listConversations()
    if (!r.ok) {
      setError(r.error === "auth" ? t("pk.add.signIn") : r.error)
      return
    }
    setList(r.data.conversations)
    setActiveId((cur) => cur ?? r.data.conversations[0]?.id ?? null)
  }, [t])

  const loadThread = useCallback(async (id: string) => {
    const r = await getThread(id)
    if (r.ok) setThread(r.data.messages)
  }, [])

  useEffect(() => {
    refresh()
    const timer = setInterval(() => {
      refresh()
      if (activeId) loadThread(activeId)
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [refresh, loadThread, activeId])

  useEffect(() => {
    if (activeId) loadThread(activeId).then(refresh)
    else setThread([])
  }, [activeId, loadThread, refresh])

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" })
  }, [thread.length])

  // Free the photo previews when leaving the page.
  useEffect(() => () => filesRef.current.forEach((f) => f.url && URL.revokeObjectURL(f.url)), [])

  const clearFiles = () => {
    files.forEach((f) => f.url && URL.revokeObjectURL(f.url))
    setFiles([])
  }

  const addFiles = (list: FileList | File[]) => {
    const next = [...files]
    let problem: string | null = null
    for (const file of Array.from(list)) {
      const name = file.name || t("msg.photo")
      if (next.length >= MAX_FILES) { problem = t("msg.tooMany"); break }
      if (!ALLOWED.test(file.name)) { problem = t("msg.badType", { name }); continue }
      if (file.size > MAX_BYTES) { problem = t("msg.tooBig", { name }); continue }
      next.push({ file, url: IMAGE.test(file.name) ? URL.createObjectURL(file) : null })
    }
    setFiles(next)
    setError(problem)
  }

  const removeFile = (i: number) => {
    const f = files[i]
    if (f?.url) URL.revokeObjectURL(f.url)
    setFiles(files.filter((_, j) => j !== i))
  }

  /** Uploads the attached files to the conversation; returns their keys, or null after showing the error. */
  const upload = async (conversationId: string): Promise<string[] | null> => {
    const results = await Promise.all(
      files.map(async ({ file }) => {
        const form = new FormData()
        form.append("file", file)
        const res = await fetch(`/api/messages/${conversationId}/attachments`, { method: "POST", body: form }).catch(() => null)
        const json = res ? await res.json().catch(() => ({})) : {}
        return { file, status: res?.status ?? 0, key: res?.ok ? (json?.file?.key as string | undefined) : undefined }
      })
    )
    const failed = results.find((r) => !r.key)
    if (!failed) return results.map((r) => r.key as string)
    const name = failed.file.name
    setError(
      failed.status === 401 ? t("pk.add.signIn")
        : failed.status === 413 ? t("msg.tooBig", { name })
          : failed.status === 400 ? t("msg.badType", { name })
            : t("msg.uploadFailed", { name })
    )
    return null
  }

  const send = () => {
    const body = draft.trim()
    if (!body && files.length === 0) return
    if (composing && !newTo) return
    setError(null)
    start(async () => {
      let conversationId = activeId
      let text = body
      if (composing) {
        // The first words go with the new conversation; any files follow as the next message.
        const r = await startConversation(newTo, body)
        if (!r.ok) return setError(r.error === "auth" ? t("pk.add.signIn") : t("msg.notSent"))
        conversationId = r.data.conversation.id
        text = ""
        setComposing(false)
        setDraft("")
        setActiveId(conversationId)
      }
      if (!conversationId) return
      const keys = files.length ? await upload(conversationId) : []
      if (!keys) return refresh()
      if (text || keys.length) {
        const r = await sendMessage(conversationId, text, keys)
        if (!r.ok) return setError(r.error === "auth" ? t("pk.add.signIn") : t("msg.notSent"))
      }
      setDraft("")
      clearFiles()
      await loadThread(conversationId)
      await refresh()
    })
  }

  const active = list.find((c) => c.id === activeId)

  return (
    <div className="grid min-h-[60vh] overflow-hidden rounded-sm border md:grid-cols-[300px_1fr]" data-testid="messages">
      <aside className="border-b md:border-b-0 md:border-e">
        <div className="flex items-center justify-between gap-2 border-b p-3">
          <p className="label-md font-semibold text-primary">{t("msg.conversations")}</p>
          <Button variant="tonal" className="!px-3 !py-1" onClick={() => { setComposing(true); setActiveId(null); setDraft(""); clearFiles() }} data-testid="new-message">
            {t("msg.new")}
          </Button>
        </div>
        {list.length === 0 ? (
          <p className="label-md p-4 text-secondary">{t("msg.none")}</p>
        ) : (
          <ul className="max-h-[60vh] overflow-y-auto">
            {list.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => { if (c.id !== activeId) clearFiles(); setComposing(false); setActiveId(c.id) }}
                  className={`flex w-full flex-col gap-0.5 border-b p-3 text-start hover:bg-component-hover ${c.id === activeId && !composing ? "bg-component-secondary" : ""}`}
                  data-testid="conversation"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="label-md truncate font-semibold text-primary">{name(c.seller_id)}</span>
                    {c.unread_count_customer > 0 ? (
                      <span className="label-sm rounded-full bg-action px-2 text-action-on-primary" aria-label={t("msg.unread")}>{c.unread_count_customer}</span>
                    ) : null}
                  </span>
                  <span className="label-sm truncate text-secondary">{c.last_message_preview}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <section className="flex min-w-0 flex-col">
        <header className="border-b p-3">
          {composing ? (
            <label className="label-md flex flex-wrap items-center gap-2">
              <span>{t("msg.to")}</span>
              <select value={newTo} onChange={(e) => setNewTo(e.target.value)} className="rounded-sm border bg-component px-2 py-1" data-testid="new-to">
                <option value="">{t("msg.chooseProvider")}</option>
                {[...new Set(providers.map((p) => (lang === "ar" ? p.department_ar || p.department : p.department) ?? ""))].map((dept) => (
                  <optgroup key={dept} label={dept || t("msg.provider")}>
                    {providers
                      .filter((p) => ((lang === "ar" ? p.department_ar || p.department : p.department) ?? "") === dept)
                      .map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
          ) : (
            <p className="label-md font-semibold text-primary">{active ? name(active.seller_id) : t("msg.pick")}</p>
          )}
        </header>
        <div className="flex-1 space-y-3 overflow-y-auto p-4" style={{ maxHeight: "50vh" }}>
          {!composing &&
            thread.map((m) => {
              const mine = m.sender_type === "customer"
              return (
                <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] rounded-sm px-3 py-2 ${mine ? "bg-action text-action-on-primary" : "bg-component-secondary text-primary"}`} data-testid="message">
                    {m.attachments?.length ? (
                      <div className={`flex flex-wrap gap-2 ${m.body ? "mb-2" : ""}`}>
                        {m.attachments.map((a, i) => {
                          const href = `/api/messages/${activeId}/files/${m.id}/${i}`
                          return a.kind === "image" ? (
                            <a key={i} href={href} target="_blank" rel="noopener" className="block overflow-hidden rounded-sm" aria-label={t("msg.openFile", { name: a.name })} data-testid="message-photo">
                              {/* eslint-disable-next-line @next/next/no-img-element -- a private file, served only to the people in the chat */}
                              <img src={href} alt={a.name} width={160} height={160} loading="lazy" decoding="async" className="h-40 w-40 bg-component object-cover" />
                            </a>
                          ) : (
                            <a
                              key={i}
                              href={href}
                              {...(a.mime === "application/pdf" ? { target: "_blank", rel: "noopener" } : { download: a.name })}
                              className={`flex min-w-0 max-w-full items-center gap-2 rounded-sm border px-2 py-1.5 ${mine ? "border-transparent bg-black/10 hover:bg-black/20" : "bg-component hover:bg-component-hover"}`}
                              aria-label={t("msg.openFile", { name: a.name })}
                              data-testid="message-file"
                            >
                              <FileIcon />
                              <span className="min-w-0">
                                <span className="label-md block truncate" dir="auto">{a.name}</span>
                                <span className={`label-sm block ${mine ? "opacity-80" : "text-secondary"}`} dir="ltr">{fmtSize(a.size)}</span>
                              </span>
                            </a>
                          )
                        })}
                      </div>
                    ) : null}
                    {m.body ? <p className="label-md whitespace-pre-line" dir="auto">{m.body}</p> : null}
                    <p className={`label-sm mt-1 ${mine ? "opacity-80" : "text-secondary"}`}>{fmt(m.created_at)}</p>
                  </div>
                </div>
              )
            })}
          <div ref={end} />
        </div>
        {composing || activeId ? (
          <div
            className="border-t p-3"
            onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault() }}
            onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); addFiles(e.dataTransfer.files) } }}
          >
            {files.length ? (
              <ul className="mb-2 flex flex-wrap gap-2" aria-label={t("msg.attach")} data-testid="pending-files">
                {files.map((f, i) => (
                  <li key={`${f.file.name}-${i}`} className="flex max-w-full items-center gap-2 rounded-sm border bg-component p-1 pe-1.5">
                    {f.url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen photo
                      <img src={f.url} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-sm object-cover" />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-component-secondary text-secondary"><FileIcon /></span>
                    )}
                    <span className="min-w-0">
                      <span className="label-sm block max-w-[9rem] truncate text-primary" dir="auto">{f.file.name}</span>
                      <span className="label-sm block text-secondary" dir="ltr">{fmtSize(f.file.size)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFile(i)}
                      disabled={pending}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-secondary hover:bg-component-hover hover:text-primary"
                      aria-label={t("msg.remove", { name: f.file.name })}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="flex items-end gap-2">
              <input
                ref={picker}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.docx,.xlsx"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = "" }}
                data-testid="file-input"
              />
              <button
                type="button"
                onClick={() => picker.current?.click()}
                disabled={pending || files.length >= MAX_FILES}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border bg-component text-secondary hover:bg-component-hover hover:text-primary disabled:opacity-50"
                aria-label={t("msg.attach")}
                title={t("msg.attachHelp")}
                data-testid="attach"
              >
                <ClipIcon />
              </button>
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onPaste={(e) => {
                  if (e.clipboardData.files.length) {
                    e.preventDefault()
                    addFiles(e.clipboardData.files)
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault()
                    send()
                  }
                }}
                rows={2}
                maxLength={2000}
                dir="auto"
                placeholder={t("msg.placeholder")}
                className="label-md min-w-0 flex-1 resize-none rounded-sm border bg-component p-2"
                data-testid="composer"
              />
              <Button onClick={send} disabled={pending || (!draft.trim() && files.length === 0) || (composing && !newTo)} data-testid="send">
                {t("msg.send")}
              </Button>
            </div>
            {pending && files.length ? <p className="label-sm mt-1 text-secondary" role="status">{t("msg.uploading")}</p> : null}
            <p className="label-sm mt-1 text-secondary">{t("msg.rules")} {t("msg.attachHelp")}</p>
            {error ? <p className="label-sm mt-1 text-negative" role="alert">{error}</p> : null}
          </div>
        ) : null}
      </section>
    </div>
  )
}
