import { lazy, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Label, Table, Text, toast } from "@medusajs/ui"
import { BuildingStorefront } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi } from "../../lib/api"
import { PageTabs } from "../../components/page-tabs"

export const config: RouteConfig = {
  label: "Departments",
  icon: BuildingStorefront,
  rank: 0,
}

type DeptType = { id: string; en: string; ar: string }
type Department = { id: string; name: string; email: string; status: string; type: string | null; services: number; open_orders: number; completed_orders: number; agents: number }

const select = "h-8 rounded-md border border-ui-border-base bg-ui-bg-field px-2 text-sm text-ui-fg-base"

function makePassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => chars[b % chars.length]).join("")
}

function CreateDepartment({ types, onDone }: { types: DeptType[]; onDone: () => void }) {
  const qc = useQueryClient()
  const [f, setF] = useState({ name: "", type: types[0]?.id ?? "hotel", first_name: "", last_name: "", email: "", phone: "", password: makePassword() })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  const create = useMutation({
    mutationFn: () => adminApi("/admin/departments", { method: "POST", body: { ...f, last_name: f.last_name || null, phone: f.phone || null } }),
    onSuccess: () => {
      toast.success(`${f.name} created. Send the login to the department head securely.`)
      qc.invalidateQueries({ queryKey: ["departments"] })
      onDone()
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const ready = f.name.trim().length > 1 && f.first_name.trim() && /.+@.+\..+/.test(f.email) && f.password.length >= 8
  return (
    <div className="grid gap-3 px-6 py-4 md:grid-cols-3" data-testid="create-department">
      <div className="flex flex-col gap-1"><Label size="small">Department name</Label><Input value={f.name} onChange={set("name")} placeholder="Visa Department" /></div>
      <div className="flex flex-col gap-1">
        <Label size="small">Type</Label>
        <select className={select} value={f.type} onChange={set("type")}>{types.map((t) => <option key={t.id} value={t.id}>{t.en}</option>)}</select>
      </div>
      <div className="flex flex-col gap-1"><Label size="small">Head's first name</Label><Input value={f.first_name} onChange={set("first_name")} /></div>
      <div className="flex flex-col gap-1"><Label size="small">Head's last name</Label><Input value={f.last_name} onChange={set("last_name")} /></div>
      <div className="flex flex-col gap-1"><Label size="small">Login email</Label><Input type="email" value={f.email} onChange={set("email")} /></div>
      <div className="flex flex-col gap-1"><Label size="small">Password (8+ characters)</Label><Input value={f.password} onChange={set("password")} autoComplete="new-password" /></div>
      <div className="flex flex-wrap items-center gap-2 md:col-span-3">
        <Button size="small" disabled={!ready} isLoading={create.isPending} onClick={() => create.mutate()}>Create department</Button>
        <Button size="small" variant="secondary" onClick={onDone}>Cancel</Button>
        <Text size="xsmall" className="min-w-0 flex-1 text-ui-fg-subtle">The head signs in to the department dashboard with this login and can invite staff under Settings → Users.</Text>
      </div>
    </div>
  )
}

function Row({ d, types }: { d: Department; types: DeptType[] }) {
  const qc = useQueryClient()
  const [name, setName] = useState(d.name)
  const remove = useMutation({
    mutationFn: () => adminApi(`/admin/departments/${d.id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success(`${d.name} deleted`)
      qc.invalidateQueries({ queryKey: ["departments"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => adminApi(`/admin/departments/${d.id}`, { method: "POST", body }),
    onSuccess: () => {
      toast.success("Saved")
      qc.invalidateQueries({ queryKey: ["departments"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <Table.Row>
      <Table.Cell>
        <div className="flex items-center gap-2 py-2">
          <Input size="small" className="w-64" value={name} onChange={(e) => setName(e.target.value)} />
          {name.trim() !== d.name && name.trim().length > 1 ? (
            <Button size="small" variant="secondary" isLoading={save.isPending} onClick={() => save.mutate({ name: name.trim() })}>Rename</Button>
          ) : null}
        </div>
        <Text size="xsmall" className="text-ui-fg-subtle">{d.email}</Text>
      </Table.Cell>
      <Table.Cell>
        <select className={select} value={d.type ?? ""} onChange={(e) => e.target.value && save.mutate({ type: e.target.value })} data-testid="dept-type">
          {!d.type ? <option value="">Choose a type</option> : null}
          {types.map((t) => <option key={t.id} value={t.id}>{t.en}</option>)}
        </select>
      </Table.Cell>
      <Table.Cell>{d.services}</Table.Cell>
      <Table.Cell>{d.agents}</Table.Cell>
      <Table.Cell>{d.open_orders ? <Badge size="2xsmall" color="orange">{d.open_orders}</Badge> : "0"}</Table.Cell>
      <Table.Cell>{d.completed_orders}</Table.Cell>
      <Table.Cell>
        <Badge size="2xsmall" color={d.status === "open" ? "green" : "grey"}>{d.status === "open" ? "Active" : d.status.replace(/_/g, " ")}</Badge>
      </Table.Cell>
      <Table.Cell>
        <Button
          size="small"
          variant="transparent"
          className="text-ui-fg-error"
          isLoading={remove.isPending}
          data-testid="delete-department"
          onClick={() => {
            if (window.confirm(`Delete ${d.name}? Its staff logins are removed and its services leave the marketplace. This can't be undone.`)) remove.mutate()
          }}
        >
          Delete
        </Button>
      </Table.Cell>
    </Table.Row>
  )
}

/**
 * Labayak's departments (Hotel, Flight Ticketing, Visa, Transportation…).
 * Each has its own dashboard where it lists items, manages its agents and
 * receives the orders the admin assigns after payment. In Mercur a department
 * is a seller ("store"); this page replaces Mercur's Stores page.
 */
function DepartmentList() {
  const [creating, setCreating] = useState(false)
  const { data, isLoading, error } = useQuery({
    queryKey: ["departments"],
    queryFn: () => adminApi<{ types: DeptType[]; departments: Department[] }>("/admin/departments"),
  })
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
        <div>
          <Heading>Departments</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Departments list the items agents build packages from, create and look after their own agents, and complete the orders you
            assign after payment. Set each department's type so flights and hotels are suggested to the right one. A department can be
            deleted once it has no agents and no open orders.
          </Text>
        </div>
        {!creating ? <Button size="small" onClick={() => setCreating(true)}>Create department</Button> : null}
      </div>
      {creating && data ? <CreateDepartment types={data.types} onDone={() => setCreating(false)} /> : null}
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Department</Table.HeaderCell>
              <Table.HeaderCell>Type</Table.HeaderCell>
              <Table.HeaderCell>Items</Table.HeaderCell>
              <Table.HeaderCell>Agents</Table.HeaderCell>
              <Table.HeaderCell>Open orders</Table.HeaderCell>
              <Table.HeaderCell>Completed</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data!.departments.map((d) => <Row key={d.id} d={d} types={data!.types} />)}
          </Table.Body>
        </Table>
      )}
    </Container>
  )
}

export default function DepartmentsPage() {
  return (
    <PageTabs
      tabs={[
        { id: "departments", label: "Departments", Section: DepartmentList },
        { id: "approvals", label: "Service approvals and documents", Section: lazy(() => import("../../sections/service-approvals")) },
      ]}
    />
  )
}
