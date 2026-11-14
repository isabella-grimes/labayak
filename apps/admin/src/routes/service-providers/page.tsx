import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Table, Tabs, Text, toast } from "@medusajs/ui"
import { Buildings } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi } from "../../lib/api"

export const config: RouteConfig = {
  label: "Service Providers",
  icon: Buildings,
  rank: 4,
}

type Provider = {
  id: string
  name: string
  email: string
  phone: string | null
  status: "pending_approval" | "open" | "suspended" | "terminated"
  created_at: string
  service_types: { id: string; name: string; status: "requested" | "approved" | "rejected"; admin_note: string | null }[]
  listings: { total: number; pending: number }
}

const accountColor = { pending_approval: "orange", open: "green", suspended: "red", terminated: "grey" } as const
const accountLabel = { pending_approval: "Waiting for approval", open: "Approved", suspended: "Suspended", terminated: "Closed" } as const
const typeColor = { requested: "orange", approved: "green", rejected: "red" } as const

function ProviderRow({ p }: { p: Provider }) {
  const qc = useQueryClient()
  const [note, setNote] = useState("")
  const refresh = () => qc.invalidateQueries({ queryKey: ["providers"] })

  const approveAccount = useMutation({
    mutationFn: () => adminApi(`/admin/sellers/${p.id}/approve`, { method: "POST", body: {} }),
    onSuccess: () => {
      toast.success(`${p.name} approved`)
      refresh()
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const reviewType = useMutation({
    mutationFn: (v: { id: string; status: "approved" | "rejected" }) =>
      adminApi(`/admin/providers/${p.id}/service-types/${v.id}`, {
        method: "POST",
        body: { status: v.status, admin_note: v.status === "rejected" ? note || null : null },
      }),
    onSuccess: () => {
      setNote("")
      refresh()
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const waiting = p.service_types.some((t) => t.status === "requested")

  return (
    <Table.Row className="align-top">
      <Table.Cell>
        <div className="flex flex-col py-2">
          <Text size="small" weight="plus">{p.name}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">{p.email}{p.phone ? ` · ${p.phone}` : ""}</Text>
          <Text size="xsmall" className="text-ui-fg-muted">Joined {new Date(p.created_at).toLocaleDateString("en-GB")}</Text>
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex flex-col items-start gap-2 py-2">
          <Badge color={accountColor[p.status]} size="2xsmall">{accountLabel[p.status]}</Badge>
          {p.status === "pending_approval" ? (
            <Button size="small" isLoading={approveAccount.isPending} onClick={() => approveAccount.mutate()}>
              Approve account
            </Button>
          ) : null}
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex flex-col gap-2 py-2">
          {p.service_types.length === 0 ? <Text size="xsmall" className="text-ui-fg-muted">None chosen</Text> : null}
          {p.service_types.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center gap-2">
              <Text size="small">{t.name}</Text>
              <Badge color={typeColor[t.status]} size="2xsmall">{t.status}</Badge>
              {t.status !== "approved" ? (
                <Button size="small" variant="secondary" onClick={() => reviewType.mutate({ id: t.id, status: "approved" })}>
                  Approve
                </Button>
              ) : null}
              {t.status !== "rejected" ? (
                <Button size="small" variant="transparent" className="text-ui-fg-error" onClick={() => reviewType.mutate({ id: t.id, status: "rejected" })}>
                  Reject
                </Button>
              ) : null}
              {t.status === "rejected" && t.admin_note ? (
                <Text size="xsmall" className="text-ui-fg-subtle">“{t.admin_note}”</Text>
              ) : null}
            </div>
          ))}
          {waiting ? (
            <Input size="small" placeholder="Note for the provider if you reject" value={note} onChange={(e) => setNote(e.target.value)} />
          ) : null}
        </div>
      </Table.Cell>
      <Table.Cell>
        <Text size="small" className="py-2">
          {p.listings.total}
          {p.listings.pending ? <span className="text-ui-fg-subtle"> ({p.listings.pending} in review)</span> : null}
        </Text>
      </Table.Cell>
    </Table.Row>
  )
}

export default function ServiceProvidersPage() {
  const [status, setStatus] = useState("pending_approval")
  const { data, isLoading, error } = useQuery({
    queryKey: ["providers", status],
    queryFn: () => adminApi<{ providers: Provider[] }>(`/admin/providers${status === "all" ? "" : `?status=${status}`}`),
  })
  const providers = data?.providers ?? []

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Service providers</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Approve new provider accounts and the types of service each one may offer.
        </Text>
      </div>
      <div className="px-6 py-3">
        <Tabs value={status} onValueChange={setStatus}>
          <Tabs.List>
            <Tabs.Trigger value="pending_approval">Waiting</Tabs.Trigger>
            <Tabs.Trigger value="open">Approved</Tabs.Trigger>
            <Tabs.Trigger value="suspended">Suspended</Tabs.Trigger>
            <Tabs.Trigger value="all">All</Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : providers.length === 0 ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">No providers here.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Provider</Table.HeaderCell>
              <Table.HeaderCell>Account</Table.HeaderCell>
              <Table.HeaderCell>Types of service</Table.HeaderCell>
              <Table.HeaderCell>Services</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {providers.map((p) => <ProviderRow key={p.id} p={p} />)}
          </Table.Body>
        </Table>
      )}
    </Container>
  )
}
