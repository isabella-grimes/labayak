import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Table, Tabs, Text, Textarea, toast } from "@medusajs/ui"
import { ChatBubbleLeftRight } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi, formatSar } from "../../lib/api"

export const config: RouteConfig = {
  label: "Quotation Requests",
  icon: ChatBubbleLeftRight,
  rank: 5,
}

type QuoteRequest = {
  id: string
  channel: "b2b" | "b2c"
  name: string
  email: string
  phone: string | null
  company_name: string | null
  trip_type?: "umrah" | "hajj"
  services: string[]
  listing_id: string | null
  travellers: number
  arrival_date: string | null
  departure_date: string | null
  nationality: string | null
  notes: string | null
  status: "new" | "in_progress" | "quoted" | "closed"
  quoted_amount: number | null
  reply: string | null
  created_at: string
}

const color = { new: "orange", in_progress: "blue", quoted: "green", closed: "grey" } as const
const label = { new: "New", in_progress: "In progress", quoted: "Quoted", closed: "Closed" } as const
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB") : "—")

function Row({ q }: { q: QuoteRequest }) {
  const qc = useQueryClient()
  const [amount, setAmount] = useState(q.quoted_amount == null ? "" : String(q.quoted_amount))
  const [reply, setReply] = useState(q.reply ?? "")
  const update = useMutation({
    mutationFn: (body: Record<string, unknown>) => adminApi(`/admin/quote-requests/${q.id}`, { method: "POST", body }),
    onSuccess: () => {
      toast.success("Saved")
      qc.invalidateQueries({ queryKey: ["quote-requests"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <Table.Row className="align-top">
      <Table.Cell>
        <div className="flex flex-col gap-1 py-2">
          <Text size="small" weight="plus">{q.name}{q.company_name ? ` · ${q.company_name}` : ""}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">{q.email}{q.phone ? ` · ${q.phone}` : ""}</Text>
          <div className="flex gap-1">
            <Badge color={q.channel === "b2b" ? "blue" : "purple"} size="2xsmall">{q.channel === "b2b" ? "Agents site" : "Customer site"}</Badge>
            <Text size="xsmall" className="text-ui-fg-muted">{new Date(q.created_at).toLocaleString("en-GB")}</Text>
          </div>
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex max-w-sm flex-col gap-1 py-2">
          <div className="flex flex-wrap gap-1">
            <Badge size="2xsmall" color={q.trip_type === "hajj" ? "orange" : "blue"}>{q.trip_type === "hajj" ? "Hajj" : "Umrah"}</Badge>
            {q.services.map((s) => <Badge key={s} size="2xsmall">{s}</Badge>)}
          </div>
          <Text size="xsmall" className="text-ui-fg-subtle">
            {q.travellers} pilgrims{q.nationality ? ` · ${q.nationality}` : ""} · {day(q.arrival_date)} → {day(q.departure_date)}
          </Text>
          {q.listing_id ? <Text size="xsmall" className="text-ui-fg-muted">Listing {q.listing_id}</Text> : null}
          {q.notes ? <Text size="xsmall">“{q.notes}”</Text> : null}
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex flex-col items-start gap-1 py-2">
          <Badge color={color[q.status]} size="2xsmall">{label[q.status]}</Badge>
          {q.quoted_amount != null ? <Text size="small" weight="plus">{formatSar(q.quoted_amount)}</Text> : null}
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex w-72 flex-col gap-2 py-2">
          <Input size="small" type="number" min={0} step="0.01" placeholder="Quoted price (SAR)" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Textarea rows={2} placeholder="Reply shown to the buyer" value={reply} onChange={(e) => setReply(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button
              size="small"
              disabled={!amount || Number(amount) <= 0}
              isLoading={update.isPending}
              onClick={() => update.mutate({ quoted_amount: Number(amount), reply: reply || null, status: "quoted" })}
            >
              Send quote
            </Button>
            {q.status === "new" ? (
              <Button size="small" variant="secondary" onClick={() => update.mutate({ status: "in_progress" })}>Start</Button>
            ) : null}
            {q.status !== "closed" ? (
              <Button size="small" variant="transparent" onClick={() => update.mutate({ status: "closed" })}>Close</Button>
            ) : null}
          </div>
        </div>
      </Table.Cell>
    </Table.Row>
  )
}

export default function QuoteRequestsPage() {
  const [status, setStatus] = useState("new")
  const { data, isLoading, error } = useQuery({
    queryKey: ["quote-requests", status],
    queryFn: () => adminApi<{ quote_requests: QuoteRequest[] }>(`/admin/quote-requests${status === "all" ? "" : `?status=${status}`}`),
  })
  const rows = data?.quote_requests ?? []
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Quotation requests</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Requests sent from the "Request quotation" form on both sites. Reply with a price; signed-in buyers see it on their request page.
        </Text>
      </div>
      <div className="px-6 py-3">
        <Tabs value={status} onValueChange={setStatus}>
          <Tabs.List>
            <Tabs.Trigger value="new">New</Tabs.Trigger>
            <Tabs.Trigger value="in_progress">In progress</Tabs.Trigger>
            <Tabs.Trigger value="quoted">Quoted</Tabs.Trigger>
            <Tabs.Trigger value="closed">Closed</Tabs.Trigger>
            <Tabs.Trigger value="all">All</Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : rows.length === 0 ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">No requests here.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>From</Table.HeaderCell>
              <Table.HeaderCell>Request</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>Reply</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>{rows.map((q) => <Row key={q.id} q={q} />)}</Table.Body>
        </Table>
      )}
    </Container>
  )
}
