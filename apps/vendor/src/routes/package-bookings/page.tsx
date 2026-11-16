import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Table, Text, toast } from "@medusajs/ui"
import { ReceiptPercent } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { formatSar, vendorApi } from "../../lib/api"

export const config: RouteConfig = {
  label: "Package Bookings",
  icon: ReceiptPercent,
  rank: 2,
}

type Booking = {
  id: string
  package_title: string | null
  lead_name: string
  email: string | null
  phone: string | null
  nationality: string | null
  travellers: number
  total: number
  status: "confirmed" | "documents" | "with_provider" | "completed" | "cancelled" | "pending"
  agent_note: string | null
  provider_note: string | null
  created_at: string
  own_package?: boolean
  travel_date?: string | null
}

const color = { pending: "grey", confirmed: "orange", documents: "orange", with_provider: "blue", completed: "green", cancelled: "grey" } as const
const label = { pending: "Pending", confirmed: "Paid — with the agency", documents: "Agency is collecting documents", with_provider: "Handed to you", completed: "Completed", cancelled: "Cancelled" } as const
// Your own packages have no agency: you collect the documents yourself.
const ownLabel = { ...label, confirmed: "Paid — collect documents", documents: "Collecting documents" } as const

function Row({ b }: { b: Booking }) {
  const qc = useQueryClient()
  const [note, setNote] = useState("")
  const next = b.own_package
    ? b.status === "confirmed" ? "documents" : b.status === "documents" ? "completed" : null
    : b.status === "with_provider" ? "completed" : null
  const done = useMutation({
    mutationFn: () => vendorApi(`/vendor/package-bookings/${b.id}`, { method: "POST", body: { status: next, provider_note: note || null } }),
    onSuccess: () => {
      toast.success(next === "documents" ? "Documents started" : "Booking completed")
      qc.invalidateQueries({ queryKey: ["vendor-package-bookings"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <Table.Row className="align-top">
      <Table.Cell>
        <div className="flex flex-col py-2">
          <Text size="small" weight="plus">{b.package_title}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">{b.lead_name} · {b.travellers} travellers{b.nationality ? ` · ${b.nationality}` : ""}</Text>
          {b.travel_date ? <Text size="xsmall">Travel date: {new Date(b.travel_date).toLocaleDateString("en-GB")}</Text> : null}
          {b.own_package ? <Text size="xsmall" className="text-ui-fg-subtle">Your own package</Text> : null}
          {b.phone || b.email ? <Text size="xsmall">{[b.phone, b.email].filter(Boolean).join(" · ")}</Text> : null}
          {b.agent_note ? <Text size="xsmall" className="text-ui-fg-subtle">Agency: “{b.agent_note}”</Text> : null}
        </div>
      </Table.Cell>
      <Table.Cell><Text size="small" className="py-2">{formatSar(b.total)}</Text></Table.Cell>
      <Table.Cell><div className="py-2"><Badge color={color[b.status]} size="2xsmall">{(b.own_package ? ownLabel : label)[b.status]}</Badge></div></Table.Cell>
      <Table.Cell>
        {next ? (
          <div className="flex flex-col items-end gap-2 py-2">
            <Input size="small" className="w-64" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <Button size="small" isLoading={done.isPending} onClick={() => done.mutate()}>{next === "documents" ? "Start documents" : "Mark completed"}</Button>
          </div>
        ) : b.provider_note ? (
          <Text size="xsmall" className="py-2 text-ui-fg-subtle">“{b.provider_note}”</Text>
        ) : null}
      </Table.Cell>
    </Table.Row>
  )
}

export default function PackageBookingsPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["vendor-package-bookings"],
    queryFn: () => vendorApi<{ bookings: Booking[] }>("/vendor/package-bookings"),
  })
  const rows = data?.bookings ?? []
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Package bookings</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Paid bookings of the packages you published. For an agency's package, the agency collects the customer's documents and then hands
          the booking to you to complete; the contact details appear at that point. For your own packages you see the contact details as soon
          as the payment is confirmed, and you collect the documents yourself.
        </Text>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : rows.length === 0 ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">No paid bookings yet.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Booking</Table.HeaderCell>
              <Table.HeaderCell>Total paid</Table.HeaderCell>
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
