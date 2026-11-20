import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Label, Table, Tabs, Text, toast } from "@medusajs/ui"
import { Users } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { vendorApi } from "../../lib/api"

export const config: RouteConfig = {
  label: "Agents",
  icon: Users,
  rank: 1,
}

type Agent = {
  id: string
  email: string
  company_name: string | null
  first_name: string | null
  last_name: string | null
  phone: string | null
  status: "approved" | "suspended"
  created_at: string
  wallet_balance: number
  pending_topups: number
  purchases: number
  purchases_total: number
  sales: number
  sales_revenue: number
  profit: number
  live_packages: number
}
type Topup = {
  id: string
  amount: number
  bank_name: string
  transfer_reference: string
  transfer_date: string | null
  receipt_url: string | null
  note: string | null
  status: "pending" | "approved" | "rejected"
  admin_note: string | null
  created_at: string
  agent: { company_name: string | null; email: string } | null
}
type Tx = { id: string; type: "credit" | "debit"; amount: number; reason: string; note: string | null; balance_after: number; created_at: string }

const sar = (n: number) => `SAR ${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const name = (a: { company_name: string | null; email: string }) => a.company_name || a.email

function NewAgent({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient()
  const [f, setF] = useState({ company_name: "", first_name: "", last_name: "", email: "", phone: "", password: "" })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  const create = useMutation({
    mutationFn: () =>
      vendorApi("/vendor/agents", {
        method: "POST",
        body: { ...f, last_name: f.last_name || null, phone: f.phone || null },
      }),
    onSuccess: () => {
      toast.success("Agent created. We emailed them a sign-in link; give them the password yourself.")
      qc.invalidateQueries({ queryKey: ["agents"] })
      onDone()
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const fields: [keyof typeof f, string, string?][] = [
    ["company_name", "Agency name"],
    ["first_name", "Contact first name"],
    ["last_name", "Contact last name (optional)"],
    ["email", "Login email", "email"],
    ["phone", "Phone (optional)"],
    ["password", "Password (8+ characters)", "password"],
  ]
  return (
    <form
      className="grid gap-3 border-b px-6 py-4 md:grid-cols-3"
      data-testid="new-agent"
      onSubmit={(e) => {
        e.preventDefault()
        create.mutate()
      }}
    >
      {fields.map(([k, l, type]) => (
        <div key={k} className="flex flex-col gap-1">
          <Label size="small">{l}</Label>
          <Input name={k} type={type ?? "text"} value={f[k]} onChange={set(k)} required={!l.includes("optional")} />
        </div>
      ))}
      <div className="flex gap-2 md:col-span-3">
        <Button type="submit" size="small" isLoading={create.isPending} data-testid="create-agent">
          Create agent
        </Button>
        <Button type="button" size="small" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

function Statement({ id }: { id: string }) {
  const { data } = useQuery({
    queryKey: ["agents", id],
    queryFn: () => vendorApi<{ transactions: Tx[]; delete_blockers: string[] }>(`/vendor/agents/${id}`),
  })
  if (!data) return <Text size="small" className="px-6 py-3 text-ui-fg-muted">Loading…</Text>
  return (
    <div className="flex flex-col gap-2 bg-ui-bg-subtle px-6 py-3">
      {data.transactions.length === 0 ? (
        <Text size="small" className="text-ui-fg-muted">No wallet activity yet.</Text>
      ) : (
        data.transactions.slice(0, 15).map((t) => (
          <div key={t.id} className="flex justify-between gap-4 text-sm">
            <span className="text-ui-fg-subtle">
              {new Date(t.created_at).toLocaleDateString("en-GB")} · {t.reason.replace(/_/g, " ")}
              {t.note ? ` · ${t.note}` : ""}
            </span>
            <span className={t.type === "credit" ? "text-ui-fg-interactive" : ""}>
              {t.type === "credit" ? "+" : "−"}
              {sar(t.amount)} → {sar(t.balance_after)}
            </span>
          </div>
        ))
      )}
      {data.delete_blockers.length > 0 && (
        <Text size="xsmall" className="text-ui-fg-muted">
          Can't be deleted yet: {data.delete_blockers.join("; ")}.
        </Text>
      )}
    </div>
  )
}

function AgentRow({ a }: { a: Agent }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const act = useMutation({
    mutationFn: (body: Record<string, unknown>) => vendorApi(`/vendor/agents/${a.id}`, { method: "POST", body }),
    onSuccess: (_d, body) => {
      toast.success(body.action === "password" ? "Password changed" : body.action === "suspend" ? "Agent suspended" : "Agent reactivated")
      qc.invalidateQueries({ queryKey: ["agents"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const remove = useMutation({
    mutationFn: () => vendorApi(`/vendor/agents/${a.id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Agent deleted")
      qc.invalidateQueries({ queryKey: ["agents"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <>
      <Table.Row data-testid="agent-row">
        <Table.Cell>
          <button type="button" className="text-start" onClick={() => setOpen(!open)}>
            <Text size="small" weight="plus">{name(a)}</Text>
            <Text size="xsmall" className="text-ui-fg-subtle">
              {a.email}
              {a.phone ? ` · ${a.phone}` : ""}
            </Text>
          </button>
        </Table.Cell>
        <Table.Cell>
          <Badge size="2xsmall" color={a.status === "approved" ? "green" : "grey"}>
            {a.status === "approved" ? "Active" : "Suspended"}
          </Badge>
        </Table.Cell>
        <Table.Cell className="text-end">{sar(a.wallet_balance)}</Table.Cell>
        <Table.Cell className="text-end">
          {a.purchases} · {sar(a.purchases_total)}
        </Table.Cell>
        <Table.Cell className="text-end">
          {a.sales} · {sar(a.sales_revenue)}
        </Table.Cell>
        <Table.Cell className="text-end">{sar(a.profit)}</Table.Cell>
        <Table.Cell>
          <div className="flex justify-end gap-1">
            <Button size="small" variant="transparent" onClick={() => setOpen(!open)}>
              {open ? "Hide" : "Statement"}
            </Button>
            <Button
              size="small"
              variant="secondary"
              isLoading={act.isPending}
              onClick={() => {
                if (a.status === "approved") {
                  const note = window.prompt(`Suspend ${name(a)}? They can't sign in until you reactivate them. Reason (optional):`)
                  if (note !== null) act.mutate({ action: "suspend", note: note || null })
                } else act.mutate({ action: "reactivate" })
              }}
            >
              {a.status === "approved" ? "Suspend" : "Reactivate"}
            </Button>
            <Button
              size="small"
              variant="secondary"
              onClick={() => {
                const password = window.prompt(`New password for ${name(a)} (8+ characters):`)
                if (password) act.mutate({ action: "password", password })
              }}
            >
              Password
            </Button>
            <Button
              size="small"
              variant="danger"
              isLoading={remove.isPending}
              data-testid="delete-agent"
              onClick={() => {
                if (window.confirm(`Delete ${name(a)}? Their login is removed for good; past orders keep their name.`)) remove.mutate()
              }}
            >
              Delete
            </Button>
          </div>
        </Table.Cell>
      </Table.Row>
      {open && (
        <tr>
          <td colSpan={7} className="p-0">
            <Statement id={a.id} />
          </td>
        </tr>
      )}
    </>
  )
}

function TopupCard({ t }: { t: Topup }) {
  const qc = useQueryClient()
  const [note, setNote] = useState("")
  const review = useMutation({
    mutationFn: (action: "approve" | "reject") => vendorApi(`/vendor/agent-topups/${t.id}`, { method: "POST", body: { action, note: note || undefined } }),
    onSuccess: (_d, action) => {
      toast.success(action === "approve" ? `${sar(t.amount)} added to the agent's wallet` : "Top-up rejected")
      qc.invalidateQueries({ queryKey: ["agents"] })
      qc.invalidateQueries({ queryKey: ["agent-topups"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <div className="flex flex-col gap-2 px-6 py-4" data-testid="topup">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Text weight="plus">
            {sar(t.amount)} · {t.agent ? name(t.agent) : "Agent"}
          </Text>
          <Text size="small" className="text-ui-fg-subtle">
            {t.bank_name} · reference {t.transfer_reference}
            {t.transfer_date ? ` · sent ${new Date(t.transfer_date).toLocaleDateString("en-GB")}` : ""}
            {t.note ? ` · “${t.note}”` : ""}
          </Text>
          {t.receipt_url && /^https?:\/\//i.test(t.receipt_url) && (
            <a href={t.receipt_url} target="_blank" rel="noreferrer" className="text-ui-fg-interactive text-sm">
              Receipt
            </a>
          )}
        </div>
        {t.status === "pending" ? (
          <Text size="xsmall" className="text-ui-fg-muted">Sent {new Date(t.created_at).toLocaleString("en-GB")}</Text>
        ) : (
          <Badge size="2xsmall" color={t.status === "approved" ? "green" : "red"}>
            {t.status === "approved" ? "Approved" : "Rejected"}
          </Badge>
        )}
      </div>
      {t.status === "pending" ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input size="small" className="max-w-sm" placeholder="Note for the agent (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <Button size="small" isLoading={review.isPending} onClick={() => review.mutate("approve")} data-testid="approve-topup">
            Money received: approve
          </Button>
          <Button size="small" variant="secondary" onClick={() => review.mutate("reject")}>
            Reject
          </Button>
        </div>
      ) : (
        t.admin_note && <Text size="small" className="text-ui-fg-subtle">Note: {t.admin_note}</Text>
      )}
    </div>
  )
}

export default function AgentsPage() {
  const [adding, setAdding] = useState(false)
  const [tab, setTab] = useState("agents")
  const agents = useQuery({ queryKey: ["agents"], queryFn: () => vendorApi<{ agents: Agent[] }>("/vendor/agents") })
  const topups = useQuery({ queryKey: ["agent-topups"], queryFn: () => vendorApi<{ topups: Topup[] }>("/vendor/agent-topups") })
  const list = agents.data?.agents ?? []
  const pending = (topups.data?.topups ?? []).filter((t) => t.status === "pending")
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-start justify-between gap-3 px-6 py-4">
        <div>
          <Heading>Agents</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            The agencies your team looks after. Create their logins, approve their wallet top-ups, and suspend or delete them. Agents buy from every Labayak team.
          </Text>
        </div>
        {!adding && (
          <Button size="small" onClick={() => setAdding(true)} data-testid="add-agent">
            Add agent
          </Button>
        )}
      </div>
      {adding && <NewAgent onDone={() => setAdding(false)} />}
      <Tabs value={tab} onValueChange={setTab}>
        <div className="px-6 py-3">
          <Tabs.List>
            <Tabs.Trigger value="agents">Agents ({list.length})</Tabs.Trigger>
            <Tabs.Trigger value="topups">Top-ups to check ({pending.length})</Tabs.Trigger>
            <Tabs.Trigger value="history">Top-up history</Tabs.Trigger>
          </Tabs.List>
        </div>
        <Tabs.Content value="agents">
          {list.length === 0 ? (
            <Text size="small" className="px-6 py-6 text-ui-fg-muted">{agents.isLoading ? "Loading…" : "No agents yet. Add your first agent."}</Text>
          ) : (
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Agent</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-end">Wallet</Table.HeaderCell>
                  <Table.HeaderCell className="text-end">Bought</Table.HeaderCell>
                  <Table.HeaderCell className="text-end">Customer sales</Table.HeaderCell>
                  <Table.HeaderCell className="text-end">Agent profit</Table.HeaderCell>
                  <Table.HeaderCell />
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {list.map((a) => (
                  <AgentRow key={a.id} a={a} />
                ))}
              </Table.Body>
            </Table>
          )}
        </Tabs.Content>
        <Tabs.Content value="topups" className="divide-y">
          {pending.length === 0 ? (
            <Text size="small" className="px-6 py-6 text-ui-fg-muted">No top-ups waiting. When an agent sends a bank transfer it appears here.</Text>
          ) : (
            pending.map((t) => <TopupCard key={t.id} t={t} />)
          )}
        </Tabs.Content>
        <Tabs.Content value="history" className="divide-y">
          {(topups.data?.topups ?? []).filter((t) => t.status !== "pending").map((t) => (
            <TopupCard key={t.id} t={t} />
          ))}
        </Tabs.Content>
      </Tabs>
    </Container>
  )
}
