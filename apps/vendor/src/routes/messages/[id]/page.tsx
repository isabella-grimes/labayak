import { useEffect, useRef, useState } from "react"
import { useParams } from "react-router-dom"
import {
  Badge,
  Button,
  Container,
  Heading,
  Text,
  Textarea,
  clx,
} from "@medusajs/ui"
import {
  useVendorConversation,
  useMarkVendorRead,
  useSendVendorReply,
  MessageDTO,
} from "../../../hooks/api/messaging"
import { useMessagingSSE } from "../../../hooks/api/use-messaging-sse"
import { useMessagingLayout } from "../../../hooks/use-messaging-layout"
import { ChatAttachments, FileIcon, fmtSize } from "../../../components/chat-attachments"
import { vendorApi } from "../../../lib/api"

const MAX_FILES = 5
const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED = /\.(jpe?g|png|webp|gif|pdf|docx|xlsx)$/i
const IMAGE = /\.(jpe?g|png|webp|gif)$/i

type Pending = { file: File; url: string | null }

const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "")
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`))
    reader.readAsDataURL(file)
  })

export const handle = {
  breadcrumb: () => "Conversation",
}

const formatTime = (dateStr: string): string => {
  const date = new Date(dateStr)
  const now = new Date()
  const isToday = date.toDateString() === now.toDateString()

  if (isToday) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  }

  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) {
    return `Yesterday ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
  }

  return `${date.toLocaleDateString([], { month: "short", day: "numeric" })} ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
}

const ContextBadge = ({ message }: { message: MessageDTO }) => {
  if (!message.context_type) return null
  return (
    <Badge color="grey" size="2xsmall" className="mb-1">
      {message.context_label || `${message.context_type}: ${message.context_id}`}
    </Badge>
  )
}

const MessageBubble = ({ message, conversationId }: { message: MessageDTO; conversationId: string }) => {
  const isSeller = message.sender_type === "seller"
  return (
    <div
      className={clx(
        "flex flex-col gap-0.5",
        isSeller ? "items-end" : "items-start"
      )}
    >
      <ContextBadge message={message} />
      <div
        className={clx(
          "max-w-[70%] rounded-lg px-3 py-2",
          isSeller
            ? "bg-ui-bg-interactive text-ui-fg-on-color"
            : "bg-ui-bg-subtle text-ui-fg-base"
        )}
      >
        {message.attachments?.length ? (
          <div className={message.body ? "mb-2" : ""}>
            <ChatAttachments
              base={`/vendor/messages/${conversationId}`}
              messageId={message.id}
              attachments={message.attachments}
              mine={isSeller}
            />
          </div>
        ) : null}
        {message.body ? (
          <Text size="small" leading="compact" className="whitespace-pre-line" dir="auto">
            {message.body}
          </Text>
        ) : null}
      </div>
      <Text size="xsmall" className="text-ui-fg-muted px-1">
        {formatTime(message.created_at)}
        {isSeller && message.read_at && " · Read"}
      </Text>
    </div>
  )
}

const OrderSidebar = ({
  buyerName,
  orders,
  isBuyerBlocked,
}: {
  buyerName: string | null
  orders: any[]
  isBuyerBlocked?: boolean
}) => {
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Text size="small" leading="compact" weight="plus">
          Customer
        </Text>
        <div className="flex items-center gap-x-2 mt-1">
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {buyerName || "Customer"}
          </Text>
          {isBuyerBlocked && (
            <Badge color="red" size="2xsmall">
              Blocked
            </Badge>
          )}
        </div>
      </div>
      {orders.length > 0 && (
        <div className="px-6 py-4">
          <Text size="small" leading="compact" weight="plus" className="mb-2">
            Recent Orders
          </Text>
          <div className="flex flex-col gap-2">
            {orders.slice(0, 5).map((order: any) => (
              <div
                key={order.id}
                className="flex items-center justify-between rounded border border-ui-border-base px-3 py-2"
              >
                <div>
                  <Text size="small" leading="compact">
                    #{order.display_id}
                  </Text>
                  <Text
                    size="xsmall"
                    className="text-ui-fg-muted"
                  >
                    {new Date(order.created_at).toLocaleDateString()}
                  </Text>
                </div>
                <Badge color="grey" size="2xsmall">
                  {order.status}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}
    </Container>
  )
}

const VendorConversationDetailPage = () => {
  const { id } = useParams<{ id: string }>()
  useMessagingSSE(id)
  const [replyBody, setReplyBody] = useState("")
  const [files, setFiles] = useState<Pending[]>([])
  const [fileError, setFileError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const filesRef = useRef<Pending[]>([])
  filesRef.current = files
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  const {
    conversation,
    messages,
    buyer_orders,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
    error,
  } = useVendorConversation(id!)

  const markRead = useMarkVendorRead(id!)
  const sendReply = useSendVendorReply(id!)

  useMessagingLayout()

  // Mark messages as read on mount
  useEffect(() => {
    if (conversation && conversation.unread_count_seller > 0) {
      markRead.mutate()
    }
  }, [conversation?.id, conversation?.unread_count_seller])

  // Scroll to bottom when messages change
  useEffect(() => {
    const el = messagesContainerRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages?.length])

  // Free photo previews when leaving the conversation.
  useEffect(() => () => filesRef.current.forEach((f) => f.url && URL.revokeObjectURL(f.url)), [id])

  if (isError) throw error

  const addFiles = (list: FileList | File[]) => {
    const next = [...files]
    let problem: string | null = null
    for (const file of Array.from(list)) {
      if (next.length >= MAX_FILES) { problem = "You can attach up to 5 files per message."; break }
      if (!ALLOWED.test(file.name)) { problem = `${file.name} can't be sent. Attach a photo (JPG, PNG, WebP, GIF) or a PDF, Word or Excel file.`; continue }
      if (file.size > MAX_BYTES) { problem = `${file.name} is larger than 10 MB.`; continue }
      next.push({ file, url: IMAGE.test(file.name) ? URL.createObjectURL(file) : null })
    }
    setFiles(next)
    setFileError(problem)
  }

  const removeFile = (i: number) => {
    const f = files[i]
    if (f?.url) URL.revokeObjectURL(f.url)
    setFiles(files.filter((_, j) => j !== i))
  }

  const busy = uploading || sendReply.isPending

  const handleSend = async () => {
    const trimmed = replyBody.trim()
    if ((!trimmed && files.length === 0) || busy) return
    setFileError(null)
    let keys: string[] = []
    if (files.length) {
      setUploading(true)
      try {
        keys = await Promise.all(
          files.map(async ({ file }) => {
            const r = await vendorApi<{ file: { key: string } }>(`/vendor/messages/${id}/attachments`, {
              method: "POST",
              body: { filename: file.name, content: await toBase64(file) },
            })
            return r.file.key
          })
        )
      } catch (e) {
        setFileError((e as Error).message)
        return
      } finally {
        setUploading(false)
      }
    }
    sendReply.mutate(
      { body: trimmed, attachments: keys },
      {
        onSuccess: () => {
          setReplyBody("")
          files.forEach((f) => f.url && URL.revokeObjectURL(f.url))
          setFiles([])
        },
        onError: (e) => setFileError(e.message),
      }
    )
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Text className="text-ui-fg-muted">Loading conversation...</Text>
      </div>
    )
  }

  // Messages come in desc order from API; reverse for display
  const displayMessages = [...(messages ?? [])].reverse()

  return (
    <div id="chat-root" ref={rootRef} className="flex gap-4 h-full min-h-0">
      {/* Main: Message Thread */}
      <div id="chat-card" className="flex-1 flex flex-col min-h-0 bg-ui-bg-base rounded-lg shadow-elevation-card-rest overflow-hidden">
        <div id="chat-header" className="flex items-center justify-between px-6 py-4 border-b border-ui-border-base shrink-0">
          <Heading level="h2">
            {conversation?.buyer_first_name || "Customer"}
          </Heading>
        </div>

        {/* Messages list */}
        <div
          id="chat-messages"
          ref={messagesContainerRef}
          className="flex-1 flex flex-col gap-3 px-6 py-4 overflow-y-auto min-h-0"
        >
          {hasNextPage && (
            <div className="flex justify-center shrink-0">
              <Button
                size="small"
                variant="secondary"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
                isLoading={isFetchingNextPage}
              >
                Load older messages
              </Button>
            </div>
          )}
          {displayMessages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} conversationId={id!} />
          ))}
        </div>

        {/* Compose area */}
        {conversation?.is_buyer_blocked ? (
          <div className="border-t border-ui-border-base px-6 py-4 shrink-0">
            <Text size="small" className="text-ui-fg-muted">
              This customer has been blocked from chat by an administrator.
            </Text>
          </div>
        ) : (
          <div
            id="chat-compose"
            className="border-t border-ui-border-base px-6 py-4 shrink-0"
            onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault() }}
            onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); addFiles(e.dataTransfer.files) } }}
          >
            {files.length > 0 && (
              <ul className="mb-2 flex flex-wrap gap-2" aria-label="Attached files">
                {files.map((f, i) => (
                  <li key={`${f.file.name}-${i}`} className="flex items-center gap-2 rounded-md border border-ui-border-base bg-ui-bg-subtle p-1 pe-1.5">
                    {f.url ? (
                      <img src={f.url} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded object-cover" />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-ui-bg-component text-ui-fg-subtle"><FileIcon /></span>
                    )}
                    <span className="min-w-0">
                      <Text size="xsmall" leading="compact" className="block max-w-[10rem] truncate">{f.file.name}</Text>
                      <Text size="xsmall" leading="compact" className="block text-ui-fg-muted">{fmtSize(f.file.size)}</Text>
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFile(i)}
                      disabled={busy}
                      className="flex h-7 w-7 items-center justify-center rounded text-ui-fg-muted hover:bg-ui-bg-base-hover hover:text-ui-fg-base"
                      aria-label={`Remove ${f.file.name}`}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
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
              />
              <Button
                size="small"
                variant="secondary"
                type="button"
                onClick={() => picker.current?.click()}
                disabled={busy || files.length >= MAX_FILES}
                aria-label="Attach photos or files"
                title="Photos, PDF, Word or Excel · up to 10 MB each, 5 per message"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                </svg>
              </Button>
              <Textarea
                placeholder="Type your reply..."
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                onKeyDown={handleKeyDown}
                onPaste={(e) => {
                  if (e.clipboardData.files.length) {
                    e.preventDefault()
                    addFiles(e.clipboardData.files)
                  }
                }}
                className="flex-1 resize-none"
                rows={2}
              />
              <Button
                size="small"
                onClick={handleSend}
                disabled={(!replyBody.trim() && files.length === 0) || busy}
                isLoading={busy}
              >
                Send
              </Button>
            </div>
            {fileError ? (
              <Text size="xsmall" className="mt-1 text-ui-fg-error" role="alert">{fileError}</Text>
            ) : (
              <Text size="xsmall" className="mt-1 text-ui-fg-muted">Photos, PDF, Word or Excel · up to 10 MB each, 5 per message</Text>
            )}
          </div>
        )}
      </div>

      {/* Sidebar: Customer + Orders */}
      <div id="chat-sidebar" className="w-[280px] shrink-0 overflow-y-auto">
        <OrderSidebar
          buyerName={conversation?.buyer_first_name ?? null}
          orders={buyer_orders ?? []}
          isBuyerBlocked={conversation?.is_buyer_blocked}
        />
      </div>
    </div>
  )
}

export default VendorConversationDetailPage
