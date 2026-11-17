import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Table, Tabs, Text, toast } from "@medusajs/ui"
import { ShoppingBag } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi, formatSar } from "../../lib/api"

export const config: RouteConfig = {
  label: "Package Purchases",
  icon: ShoppingBag,
  rank: 1,
}

type Purchase = {
  id: string
  package_title: string | null
  agency_name: string | null
  travellers: number
  group_name: string | null
  departure_date: string | null
  cost_total: number
  payment_method: "wallet" | "bank_transfer"
  payment_status: "unpaid" | "submitted" | "confirmed" | "rejected"
  payment_reference: string | null
  bank_name: string | null
  status: "pending" | "paid" | "assigned" | "in_progress" | "completed" | "cancelled"
  admin_note: string | null
  created_at: string
}

const payColor = { unpaid: "grey", submitted: "orange", confirmed: "green", rejected: "red" } as const
const payLabel = { unpaid: "Not paid yet", submitted: "To confirm", confirmed: "Paid", rejected: "Sent back" } as const
const stLabel = {
  pending: "Waiting for payment",
  paid: "Paid: assign to departments",
  assigned: "With departments",
  in_progress: "Departments working",
  completed: "Completed",
  cancelled: "Cancelled",
} as const

function Row({ p }: { p: Purchase }) {
  const qc = useQueryClient()
  const [note, setNote] = useState("")
  const act = useMutation({
    mutationFn: (action: string) => adminApi(`/admin/package-purchases/${p.id}`, { method: "POST", body: { action, note: note || null } }),
    onSuccess: (_d, action) => {
      toast.success(action === "confirm_payment" ? "Transfer confirmed: assign the work under Assign Orders" : action === "cancel" ? "Purchase cancelled" : "Sent back to the agency")
      setNote("")
      qc.invalidateQueries({ queryKey: ["admin-purchases"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <Table.Row className="align-top">
      <Table.Cell>
        <div className="flex flex-col py-2">
          <Text size="small" weight="plus">{p.package_title}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">
            {p.agency_name} · {p.travellers} travellers{p.group_name ? ` · ${p.group_name}` : ""}
            {p.departure_date ? ` · departs ${new Date(p.departure_date).toLocaleDateString("en-GB")}` : ""}
          </Text>
          <Text size="xsmall" className="text-ui-fg-muted">{new Date(p.created_at).toLocaleString("en-GB")}</Text>
        </div>
      </Table.Cell>
      <Table.Cell><Text size="small" weight="plus" className="py-2">{formatSar(p.cost_total)}</Text></Table.Cell>
      <Table.Cell>
        <div className="flex flex-col gap-1 py-2">
          <Text size="xsmall">{p.payment_method === "wallet" ? "Wallet" : "Bank transfer"}</Text>
          <Badge size="2xsmall" color={payColor[p.payment_status]}>{payLabel[p.payment_status]}</Badge>
          {p.payment_reference ? <Text size="xsmall" className="text-ui-fg-subtle">{p.bank_name} · {p.payment_reference}</Text> : null}
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex flex-col gap-2 py-2">
          <Badge size="2xsmall" color={p.status === "cancelled" ? "grey" : p.status === "completed" ? "green" : "blue"}>{stLabel[p.status]}</Badge>
          {p.payment_status === "submitted" ? (
            <div className="flex flex-wrap gap-2">
              <Button size="small" isLoading={act.isPending} onClick={() => window.confirm(`Confirm that ${formatSar(p.cost_total)} arrived?`) && act.mutate("confirm_payment")}>Confirm transfer</Button>
              <Input size="small" className="w-56" placeholder="What's wrong? (shown to agency)" value={note} onChange={(e) => setNote(e.target.value)} />
              <Button size="small" variant="secondary" disabled={!note} onClick={() => act.mutate("reject_payment")}>Send back</Button>
            </div>
          ) : null}
          {p.status !== "cancelled" && p.status !== "completed" ? (
            <Button
              size="small"
              variant="transparent"
              className="self-start"
              onClick={() =>
                window.confirm(p.payment_method === "wallet" && p.payment_status === "confirmed" ? `Cancel and return ${formatSar(p.cost_total)} to the agency's wallet?` : "Cancel this purchase?") &&
                act.mutate("cancel")
              }
            >
              Cancel purchase
            </Button>
          ) : null}
        </div>
      </Table.Cell>
    </Table.Row>
  )
}

/** Packages agencies bought directly, paid from their wallet or by bank transfer. */
export default function PackagePurchasesPage() {
  const [tab, setTab] = useState("submitted")
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-purchases", tab],
    queryFn: () => adminApi<{ purchases: Purchase[] }>(`/admin/package-purchases${tab === "all" ? "" : `?payment_status=${tab}`}`),
  })
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Package purchases</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Agencies buy packages for their own groups. Wallet payments are paid at once; bank transfers wait for you to confirm. Paid
          purchases then go to Assign Orders.
        </Text>
      </div>
      <div className="px-6 py-3">
        <Tabs value={tab} onValueChange={setTab}>
          <Tabs.List>
            <Tabs.Trigger value="submitted">Transfers to confirm</Tabs.Trigger>
            <Tabs.Trigger value="confirmed">Paid</Tabs.Trigger>
            <Tabs.Trigger value="unpaid">Not paid yet</Tabs.Trigger>
            <Tabs.Trigger value="all">All</Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : !data!.purchases.length ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">Nothing here.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Purchase</Table.HeaderCell>
              <Table.HeaderCell>Amount</Table.HeaderCell>
              <Table.HeaderCell>Payment</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>{data!.purchases.map((p) => <Row key={p.id} p={p} />)}</Table.Body>
        </Table>
      )}
    </Container>
  )
}
