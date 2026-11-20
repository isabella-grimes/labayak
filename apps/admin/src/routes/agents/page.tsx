import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge, Button, Container, Heading, Input, Label, Table, Text, toast } from "@medusajs/ui"
import { Users } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi } from "../../lib/api"
import { PageTabs } from "../../components/page-tabs"

export const config: RouteConfig = {
  label: "Agents",
  icon: Users,
  rank: 1,
}

type Agent = {
  id: string
  email: string
  company_name: string | null
  phone: string | null
  status: "approved" | "suspended"
  department_id: string | null
  department_name: string | null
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
type Team = { id: string; name: string; status: string }
type Tx = { id: string; type: "credit" | "debit"; amount: number; reason: string; note: string | null; balance_after: number; created_at: string }
type Topup = {
  id: string
  customer_id: string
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
  team_name: string | null
}

const sar = (n: number) => `SAR ${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const select = "h-8 rounded-md border border-ui-border-base bg-ui-bg-field px-2 text-sm text-ui-fg-base"
const name = (a: { company_name: string | null; email: string }) => a.company_name || a.email
const useAgents = () =>
  useQuery({ queryKey: ["admin-agents"], queryFn: () => adminApi<{ agents: Agent[]; teams: Team[] }>("/admin/agents") })

function NewAgent({ teams, onDone }: { teams: Team[]; onDone: () => void }) {
  const qc = useQueryClient()
  const [f, setF] = useState({ team_id: "", company_name: "", first_name: "", last_name: "", email: "", phone: "", password: "" })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  const create = useMutation({
    mutationFn: () => adminApi("/admin/agents", { method: "POST", body: { ...f, last_name: f.last_name || null, phone: f.phone || null } }),
    onSuccess: () => {
      toast.success("Agent created. We emailed them a sign-in link; give them the password yourself.")
      qc.invalidateQueries({ queryKey: ["admin-agents"] })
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
      className="grid gap-3 px-6 py-4 md:grid-cols-3"
      data-testid="admin-new-agent"
      onSubmit={(e) => {
        e.preventDefault()
        create.mutate()
      }}
    >
      <div className="flex flex-col gap-1">
        <Label size="small">Team that looks after it</Label>
        <select name="team_id" className={select} value={f.team_id} onChange={set("team_id")} required>
          <option value="">Choose a team</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>
      {fields.map(([k, l, type]) => (
        <div key={k} className="flex flex-col gap-1">
          <Label size="small">{l}</Label>
          <Input name={k} type={type ?? "text"} value={f[k]} onChange={set(k)} required={!l.includes("optional")} />
        </div>
      ))}
      <div className="flex items-end gap-2">
        <Button type="submit" size="small" isLoading={create.isPending} data-testid="admin-create-agent">
          Create agent
        </Button>
        <Button type="button" size="small" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

/** Wallet statement plus a manual credit or debit (with a note the agent sees). */
function Wallet({ a }: { a: Agent }) {
  const qc = useQueryClient()
  const { data } = useQuery({
    queryKey: ["admin-agent", a.id],
    queryFn: () => adminApi<{ transactions: Tx[]; delete_blockers: string[] }>(`/admin/agents/${a.id}`),
  })
  const [adj, setAdj] = useState({ type: "credit", amount: "", note: "" })
  const adjust = useMutation({
    mutationFn: () => adminApi(`/admin/agents/${a.id}/wallet`, { method: "POST", body: { ...adj, amount: Number(adj.amount) } }),
    onSuccess: () => {
      toast.success(adj.type === "credit" ? "Wallet credited" : "Wallet debited")
      setAdj({ type: "credit", amount: "", note: "" })
      qc.invalidateQueries({ queryKey: ["admin-agents"] })
      qc.invalidateQueries({ queryKey: ["admin-agent", a.id] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <div className="flex flex-col gap-3 bg-ui-bg-subtle px-6 py-3">
      <form
        className="flex flex-wrap items-end gap-2"
        data-testid="wallet-adjust"
        onSubmit={(e) => {
          e.preventDefault()
          if (window.confirm(`${adj.type === "credit" ? "Add" : "Take"} ${sar(Number(adj.amount))} ${adj.type === "credit" ? "to" : "from"} ${name(a)}'s wallet?`)) adjust.mutate()
        }}
      >
        <select className={select} value={adj.type} onChange={(e) => setAdj({ ...adj, type: e.target.value })}>
          <option value="credit">Credit (add)</option>
          <option value="debit">Debit (take)</option>
        </select>
        <Input size="small" className="w-32" type="number" min="0.01" step="0.01" placeholder="Amount (SAR)" required value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: e.target.value })} />
        <Input size="small" className="min-w-64 flex-1" placeholder="Reason (the agent sees it on their statement)" required minLength={3} value={adj.note} onChange={(e) => setAdj({ ...adj, note: e.target.value })} />
        <Button size="small" variant="secondary" type="submit" isLoading={adjust.isPending}>
          Adjust wallet
        </Button>
      </form>
      {!data ? (
        <Text size="small" className="text-ui-fg-muted">Loading…</Text>
      ) : data.transactions.length === 0 ? (
        <Text size="small" className="text-ui-fg-muted">No wallet activity yet.</Text>
      ) : (
        data.transactions.slice(0, 20).map((t) => (
          <div key={t.id} className="flex justify-between gap-4 text-sm">
            <span className="text-ui-fg-subtle">
              {new Date(t.created_at).toLocaleDateString("en-GB")} · {t.reason.replace(/_/g, " ")}
              {t.note ? ` · ${t.note}` : ""}
            </span>
            <span>
              {t.type === "credit" ? "+" : "−"}
              {sar(t.amount)} → {sar(t.balance_after)}
            </span>
          </div>
        ))
      )}
      {data && data.delete_blockers.length > 0 && (
        <Text size="xsmall" className="text-ui-fg-muted">Can't be deleted yet: {data.delete_blockers.join("; ")}.</Text>
      )}
    </div>
  )
}

function AgentRow({ a, teams, open, toggle }: { a: Agent; teams: Team[]; open: boolean; toggle: () => void }) {
  const qc = useQueryClient()
  const done = () => qc.invalidateQueries({ queryKey: ["admin-agents"] })
  const act = useMutation({
    mutationFn: (body: Record<string, unknown>) => adminApi(`/admin/agents/${a.id}`, { method: "POST", body }),
    onSuccess: (_d, body) => {
      toast.success(
        body.action === "password" ? "Password changed" : body.action === "team" ? "Moved to the new team" : body.action === "suspend" ? "Agent suspended" : "Agent reactivated"
      )
      done()
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const remove = useMutation({
    mutationFn: () => adminApi(`/admin/agents/${a.id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Agent deleted")
      done()
    },
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <>
      <Table.Row data-testid="admin-agent-row">
        <Table.Cell>
          <button type="button" className="text-start" onClick={toggle}>
            <Text size="small" weight="plus">{name(a)}</Text>
            <Text size="xsmall" className="text-ui-fg-subtle">
              {a.email}
              {a.phone ? ` · ${a.phone}` : ""}
            </Text>
          </button>
        </Table.Cell>
        <Table.Cell>
          <select
            aria-label={`Team for ${name(a)}`}
            className={`${select} max-w-48`}
            value={a.department_id ?? ""}
            onChange={(e) => {
              const t = teams.find((x) => x.id === e.target.value)
              if (t && window.confirm(`Move ${name(a)} to ${t.name}? That team will then review its top-ups.`)) act.mutate({ action: "team", team_id: t.id })
            }}
          >
            {!a.department_id && <option value="">No team</option>}
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Table.Cell>
        <Table.Cell>
          <Badge size="2xsmall" color={a.status === "approved" ? "green" : "grey"}>{a.status === "approved" ? "Active" : "Suspended"}</Badge>
        </Table.Cell>
        <Table.Cell className="text-end">
          {sar(a.wallet_balance)}
          {a.pending_topups ? <Text size="xsmall" className="text-ui-fg-subtle">{a.pending_topups} top-up(s) waiting</Text> : null}
        </Table.Cell>
        <Table.Cell className="text-end">
          {a.purchases} · {sar(a.purchases_total)}
        </Table.Cell>
        <Table.Cell className="text-end">
          {a.sales} · {sar(a.sales_revenue)}
        </Table.Cell>
        <Table.Cell className="text-end">{sar(a.profit)}</Table.Cell>
        <Table.Cell className="text-end">{a.live_packages}</Table.Cell>
        <Table.Cell>
          <div className="flex justify-end gap-1">
            <Button size="small" variant="transparent" onClick={toggle}>
              {open ? "Hide" : "Wallet"}
            </Button>
            <Button
              size="small"
              variant="secondary"
              isLoading={act.isPending}
              onClick={() => {
                if (a.status === "approved") {
                  const note = window.prompt(`Suspend ${name(a)}? They can't sign in until reactivated. Reason (optional):`)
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
              data-testid="admin-delete-agent"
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
          <td colSpan={9} className="p-0">
            <Wallet a={a} />
          </td>
        </tr>
      )}
    </>
  )
}

function AgentsList() {
  const [q, setQ] = useState("")
  const [team, setTeam] = useState("")
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const { data, isLoading, error } = useAgents()
  const agents = data?.agents ?? []
  const teams = data?.teams ?? []
  const shown = agents.filter(
    (a) =>
      (!team || (a.department_id ?? "") === team) &&
      (!q || `${a.company_name} ${a.email} ${a.phone ?? ""}`.toLowerCase().includes(q.toLowerCase()))
  )
  const total = (k: keyof Agent) => shown.reduce((s, a) => s + Number(a[k] || 0), 0)
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-start justify-between gap-3 px-6 py-4">
        <div>
          <Heading>Agents</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Every agency, the team that looks after it, its wallet, what it bought and what it sold to customers. Create agents for any team,
            move them between teams, suspend, reset passwords, adjust wallets and delete them.
          </Text>
        </div>
        {!adding && (
          <Button size="small" onClick={() => setAdding(true)} data-testid="admin-add-agent">
            Add agent
          </Button>
        )}
      </div>
      {adding && <NewAgent teams={teams} onDone={() => setAdding(false)} />}
      <div className="flex flex-wrap items-center gap-2 px-6 py-3">
        <Input size="small" className="max-w-xs" placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={select} value={team} onChange={(e) => setTeam(e.target.value)}>
          <option value="">All teams</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <Text size="small" className="ms-auto text-ui-fg-subtle">
          {shown.length} agents · wallets {sar(total("wallet_balance"))} · bought {sar(total("purchases_total"))} · customer sales {sar(total("sales_revenue"))}
        </Text>
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading…</Text>
      ) : error ? (
        <Text className="px-6 py-4 text-ui-fg-error">{(error as Error).message}</Text>
      ) : (
        <div className="overflow-x-auto">
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Agent</Table.HeaderCell>
              <Table.HeaderCell>Team</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Wallet</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Bought</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Customer sales</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Agent profit</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Live packages</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {shown.map((a) => (
              <AgentRow key={a.id} a={a} teams={teams} open={open === a.id} toggle={() => setOpen(open === a.id ? null : a.id)} />
            ))}
          </Table.Body>
        </Table>
        </div>
      )}
    </Container>
  )
}

function TopupRow({ t }: { t: Topup }) {
  const qc = useQueryClient()
  const [note, setNote] = useState("")
  const review = useMutation({
    mutationFn: (action: "approve" | "reject") => adminApi(`/admin/agent-topups/${t.id}`, { method: "POST", body: { action, note: note || undefined } }),
    onSuccess: (_d, action) => {
      toast.success(action === "approve" ? `${sar(t.amount)} added to the agent's wallet` : "Top-up rejected")
      qc.invalidateQueries({ queryKey: ["admin-topups"] })
      qc.invalidateQueries({ queryKey: ["admin-agents"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <Table.Row data-testid="admin-topup">
      <Table.Cell>
        <Text size="small" weight="plus">{t.agent ? name(t.agent) : t.customer_id}</Text>
        <Text size="xsmall" className="text-ui-fg-subtle">{t.team_name ?? "No team"}</Text>
      </Table.Cell>
      <Table.Cell className="text-end">{sar(t.amount)}</Table.Cell>
      <Table.Cell>
        <Text size="small">
          {t.bank_name} · {t.transfer_reference}
        </Text>
        {t.note ? <Text size="xsmall" className="text-ui-fg-subtle">“{t.note}”</Text> : null}
        {t.receipt_url && /^https?:\/\//i.test(t.receipt_url) ? (
          <a href={t.receipt_url} target="_blank" rel="noreferrer" className="text-sm text-ui-fg-interactive">
            Receipt
          </a>
        ) : null}
      </Table.Cell>
      <Table.Cell>{new Date(t.transfer_date ?? t.created_at).toLocaleDateString("en-GB")}</Table.Cell>
      <Table.Cell>
        {t.status === "pending" ? (
          <div className="flex flex-wrap items-center gap-1">
            <Input size="small" className="w-44" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <Button size="small" isLoading={review.isPending} onClick={() => review.mutate("approve")} data-testid="admin-approve-topup">
              Approve
            </Button>
            <Button size="small" variant="secondary" onClick={() => review.mutate("reject")}>
              Reject
            </Button>
          </div>
        ) : (
          <>
            <Badge size="2xsmall" color={t.status === "approved" ? "green" : "red"}>{t.status === "approved" ? "Approved" : "Rejected"}</Badge>
            {t.admin_note ? <Text size="xsmall" className="text-ui-fg-subtle">{t.admin_note}</Text> : null}
          </>
        )}
      </Table.Cell>
    </Table.Row>
  )
}

function Topups() {
  const [status, setStatus] = useState("pending")
  const { data } = useQuery({
    queryKey: ["admin-topups", status],
    queryFn: () => adminApi<{ topups: Topup[] }>(`/admin/agent-topups${status ? `?status=${status}` : ""}`),
  })
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
        <div>
          <Heading>Wallet top-ups</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Bank transfers agents sent to top up their wallet. The agent's team usually checks them; you can approve or reject any of them here.
          </Text>
        </div>
        <select className={select} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="pending">Waiting</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="">All</option>
        </select>
      </div>
      {(data?.topups ?? []).length === 0 ? (
        <Text size="small" className="px-6 py-6 text-ui-fg-muted">Nothing here.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Agent</Table.HeaderCell>
              <Table.HeaderCell className="text-end">Amount</Table.HeaderCell>
              <Table.HeaderCell>Transfer</Table.HeaderCell>
              <Table.HeaderCell>Sent</Table.HeaderCell>
              <Table.HeaderCell>Review</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data!.topups.map((t) => (
              <TopupRow key={t.id} t={t} />
            ))}
          </Table.Body>
        </Table>
      )}
    </Container>
  )
}

/** Agents (agencies): everything a team can do for its own agents, for every agent, plus wallet adjustments. */
export default function AgentsPage() {
  return (
    <PageTabs
      tabs={[
        { id: "agents", label: "Agents", Section: AgentsList },
        { id: "topups", label: "Wallet top-ups", Section: Topups },
      ]}
    />
  )
}
