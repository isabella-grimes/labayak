import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Table, Tabs, Text, toast } from "@medusajs/ui"
import { BuildingStorefront } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi } from "../../lib/api"

export const config: RouteConfig = {
  label: "Agencies",
  icon: BuildingStorefront,
  rank: 2,
}

type Agency = {
  id: string
  email: string
  first_name: string | null
  last_name: string | null
  company_name: string | null
  phone: string | null
  created_at: string
  agency_status: "pending" | "approved" | "rejected"
  agency_note: string | null
}

const color = { pending: "orange", approved: "green", rejected: "red" } as const
const label = { pending: "Waiting for approval", approved: "Approved", rejected: "Not approved" } as const

function SetPassword({ a }: { a: Agency }) {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState("")
  const save = useMutation({
    mutationFn: () => adminApi(`/admin/agencies/${a.id}/password`, { method: "POST", body: { password } }),
    onSuccess: () => {
      toast.success(`New password set for ${a.email}. Send it to the agency securely.`)
      setPassword("")
      setOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  if (!open) {
    return <Button size="small" variant="transparent" onClick={() => setOpen(true)}>Set new password</Button>
  }
  return (
    <div className="flex gap-2">
      <Input size="small" type="text" autoComplete="new-password" className="w-44" placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} />
      <Button size="small" disabled={password.length < 8} isLoading={save.isPending} onClick={() => save.mutate()}>Save</Button>
      <Button size="small" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
    </div>
  )
}

const empty = { company_name: "", first_name: "", last_name: "", email: "", phone: "", password: "" }

function makePassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return Array.from(bytes, (b) => chars[b % chars.length]).join("")
}

function CreateAgency({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({ ...empty, password: makePassword() })
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })
  const create = useMutation({
    mutationFn: () =>
      adminApi(`/admin/agencies`, {
        method: "POST",
        body: { ...form, last_name: form.last_name || null, phone: form.phone || null },
      }),
    onSuccess: () => {
      toast.success(`Login created for ${form.company_name}. Send the email and password to the agency securely.`)
      qc.invalidateQueries({ queryKey: ["agencies"] })
      onDone()
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const ready = form.company_name.trim().length > 1 && form.first_name.trim() && /.+@.+\..+/.test(form.email) && form.password.length >= 8
  return (
    <div className="grid gap-3 px-6 py-4 md:grid-cols-3" data-testid="create-agency">
      <Input placeholder="Agency name" value={form.company_name} onChange={set("company_name")} />
      <Input placeholder="Contact first name" value={form.first_name} onChange={set("first_name")} />
      <Input placeholder="Contact last name" value={form.last_name} onChange={set("last_name")} />
      <Input type="email" placeholder="Login email" value={form.email} onChange={set("email")} />
      <Input placeholder="Phone" value={form.phone} onChange={set("phone")} />
      <Input type="text" autoComplete="new-password" placeholder="Password (8+ characters)" value={form.password} onChange={set("password")} />
      <div className="flex flex-wrap items-center gap-2 md:col-span-3">
        <Button size="small" className="shrink-0" disabled={!ready} isLoading={create.isPending} onClick={() => create.mutate()}>Create login</Button>
        <Button size="small" className="shrink-0" variant="secondary" onClick={onDone}>Cancel</Button>
        <Text size="xsmall" className="min-w-0 flex-1 text-ui-fg-subtle">The agency is approved straight away and signs in on the agents site with this email and password.</Text>
      </div>
    </div>
  )
}

function AgencyRow({ a }: { a: Agency }) {
  const qc = useQueryClient()
  const [note, setNote] = useState("")
  const review = useMutation({
    mutationFn: (status: Agency["agency_status"]) =>
      adminApi(`/admin/agencies/${a.id}`, { method: "POST", body: { status, note: note || null } }),
    onSuccess: (_d, status) => {
      toast.success(status === "approved" ? `${a.company_name ?? a.email} can now book on the agents site` : "Saved")
      setNote("")
      qc.invalidateQueries({ queryKey: ["agencies"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <Table.Row className="align-top">
      <Table.Cell>
        <div className="flex flex-col py-2">
          <Text size="small" weight="plus">{a.company_name || "—"}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">
            {[a.first_name, a.last_name].filter(Boolean).join(" ")} · {a.email}
            {a.phone ? ` · ${a.phone}` : ""}
          </Text>
          <Text size="xsmall" className="text-ui-fg-muted">Created {new Date(a.created_at).toLocaleDateString("en-GB")}</Text>
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex flex-col items-start gap-1 py-2">
          <Badge color={color[a.agency_status]} size="2xsmall">{label[a.agency_status]}</Badge>
          {a.agency_note ? <Text size="xsmall" className="text-ui-fg-subtle">“{a.agency_note}”</Text> : null}
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex flex-col items-end gap-2 py-2">
          <div className="flex gap-2">
            {a.agency_status !== "approved" ? (
              <Button size="small" isLoading={review.isPending && review.variables === "approved"} onClick={() => review.mutate("approved")}>
                Approve
              </Button>
            ) : null}
            {a.agency_status !== "rejected" ? (
              <Button
                size="small"
                variant="secondary"
                isLoading={review.isPending && review.variables === "rejected"}
                onClick={() => review.mutate("rejected")}
              >
                {a.agency_status === "approved" ? "Suspend" : "Reject"}
              </Button>
            ) : null}
          </div>
          <Input size="small" className="w-64" placeholder="Note (shown to your team)" value={note} onChange={(e) => setNote(e.target.value)} />
          <SetPassword a={a} />
        </div>
      </Table.Cell>
    </Table.Row>
  )
}

export default function AgenciesPage() {
  const [status, setStatus] = useState("approved")
  const [creating, setCreating] = useState(false)
  const { data, isLoading, error } = useQuery({
    queryKey: ["agencies", status],
    queryFn: () => adminApi<{ agencies: Agency[] }>(`/admin/agencies${status === "all" ? "" : `?status=${status}`}`),
  })
  const agencies = data?.agencies ?? []

  return (
    <Container className="divide-y p-0">
      <div className="flex items-start justify-between gap-4 px-6 py-4">
        <div>
          <Heading>Agencies</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            The agents site is closed to the public: only agencies with a login you create here can sign in. Suspend an agency to lock it out.
          </Text>
        </div>
        {!creating ? <Button size="small" onClick={() => setCreating(true)}>Create agency login</Button> : null}
      </div>
      {creating ? <CreateAgency onDone={() => setCreating(false)} /> : null}
      <div className="px-6 py-3">
        <Tabs value={status} onValueChange={setStatus}>
          <Tabs.List>
            <Tabs.Trigger value="approved">Active</Tabs.Trigger>
            <Tabs.Trigger value="rejected">Suspended</Tabs.Trigger>
            <Tabs.Trigger value="pending">Waiting</Tabs.Trigger>
            <Tabs.Trigger value="all">All</Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : agencies.length === 0 ? (
        <Text className="px-6 py-6 text-ui-fg-subtle">{status === "approved" ? "No agencies yet. Create the first login above." : "No agencies here."}</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Agency</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>{agencies.map((a) => <AgencyRow key={a.id} a={a} />)}</Table.Body>
        </Table>
      )}
    </Container>
  )
}
