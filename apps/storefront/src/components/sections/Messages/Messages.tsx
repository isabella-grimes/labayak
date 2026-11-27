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

  const send = () => {
    const body = draft.trim()
    if (!body) return
    setError(null)
    start(async () => {
      if (composing) {
        const r = await startConversation(newTo, body)
        if (!r.ok) return setError(r.error === "auth" ? t("pk.add.signIn") : t("msg.notSent"))
        setComposing(false)
        setDraft("")
        setActiveId(r.data.conversation.id)
        await refresh()
        return
      }
      if (!activeId) return
      const r = await sendMessage(activeId, body)
      if (!r.ok) return setError(r.error === "auth" ? t("pk.add.signIn") : t("msg.notSent"))
      setDraft("")
      await loadThread(activeId)
      await refresh()
    })
  }

  const active = list.find((c) => c.id === activeId)

  return (
    <div className="grid min-h-[60vh] overflow-hidden rounded-sm border md:grid-cols-[300px_1fr]" data-testid="messages">
      <aside className="border-b md:border-b-0 md:border-e">
        <div className="flex items-center justify-between gap-2 border-b p-3">
          <p className="label-md font-semibold text-primary">{t("msg.conversations")}</p>
          <Button variant="tonal" className="!px-3 !py-1" onClick={() => { setComposing(true); setActiveId(null); setDraft("") }} data-testid="new-message">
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
                  onClick={() => { setComposing(false); setActiveId(c.id) }}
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
                    <p className="label-md whitespace-pre-line" dir="auto">{m.body}</p>
                    <p className={`label-sm mt-1 ${mine ? "opacity-80" : "text-secondary"}`}>{fmt(m.created_at)}</p>
                  </div>
                </div>
              )
            })}
          <div ref={end} />
        </div>
        {composing || activeId ? (
          <div className="border-t p-3">
            <div className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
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
              <Button onClick={send} disabled={pending || !draft.trim() || (composing && !newTo)} data-testid="send">
                {t("msg.send")}
              </Button>
            </div>
            <p className="label-sm mt-1 text-secondary">{t("msg.rules")}</p>
            {error ? <p className="label-sm mt-1 text-negative" role="alert">{error}</p> : null}
          </div>
        ) : null}
      </section>
    </div>
  )
}
