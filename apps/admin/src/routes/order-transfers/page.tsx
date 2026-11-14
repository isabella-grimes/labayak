import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Table, Tabs, Text, toast } from "@medusajs/ui"
import { Cash } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi, formatSar } from "../../lib/api"

export const config: RouteConfig = {
  label: "Order Transfers",
  icon: Cash,
  rank: 4,
}

type Transfer = {
  id: string
  order_group_id: string
  amount: number
  status: "awaiting_transfer" | "submitted" | "confirmed" | "rejected" | "cancelled"
  bank_name: string | null
  transfer_reference: string | null
  transfer_date: string | null
  note: string | null
  submitted_at: string | null
  admin_note: string | null
  created_at: string
  customer: { email: string; first_name: string | null; last_name: string | null } | null
  orders: { id: string; display_id: number }[]
}

const color = { awaiting_transfer: "grey", submitted: "orange", confirmed: "green", rejected: "red", cancelled: "grey" } as const
const label = {
  awaiting_transfer: "Waiting for customer",
  submitted: "To check",
  confirmed: "Received",
  rejected: "Sent back",
  cancelled: "Cancelled",
} as const

function TransferRow({ t }: { t: Transfer }) {
  const qc = useQueryClient()
  const [note, setNote] = useState("")
  const review = useMutation({
    mutationFn: (action: "confirm" | "reject") =>
      adminApi(`/admin/order-transfers/${t.id}`, { method: "POST", body: { action, admin_note: note || undefined } }),
    onSuccess: (_d, action) => {
      toast.success(action === "confirm" ? "Payment confirmed — the order is now paid" : "Sent back to the customer")
      setNote("")
      qc.invalidateQueries({ queryKey: ["order-transfers"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const open = t.status === "submitted" || t.status === "awaiting_transfer" || t.status === "rejected"

  return (
    <Table.Row className="align-top">
      <Table.Cell>
        <div className="flex flex-col py-2">
          <Text size="small" weight="plus">
            {t.orders.length ? t.orders.map((o) => `#${o.display_id}`).join(", ") : t.order_group_id}
          </Text>
          <Text size="xsmall" className="text-ui-fg-subtle">
            {t.customer ? `${[t.customer.first_name, t.customer.last_name].filter(Boolean).join(" ")} · ${t.customer.email}` : "—"}
          </Text>
          <Text size="xsmall" className="text-ui-fg-muted">Placed {new Date(t.created_at).toLocaleString("en-GB")}</Text>
        </div>
      </Table.Cell>
      <Table.Cell className="text-end"><Text size="small" weight="plus" className="py-2">{formatSar(t.amount)}</Text></Table.Cell>
      <Table.Cell>
        <div className="flex flex-col py-2">
          {t.transfer_reference ? (
            <>
              <Text size="small">{t.bank_name} · <span className="font-mono">{t.transfer_reference}</span></Text>
              {t.transfer_date ? <Text size="xsmall" className="text-ui-fg-subtle">Sent {new Date(t.transfer_date).toLocaleDateString("en-GB")}</Text> : null}
              {t.note ? <Text size="xsmall" className="text-ui-fg-subtle">“{t.note}”</Text> : null}
            </>
          ) : (
            <Text size="xsmall" className="text-ui-fg-muted">No transfer details yet</Text>
          )}
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex flex-col items-start gap-1 py-2">
          <Badge color={color[t.status]} size="2xsmall">{label[t.status]}</Badge>
          {t.admin_note ? <Text size="xsmall" className="text-ui-fg-subtle">“{t.admin_note}”</Text> : null}
        </div>
      </Table.Cell>
      <Table.Cell>
        {open ? (
          <div className="flex flex-col items-end gap-2 py-2">
            <div className="flex gap-2">
              <Button
                size="small"
                isLoading={review.isPending && review.variables === "confirm"}
                onClick={() => {
                  if (window.confirm(`Confirm you received ${formatSar(t.amount)} in Labayak's bank account? This marks the order as paid.`)) review.mutate("confirm")
                }}
              >
                Money received
              </Button>
              {t.status === "submitted" ? (
                <Button size="small" variant="secondary" disabled={!note.trim()} isLoading={review.isPending && review.variables === "reject"} onClick={() => review.mutate("reject")}>
                  Send back
                </Button>
              ) : null}
            </div>
            {t.status === "submitted" ? (
              <Input size="small" className="w-64" placeholder="What's wrong? (shown to customer)" value={note} onChange={(e) => setNote(e.target.value)} />
            ) : null}
          </div>
        ) : null}
      </Table.Cell>
    </Table.Row>
  )
}

export default function OrderTransfersPage() {
  const [status, setStatus] = useState("submitted")
  const { data, isLoading, error } = useQuery({
    queryKey: ["order-transfers", status],
    queryFn: () => adminApi<{ transfers: Transfer[] }>(`/admin/order-transfers${status === "all" ? "" : `?status=${status}`}`),
  })
  const transfers = data?.transfers ?? []

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Order bank transfers</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Customer-site orders paid by bank transfer. Check the bank statement, then confirm to mark the order paid, or send it back with a note.
        </Text>
      </div>
      <div className="px-6 py-3">
        <Tabs value={status} onValueChange={setStatus}>
          <Tabs.List>
            <Tabs.Trigger value="submitted">To check</Tabs.Trigger>
            <Tabs.Trigger value="awaiting_transfer">Waiting for customer</Tabs.Trigger>
            <Tabs.Trigger value="rejected">Sent back</Tabs.Trigger>
            <Tabs.Trigger value="confirmed">Received</Tabs.Trigger>
            <Tabs.Trigger value="all">All</Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : transfers.length === 0 ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">Nothing here.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Order</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Amount</Table.HeaderCell>
              <Table.HeaderCell>Transfer</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>{transfers.map((t) => <TransferRow key={t.id} t={t} />)}</Table.Body>
        </Table>
      )}
    </Container>
  )
}
