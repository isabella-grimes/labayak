import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Table, Tabs, Text, toast } from "@medusajs/ui"
import { Buildings } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi, openPrivateFile } from "../../lib/api"

export const config: RouteConfig = {
  label: "Department Approvals",
  icon: Buildings,
  rank: 4,
}

type TypeState = "requested" | "approved" | "rejected" | "frozen" | "expired"

type ProviderType = {
  id: string
  name: string
  status: "requested" | "approved" | "rejected"
  state: TypeState
  admin_note: string | null
  valid_until: string | null
  days_left: number | null
  frozen: boolean
  frozen_reason: string | null
}

type ProviderDocument = {
  id: string
  title: string
  service_type: string | null
  licence_number: string | null
  expires_on: string | null
  has_file: boolean
  file_name: string | null
  note: string | null
  status: "submitted" | "accepted" | "rejected"
  admin_note: string | null
  created_at: string
}

type Provider = {
  id: string
  name: string
  email: string
  phone: string | null
  status: "pending_approval" | "open" | "suspended" | "terminated"
  created_at: string
  service_types: ProviderType[]
  documents: ProviderDocument[]
  listings: { total: number; pending: number }
}

const accountColor = { pending_approval: "orange", open: "green", suspended: "red", terminated: "grey" } as const
const accountLabel = { pending_approval: "Waiting for approval", open: "Approved", suspended: "Suspended", terminated: "Closed" } as const
const stateColor = { requested: "orange", approved: "green", rejected: "red", frozen: "blue", expired: "red" } as const
const stateLabel = { requested: "Requested", approved: "Approved", rejected: "Rejected", frozen: "Frozen", expired: "Expired" } as const
const docColor = { submitted: "orange", accepted: "green", rejected: "red" } as const

const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB") : "")
const dateInput = (d: string | null) => (d ? new Date(d).toISOString().slice(0, 10) : "")
const today = () => new Date().toISOString().slice(0, 10)

/** One service type of a provider: approve with a time limit, reject, freeze. */
function TypeRow({ sellerId, t }: { sellerId: string; t: ProviderType }) {
  const qc = useQueryClient()
  const [until, setUntil] = useState(dateInput(t.valid_until))
  const [note, setNote] = useState("")
  const review = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      adminApi(`/admin/providers/${sellerId}/service-types/${t.id}`, { method: "POST", body }),
    onSuccess: () => {
      setNote("")
      qc.invalidateQueries({ queryKey: ["providers"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const limit = until || null
  const limitChanged = until !== dateInput(t.valid_until)

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-ui-border-base p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Text size="small" weight="plus">{t.name}</Text>
        <Badge color={stateColor[t.state]} size="2xsmall">{stateLabel[t.state]}</Badge>
        {t.valid_until ? (
          <Text size="xsmall" className={t.state === "expired" ? "text-ui-fg-error" : "text-ui-fg-subtle"}>
            {t.state === "expired" ? "Ran out on" : "Valid until"} {day(t.valid_until)}
            {t.state === "approved" && t.days_left !== null && t.days_left <= 30 ? ` (${t.days_left} days left)` : ""}
          </Text>
        ) : t.status === "approved" ? (
          <Text size="xsmall" className="text-ui-fg-muted">No time limit</Text>
        ) : null}
      </div>
      {t.frozen && t.frozen_reason ? <Text size="xsmall" className="text-ui-fg-subtle">Frozen: “{t.frozen_reason}”</Text> : null}
      {t.status === "rejected" && t.admin_note ? <Text size="xsmall" className="text-ui-fg-subtle">Rejected: “{t.admin_note}”</Text> : null}

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <Text size="xsmall" className="text-ui-fg-subtle">Valid until (optional)</Text>
          <Input size="small" type="date" min={today()} value={until} onChange={(e) => setUntil(e.target.value)} className="w-40" />
        </label>
        {t.status !== "approved" || t.state === "expired" ? (
          <Button size="small" isLoading={review.isPending} onClick={() => review.mutate({ status: "approved", admin_note: null, valid_until: limit })}>
            {t.state === "expired" ? "Approve again" : "Approve"}
          </Button>
        ) : limitChanged ? (
          <Button size="small" variant="secondary" isLoading={review.isPending} onClick={() => review.mutate({ valid_until: limit })}>
            Save date
          </Button>
        ) : null}
        {t.status === "approved" ? (
          <Button
            size="small"
            variant="secondary"
            onClick={() => review.mutate(t.frozen ? { frozen: false } : { frozen: true, frozen_reason: note || null })}
          >
            {t.frozen ? "Unfreeze" : "Freeze"}
          </Button>
        ) : null}
        {t.status !== "rejected" ? (
          <Button size="small" variant="transparent" className="text-ui-fg-error" onClick={() => review.mutate({ status: "rejected", admin_note: note || null })}>
            Reject
          </Button>
        ) : null}
      </div>
      {t.status !== "rejected" && !t.frozen ? (
        <Input size="small" placeholder="Reason, shown to the provider if you freeze or reject" value={note} onChange={(e) => setNote(e.target.value)} />
      ) : null}
    </div>
  )
}

function DocumentRow({ d }: { d: ProviderDocument }) {
  const qc = useQueryClient()
  const [note, setNote] = useState("")
  const review = useMutation({
    mutationFn: (status: "accepted" | "rejected") =>
      adminApi(`/admin/provider-documents/${d.id}`, { method: "POST", body: { status, admin_note: note || null } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["providers"] }),
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <div className="flex flex-col gap-1 border-b border-ui-border-base py-2 last:border-b-0">
      <div className="flex flex-wrap items-center gap-2">
        <Text size="small" weight="plus">{d.title}</Text>
        <Badge color={docColor[d.status]} size="2xsmall">{d.status === "submitted" ? "To review" : d.status}</Badge>
        {d.service_type ? <Text size="xsmall" className="text-ui-fg-subtle">for {d.service_type}</Text> : null}
      </div>
      <Text size="xsmall" className="text-ui-fg-subtle">
        {[d.licence_number ? `Licence ${d.licence_number}` : null, d.expires_on ? `expires ${day(d.expires_on)}` : null, `sent ${day(d.created_at)}`]
          .filter(Boolean)
          .join(" · ")}
      </Text>
      {d.note ? <Text size="xsmall">“{d.note}”</Text> : null}
      {d.has_file ? (
        <button
          type="button"
          onClick={() => openPrivateFile(`/admin/provider-documents/${d.id}/file`).catch((e: Error) => toast.error(e.message))}
          className="text-ui-fg-interactive txt-compact-xsmall text-start underline"
        >
          Open {d.file_name || "file"}
        </button>
      ) : null}
      {d.status === "submitted" ? (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button size="small" isLoading={review.isPending && review.variables === "accepted"} onClick={() => review.mutate("accepted")}>Accept</Button>
          <Button size="small" variant="secondary" onClick={() => review.mutate("rejected")}>Reject</Button>
          <Input size="small" className="w-56" placeholder="Note for the provider" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      ) : d.admin_note ? (
        <Text size="xsmall" className="text-ui-fg-subtle">Your note: “{d.admin_note}”</Text>
      ) : null}
    </div>
  )
}

function ProviderRow({ p }: { p: Provider }) {
  const qc = useQueryClient()
  const refresh = () => qc.invalidateQueries({ queryKey: ["providers"] })
  const approveAccount = useMutation({
    mutationFn: () => adminApi(`/admin/sellers/${p.id}/approve`, { method: "POST", body: {} }),
    onSuccess: () => {
      toast.success(`${p.name} approved`)
      refresh()
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const freezeAll = useMutation({
    mutationFn: (v: { frozen: boolean; reason?: string | null }) =>
      adminApi(`/admin/providers/${p.id}/freeze`, { method: "POST", body: v }),
    onSuccess: (_d, v) => {
      toast.success(v.frozen ? `${p.name}: all services frozen` : `${p.name}: services unfrozen`)
      refresh()
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const approved = p.service_types.filter((t) => t.status === "approved")
  const allFrozen = approved.length > 0 && approved.every((t) => t.frozen)
  const toReview = p.documents.filter((d) => d.status === "submitted").length

  return (
    <Table.Row className="align-top">
      <Table.Cell>
        <div className="flex flex-col gap-1 py-2">
          <Text size="small" weight="plus">{p.name}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">{p.email}{p.phone ? ` · ${p.phone}` : ""}</Text>
          <Text size="xsmall" className="text-ui-fg-muted">Joined {day(p.created_at)}</Text>
          <Badge color={accountColor[p.status]} size="2xsmall" className="w-fit">{accountLabel[p.status]}</Badge>
          {p.status === "pending_approval" ? (
            <Button size="small" className="w-fit" isLoading={approveAccount.isPending} onClick={() => approveAccount.mutate()}>
              Approve account
            </Button>
          ) : null}
          {approved.length ? (
            <Button
              size="small"
              variant="secondary"
              className="w-fit"
              isLoading={freezeAll.isPending}
              onClick={() => {
                if (allFrozen) return freezeAll.mutate({ frozen: false })
                const reason = window.prompt(`Freeze all services of ${p.name}? They leave both sites until you unfreeze.\n\nReason (shown to the provider):`, "")
                if (reason !== null) freezeAll.mutate({ frozen: true, reason: reason || null })
              }}
            >
              {allFrozen ? "Unfreeze all services" : "Freeze all services"}
            </Button>
          ) : null}
          <Text size="xsmall" className="text-ui-fg-subtle">
            {p.listings.total} services{p.listings.pending ? ` (${p.listings.pending} in review)` : ""}
          </Text>
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex flex-col gap-2 py-2">
          {p.service_types.length === 0 ? <Text size="xsmall" className="text-ui-fg-muted">None chosen</Text> : null}
          {p.service_types.map((t) => <TypeRow key={t.id} sellerId={p.id} t={t} />)}
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex max-w-sm flex-col py-2">
          {p.documents.length === 0 ? (
            <Text size="xsmall" className="text-ui-fg-muted">None sent</Text>
          ) : (
            <>
              {toReview ? <Text size="xsmall" className="text-ui-fg-subtle">{toReview} to review</Text> : null}
              {p.documents.slice(0, 6).map((d) => <DocumentRow key={d.id} d={d} />)}
            </>
          )}
        </div>
      </Table.Cell>
    </Table.Row>
  )
}

export default function ServiceProvidersPage() {
  const [status, setStatus] = useState("all")
  const { data, isLoading, error } = useQuery({
    queryKey: ["providers", status],
    queryFn: () => adminApi<{ providers: Provider[] }>(`/admin/providers${status === "all" ? "" : `?status=${status}`}`),
  })
  const providers = data?.providers ?? []

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Department approvals</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Approve the types of service each department may list, and check its licences and documents. Set a "valid until" date when
          you approve: after it, the department's services of that type stop showing until its documents are renewed. Freeze stops
          them straight away.
        </Text>
      </div>
      <div className="px-6 py-3">
        <Tabs value={status} onValueChange={setStatus}>
          <Tabs.List>
            <Tabs.Trigger value="all">All</Tabs.Trigger>
            <Tabs.Trigger value="pending_approval">Waiting</Tabs.Trigger>
            <Tabs.Trigger value="open">Approved</Tabs.Trigger>
            <Tabs.Trigger value="suspended">Suspended</Tabs.Trigger>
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
              <Table.HeaderCell>Types of service</Table.HeaderCell>
              <Table.HeaderCell>Documents and licences</Table.HeaderCell>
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
