import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Label, Table, Text, toast } from "@medusajs/ui"
import { BuildingStorefront } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi } from "../../lib/api"

export const config: RouteConfig = {
  label: "Teams",
  icon: BuildingStorefront,
  rank: 0,
}

type Team = {
  id: string
  name: string
  email: string
  status: string
  department: string | null
  frozen: boolean
  frozen_reason: string | null
  services: number
  open_orders: number
  completed_orders: number
  agents: number
}
type Department = {
  id: string
  handle: string
  name: string
  name_ar: string | null
  is_active: boolean
  rank: number
  service_types: { id: string; name: string; name_ar: string | null; is_active: boolean }[]
  teams: Team[]
}
type Data = { departments: Department[]; unassigned: Team[] }

const select = "h-8 rounded-md border border-ui-border-base bg-ui-bg-field px-2 text-sm text-ui-fg-base"

function makePassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => chars[b % chars.length]).join("")
}

function useRefresh() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: ["departments"] })
    qc.invalidateQueries({ queryKey: ["admin-service-types"] })
  }
}

function useSave<T>(path: string, method: "POST" | "DELETE", done?: string) {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (body?: T) => adminApi(path, { method, ...(body === undefined ? {} : { body }) }),
    onSuccess: () => {
      if (done) toast.success(done)
      refresh()
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

function CreateTeam({ dept, onDone }: { dept: Department; onDone: () => void }) {
  const [f, setF] = useState({ name: "", first_name: "", last_name: "", email: "", phone: "", password: makePassword() })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  const refresh = useRefresh()
  const create = useMutation({
    mutationFn: () =>
      adminApi("/admin/teams", {
        method: "POST",
        body: { ...f, department: dept.handle, last_name: f.last_name || null, phone: f.phone || null },
      }),
    onSuccess: () => {
      toast.success(`${f.name} created in ${dept.name}. Send the login to the team head securely.`)
      refresh()
      onDone()
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const ready = f.name.trim().length > 1 && f.first_name.trim() && /.+@.+\..+/.test(f.email) && f.password.length >= 8
  return (
    <div className="grid gap-3 border-t border-ui-border-base bg-ui-bg-subtle px-6 py-4 md:grid-cols-3" data-testid="create-team">
      <div className="flex flex-col gap-1"><Label size="small">Team name</Label><Input value={f.name} onChange={set("name")} placeholder={`${dept.name} Team`} /></div>
      <div className="flex flex-col gap-1"><Label size="small">Head's first name</Label><Input value={f.first_name} onChange={set("first_name")} /></div>
      <div className="flex flex-col gap-1"><Label size="small">Head's last name</Label><Input value={f.last_name} onChange={set("last_name")} /></div>
      <div className="flex flex-col gap-1"><Label size="small">Login email</Label><Input type="email" value={f.email} onChange={set("email")} /></div>
      <div className="flex flex-col gap-1"><Label size="small">Password (8+ characters)</Label><Input value={f.password} onChange={set("password")} autoComplete="new-password" /></div>
      <div className="flex flex-col gap-1"><Label size="small">Phone (optional)</Label><Input value={f.phone} onChange={set("phone")} /></div>
      <div className="flex flex-wrap items-center gap-2 md:col-span-3">
        <Button size="small" disabled={!ready} isLoading={create.isPending} onClick={() => create.mutate()}>Create team</Button>
        <Button size="small" variant="secondary" onClick={onDone}>Cancel</Button>
        <Text size="xsmall" className="min-w-0 flex-1 text-ui-fg-subtle">
          The team can list {dept.name} services straight away. The head signs in to the Team panel with this login and can invite staff under Settings → Users.
        </Text>
      </div>
    </div>
  )
}

function TeamRow({ t, departments }: { t: Team; departments: Department[] }) {
  const [name, setName] = useState(t.name)
  const save = useSave<Record<string, unknown>>(`/admin/teams/${t.id}`, "POST", "Saved")
  const freeze = useSave<{ frozen: boolean; reason?: string | null }>(`/admin/teams/${t.id}/freeze`, "POST")
  const remove = useSave(`/admin/teams/${t.id}`, "DELETE", `${t.name} deleted`)
  return (
    <Table.Row data-testid="team-row">
      <Table.Cell>
        <div className="flex items-center gap-2 py-2">
          <Input size="small" className="w-56" value={name} onChange={(e) => setName(e.target.value)} aria-label="Team name" />
          {name.trim() !== t.name && name.trim().length > 1 ? (
            <Button size="small" variant="secondary" isLoading={save.isPending} onClick={() => save.mutate({ name: name.trim() })}>Rename</Button>
          ) : null}
        </div>
        <Text size="xsmall" className="text-ui-fg-subtle">{t.email}</Text>
      </Table.Cell>
      <Table.Cell>
        <select
          className={select}
          value={t.department ?? ""}
          aria-label={`Department of ${t.name}`}
          data-testid="team-department"
          onChange={(e) => {
            const to = departments.find((d) => d.handle === e.target.value)
            if (to && window.confirm(`Move ${t.name} to ${to.name}? It will sell ${to.name} services instead, and its other listings leave the marketplace.`)) {
              save.mutate({ department: to.handle })
            }
          }}
        >
          {!t.department ? <option value="">Choose a department</option> : null}
          {departments.filter((d) => d.is_active || d.handle === t.department).map((d) => <option key={d.handle} value={d.handle}>{d.name}</option>)}
        </select>
      </Table.Cell>
      <Table.Cell>{t.services}</Table.Cell>
      <Table.Cell>{t.agents}</Table.Cell>
      <Table.Cell>{t.open_orders ? <Badge size="2xsmall" color="orange">{t.open_orders}</Badge> : "0"}</Table.Cell>
      <Table.Cell>{t.completed_orders}</Table.Cell>
      <Table.Cell>
        {t.frozen ? (
          <Badge size="2xsmall" color="blue" title={t.frozen_reason ?? undefined}>Frozen</Badge>
        ) : (
          <Badge size="2xsmall" color={t.status === "open" ? "green" : "grey"}>{t.status === "open" ? "Active" : t.status.replace(/_/g, " ")}</Badge>
        )}
      </Table.Cell>
      <Table.Cell>
        <div className="flex items-center justify-end gap-1">
          <Button
            size="small"
            variant="transparent"
            isLoading={freeze.isPending}
            data-testid="freeze-team"
            onClick={() => {
              if (t.frozen) return freeze.mutate({ frozen: false })
              const reason = window.prompt(`Freeze ${t.name}? Its services leave the marketplace until you unfreeze it. Reason (optional):`)
              if (reason !== null) freeze.mutate({ frozen: true, reason: reason.trim() || null })
            }}
          >
            {t.frozen ? "Unfreeze" : "Freeze"}
          </Button>
          <Button
            size="small"
            variant="transparent"
            className="text-ui-fg-error"
            isLoading={remove.isPending}
            data-testid="delete-team"
            onClick={() => {
              if (window.confirm(`Delete ${t.name}? Its staff logins are removed and its services leave the marketplace. This can't be undone.`)) remove.mutate(undefined)
            }}
          >
            Delete
          </Button>
        </div>
      </Table.Cell>
    </Table.Row>
  )
}

function TeamTable({ teams, departments }: { teams: Team[]; departments: Department[] }) {
  return (
    <Table>
      <Table.Header>
        <Table.Row>
          <Table.HeaderCell>Team</Table.HeaderCell>
          <Table.HeaderCell>Department</Table.HeaderCell>
          <Table.HeaderCell>Items</Table.HeaderCell>
          <Table.HeaderCell>Agents</Table.HeaderCell>
          <Table.HeaderCell>Open orders</Table.HeaderCell>
          <Table.HeaderCell>Completed</Table.HeaderCell>
          <Table.HeaderCell>Status</Table.HeaderCell>
          <Table.HeaderCell />
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {teams.map((t) => <TeamRow key={t.id} t={t} departments={departments} />)}
      </Table.Body>
    </Table>
  )
}

function DepartmentSection({ d, departments }: { d: Department; departments: Department[] }) {
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState(false)
  const [names, setNames] = useState({ name: d.name, name_ar: d.name_ar ?? "" })
  const save = useSave<Record<string, unknown>>(`/admin/departments/${d.id}`, "POST", "Saved")
  const remove = useSave(`/admin/departments/${d.id}`, "DELETE", `${d.name} deleted`)
  return (
    <Container className="p-0" data-testid="department" id={`department-${d.handle}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 px-6 py-4">
        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex flex-col gap-1"><Label size="small">Name (English)</Label><Input size="small" value={names.name} onChange={(e) => setNames({ ...names, name: e.target.value })} /></div>
              <div className="flex flex-col gap-1"><Label size="small">Name (Arabic)</Label><Input size="small" dir="rtl" value={names.name_ar} onChange={(e) => setNames({ ...names, name_ar: e.target.value })} /></div>
              <Button
                size="small"
                disabled={names.name.trim().length < 2}
                isLoading={save.isPending}
                onClick={() => save.mutate({ name: names.name.trim(), name_ar: names.name_ar.trim() || null }, { onSuccess: () => setEditing(false) })}
              >
                Save
              </Button>
              <Button size="small" variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Heading level="h2">{d.name}</Heading>
              {d.name_ar ? <Text size="small" className="text-ui-fg-subtle" dir="rtl">{d.name_ar}</Text> : null}
              <Badge size="2xsmall" color="grey">{d.teams.length} {d.teams.length === 1 ? "team" : "teams"}</Badge>
              {!d.is_active ? <Badge size="2xsmall" color="orange">Hidden</Badge> : null}
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-1">
            <Text size="xsmall" className="text-ui-fg-subtle me-1">Services its teams sell:</Text>
            {d.service_types.length ? (
              d.service_types.map((s) => <Badge key={s.id} size="2xsmall" color={s.is_active ? "blue" : "grey"}>{s.name}</Badge>)
            ) : (
              <Text size="xsmall" className="text-ui-fg-muted">none yet (add under Services → Service types, or a team adds its own)</Text>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {!creating && d.is_active ? <Button size="small" onClick={() => setCreating(true)} data-testid="add-team">Add team</Button> : null}
          {!editing ? <Button size="small" variant="secondary" onClick={() => setEditing(true)}>Rename</Button> : null}
          <Button
            size="small"
            variant="secondary"
            isLoading={save.isPending && !editing}
            onClick={() => save.mutate({ is_active: !d.is_active })}
          >
            {d.is_active ? "Hide" : "Show"}
          </Button>
          {d.teams.length === 0 && d.service_types.length === 0 ? (
            <Button
              size="small"
              variant="transparent"
              className="text-ui-fg-error"
              isLoading={remove.isPending}
              onClick={() => window.confirm(`Delete the ${d.name} department?`) && remove.mutate(undefined)}
            >
              Delete
            </Button>
          ) : null}
        </div>
      </div>
      {creating ? <CreateTeam dept={d} onDone={() => setCreating(false)} /> : null}
      {d.teams.length ? (
        <div className="border-t border-ui-border-base">
          <TeamTable teams={d.teams} departments={departments} />
        </div>
      ) : !creating ? (
        <Text size="small" className="border-t border-ui-border-base px-6 py-4 text-ui-fg-subtle">No teams in {d.name} yet.</Text>
      ) : null}
    </Container>
  )
}

function AddDepartment({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ name: "", name_ar: "" })
  const create = useSave<Record<string, unknown>>("/admin/departments", "POST", "Department added")
  return (
    <div className="flex flex-wrap items-end gap-2 border-t border-ui-border-base px-6 py-4" data-testid="add-department-form">
      <div className="flex flex-col gap-1"><Label size="small">Name (English)</Label><Input size="small" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ground handling" /></div>
      <div className="flex flex-col gap-1"><Label size="small">Name (Arabic)</Label><Input size="small" dir="rtl" value={f.name_ar} onChange={(e) => setF({ ...f, name_ar: e.target.value })} /></div>
      <Button
        size="small"
        disabled={f.name.trim().length < 2}
        isLoading={create.isPending}
        onClick={() => create.mutate({ name: f.name.trim(), name_ar: f.name_ar.trim() || null }, { onSuccess: onDone })}
      >
        Add department
      </Button>
      <Button size="small" variant="secondary" onClick={onDone}>Cancel</Button>
    </div>
  )
}

/**
 * Departments (Hotels, Flight ticketing, Visa…) with the teams under each.
 * A team sells only its own department's service types, with no licences or
 * time-limited approvals; the admin can freeze a team. In Mercur a team is a
 * seller ("store"); this page replaces Mercur's Stores page.
 */
export default function TeamsPage() {
  const [adding, setAdding] = useState(false)
  const { data, isLoading, error } = useQuery({
    queryKey: ["departments"],
    queryFn: () => adminApi<Data>("/admin/departments"),
  })
  const departments = data?.departments ?? []
  return (
    <div className="flex flex-col gap-3">
      <Container className="p-0">
        <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
          <div className="min-w-0 flex-1">
            <Heading>Departments and teams</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Each department has its own teams. A team lists only its department's services (no licences or time limits), looks after its own agents and
              completes the orders you assign after payment. A team can be deleted once it has no agents and no open orders.
            </Text>
          </div>
          {!adding ? <Button size="small" variant="secondary" onClick={() => setAdding(true)} data-testid="add-department">Add department</Button> : null}
        </div>
        {adding ? <AddDepartment onDone={() => setAdding(false)} /> : null}
        {departments.length ? (
          <nav className="flex flex-wrap gap-1 border-t border-ui-border-base px-6 py-3" aria-label="Departments">
            {departments.map((d) => (
              <a key={d.id} href={`#department-${d.handle}`} className="rounded-md px-2 py-1 text-sm text-ui-fg-subtle hover:bg-ui-bg-base-hover hover:text-ui-fg-base">
                {d.name} <span className="text-ui-fg-muted">({d.teams.length})</span>
              </a>
            ))}
          </nav>
        ) : null}
      </Container>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : (
        <>
          {departments.map((d) => <DepartmentSection key={d.id} d={d} departments={departments} />)}
          {data!.unassigned.length ? (
            <Container className="p-0" data-testid="unassigned">
              <div className="px-6 py-4">
                <Heading level="h2">Not in a department</Heading>
                <Text size="small" className="text-ui-fg-subtle">These teams can't sell anything until you choose their department.</Text>
              </div>
              <div className="border-t border-ui-border-base">
                <TeamTable teams={data!.unassigned} departments={departments} />
              </div>
            </Container>
          ) : null}
        </>
      )}
    </div>
  )
}
