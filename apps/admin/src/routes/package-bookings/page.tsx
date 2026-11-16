import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Table, Tabs, Text, toast } from "@medusajs/ui"
import { CreditCard } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi, formatSar } from "../../lib/api"

export const config: RouteConfig = {
  label: "Package Bookings",
  icon: CreditCard,
  rank: 1,
}

type Booking = {
  id: string
  package_title: string | null
  agency_name: string | null
  lead_provider_name: string | null
  lead_name: string
  email: string
  phone: string | null
  travellers: number
  total: number
  payment_method: "card" | "bank_transfer"
  payment_status: "unpaid" | "submitted" | "confirmed" | "rejected"
  payment_reference: string | null
  bank_name: string | null
  paid_at: string | null
  status: "pending" | "confirmed" | "documents" | "with_provider" | "completed" | "cancelled"
  admin_note: string | null
  created_at: string
  travel_date?: string | null
  agency_customer_id?: string | null
}

const payColor = { unpaid: "grey", submitted: "orange", confirmed: "green", rejected: "red" } as const
const payLabel = { unpaid: "Not paid yet", submitted: "To confirm", confirmed: "Confirmed", rejected: "Sent back" } as const
const stLabel = { pending: "Pending", confirmed: "With the agency", documents: "Agency: documents", with_provider: "With the provider", completed: "Completed", cancelled: "Cancelled" } as const
// A provider's own package has no agency: the provider handles the documents.
const ownStLabel = { ...stLabel, confirmed: "With the provider", documents: "Provider: documents" } as const

function Row({ b }: { b: Booking }) {
  const qc = useQueryClient()
  const [note, setNote] = useState("")
  const own = !b.agency_customer_id
  const handler = own ? "the provider" : "the agency"
  const act = useMutation({
    mutationFn: (action: string) => adminApi(`/admin/package-bookings/${b.id}`, { method: "POST", body: { action, note: note || null } }),
    onSuccess: (_d, action) => {
      toast.success(action === "confirm_payment" ? `Payment confirmed — ${handler} can start` : "Saved")
      setNote("")
      qc.invalidateQueries({ queryKey: ["admin-package-bookings"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <Table.Row className="align-top">
      <Table.Cell>
        <div className="flex flex-col py-2">
          <Text size="small" weight="plus">{b.package_title}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">{b.lead_name} · {b.email}{b.phone ? ` · ${b.phone}` : ""} · {b.travellers} travellers</Text>
          <Text size="xsmall" className="text-ui-fg-muted">
            {own ? "Provider's own package" : `Agency ${b.agency_name ?? "—"}`} · Provider {b.lead_provider_name ?? "—"}
            {b.travel_date ? ` · travel ${new Date(b.travel_date).toLocaleDateString("en-GB")}` : ""} · {new Date(b.created_at).toLocaleString("en-GB")}
          </Text>
        </div>
      </Table.Cell>
      <Table.Cell><Text size="small" weight="plus" className="py-2">{formatSar(b.total)}</Text></Table.Cell>
      <Table.Cell>
        <div className="flex flex-col py-2">
          <Text size="small">{b.payment_method === "card" ? "Card (Stripe)" : `Bank transfer${b.bank_name ? ` · ${b.bank_name}` : ""}`}</Text>
          {b.payment_reference ? <Text size="xsmall" className="font-mono text-ui-fg-subtle">{b.payment_reference}</Text> : null}
          {b.admin_note ? <Text size="xsmall" className="text-ui-fg-subtle">“{b.admin_note}”</Text> : null}
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex flex-col items-start gap-1 py-2">
          <Badge color={payColor[b.payment_status]} size="2xsmall">{payLabel[b.payment_status]}</Badge>
          <Badge color={b.status === "cancelled" ? "grey" : b.status === "completed" ? "green" : "blue"} size="2xsmall">{(own ? ownStLabel : stLabel)[b.status]}</Badge>
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex flex-col items-end gap-2 py-2">
          {b.payment_status === "submitted" && b.status !== "cancelled" ? (
            <>
              <div className="flex gap-2">
                <Button
                  size="small"
                  isLoading={act.isPending && act.variables === "confirm_payment"}
                  onClick={() => {
                    const where = b.payment_method === "card" ? "in Stripe" : "in the bank account"
                    if (window.confirm(`Confirm that ${formatSar(b.total)} arrived ${where}? ${own ? "The provider" : "The agency"} will then contact the customer.`)) act.mutate("confirm_payment")
                  }}
                >
                  Confirm payment
                </Button>
                <Button size="small" variant="secondary" disabled={!note.trim()} onClick={() => act.mutate("reject_payment")}>Send back</Button>
              </div>
              <Input size="small" className="w-64" placeholder="What's wrong? (shown to customer)" value={note} onChange={(e) => setNote(e.target.value)} />
            </>
          ) : null}
          {b.status !== "cancelled" && b.status !== "completed" ? (
            <Button
              size="small"
              variant="transparent"
              className="text-ui-fg-error"
              onClick={() => {
                if (window.confirm("Cancel this booking and free its seats? Any refund must be made outside the system.")) act.mutate("cancel")
              }}
            >
              Cancel booking
            </Button>
          ) : null}
        </div>
      </Table.Cell>
    </Table.Row>
  )
}

export default function AdminPackageBookingsPage() {
  const [tab, setTab] = useState("submitted")
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-package-bookings", tab],
    queryFn: () => adminApi<{ bookings: Booking[] }>(`/admin/package-bookings${tab === "all" ? "" : `?payment_status=${tab}`}`),
  })
  const rows = data?.bookings ?? []
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Package bookings</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Customers pay Labayak for packages by card or bank transfer. Check the money arrived, then confirm: the agency then contacts the
          customer and later hands the booking to the provider. What is owed to agencies and providers is settled outside the system for now.
        </Text>
      </div>
      <div className="px-6 py-3">
        <Tabs value={tab} onValueChange={setTab}>
          <Tabs.List>
            <Tabs.Trigger value="submitted">To confirm</Tabs.Trigger>
            <Tabs.Trigger value="confirmed">Confirmed</Tabs.Trigger>
            <Tabs.Trigger value="unpaid">Not paid yet</Tabs.Trigger>
            <Tabs.Trigger value="rejected">Sent back</Tabs.Trigger>
            <Tabs.Trigger value="all">All</Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : rows.length === 0 ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">Nothing here.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Booking</Table.HeaderCell>
              <Table.HeaderCell>Total</Table.HeaderCell>
              <Table.HeaderCell>Payment</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>{rows.map((b) => <Row key={b.id} b={b} />)}</Table.Body>
        </Table>
      )}
    </Container>
  )
}
