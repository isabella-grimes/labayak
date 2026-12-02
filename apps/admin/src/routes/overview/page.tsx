import { useId, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { Tooltip } from "@medusajs/ui"
import {
  ArrowUpRightMini,
  BuildingStorefront,
  ChatBubbleLeftRight,
  EllipsisHorizontal,
  ReceiptPercent,
  ShoppingBag,
  SquaresPlus,
  Users,
} from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { adminApi } from "../../lib/api"
import makkah from "../../assets/overview/makkah.webp"
import madinah from "../../assets/overview/madinah.webp"
import maqam from "../../assets/overview/maqam.webp"
import crowd from "../../assets/overview/crowd.webp"
import "./overview.css"

export const config: RouteConfig = {
  label: "Dashboard",
  icon: SquaresPlus,
  // First in the sidebar, so the admin panel opens here.
  rank: -1,
}

type Overview = {
  today: number
  week: { days: number[]; last_week: number[]; total: number; change: number | null }
  trend: { year: number; month: number; this_year: number[]; last_year: number[]; average_this_year: number; average_last_year: number }
  orders: { completed: number; in_progress: number; waiting: number }
  packages: {
    live: number
    showcase: {
      id: string
      title: string
      agency_name: string | null
      origin_city: string | null
      trip_type: "umrah" | "hajj"
      nights: number
      price_per_person: number | null
      seats_left: number
      seats_total: number
      featured: boolean
      url: string
    }[]
  }
  agents: { total: number; top: { id: string; name: string; paid: number; pending: number; sales: number; live_packages: number }[] }
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const PHOTOS = [makkah, madinah, maqam]
const AGENT_COLORS = ["#4cc77f", "#4a63f0", "#9c6bff"]

const sar = (n: number) => `SAR ${Math.round(n).toLocaleString("en-US")}`
const compact = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}k` : `${Math.round(n)}`
const pct = (n: number) => `${Math.abs(n * 100).toFixed(1)}%`
const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ")

/** A white, softly rounded panel like the reference design. */
function Card({ title, action, children, testId }: { title: string; action?: ReactNode; children: ReactNode; testId?: string }) {
  return (
    <section className="lb-card" data-testid={testId}>
      <div className="lb-card-head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function RoundLink({ to, label, children }: { to: string; label: string; children: ReactNode }) {
  return (
    <Tooltip content={label}>
      <Link to={to} aria-label={label} className="lb-round">
        {children}
      </Link>
    </Tooltip>
  )
}

function Change({ value, suffix }: { value: number | null; suffix?: string }) {
  if (value === null || !isFinite(value)) {
    return <span className="lb-change">{suffix ? "Nothing to compare with last week yet" : null}</span>
  }
  const up = value >= 0
  return (
    <span className={suffix ? "lb-change" : undefined}>
      <span className={cx("lb-badge", up ? "lb-up" : "lb-down")}>
        {up ? "↑" : "↓"} {pct(value)}
      </span>
      {suffix ? <span>{suffix}</span> : null}
    </span>
  )
}

/** This week's sales by day, with last week as a dashed line. */
function SalesCard({ data }: { data: Overview }) {
  const { days, last_week, total, change } = data.week
  const max = Math.max(1, ...days, ...last_week)
  const h = (v: number) => Math.max(12, (v / max) * 88)
  const line = last_week.map((v, i) => `${((i + 0.5) / 7) * 100},${100 - Math.max(12, (v / max) * 88)}`).join(" ")
  return (
    <Card
      title="Sales"
      testId="sales-card"
      action={
        <RoundLink to="/sales-orders" label="Sales & Orders">
          <EllipsisHorizontal />
        </RoundLink>
      }
    >
      <p className="lb-big" data-testid="week-total">{sar(total)}</p>
      <Change value={change} suffix="vs the same days last week" />
      <div className="lb-bars">
        <div className="lb-bars-row">
          {days.map((v, i) => (
            <div key={i} className="lb-bar-col" title={`${DAYS[i]}: ${sar(v)}`}>
              {i === data.today ? <span className="lb-bar-tip" style={{ bottom: `${h(v)}%` }}>{compact(v)}</span> : null}
              <div className={cx("lb-bar", i === data.today && "is-today", i > data.today && "is-future")} style={{ height: `${h(v)}%` }} />
            </div>
          ))}
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={line} fill="none" stroke="var(--lb-pink)" strokeWidth="1.5" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <div className="lb-days">
        {DAYS.map((d, i) => (
          <span key={d} className={i === data.today ? "is-today" : undefined}>{d}</span>
        ))}
      </div>
      <div className="lb-legend">
        <span><i className="lb-dot" style={{ background: "var(--lb-blue)" }} /> This week (paid)</span>
        <span><i className="lb-dash-line" style={{ borderColor: "var(--lb-pink)" }} /> Last week</span>
      </div>
    </Card>
  )
}

function PackagesCard({ data }: { data: Overview }) {
  const list = data.packages.showcase
  return (
    <Card
      title="Package overview"
      action={
        <span className="lb-sub">
          {data.packages.live} live on the customer site ·{" "}
          <Link to="/packages" className="lb-link">All packages</Link>
        </span>
      }
    >
      {list.length ? (
        <div className="lb-pkgs">
          {list.map((p, i) => (
            <article key={p.id} className="lb-pkg" data-testid="package-card">
              <div className="lb-pkg-photo">
                <img src={p.trip_type === "hajj" ? crowd : PHOTOS[i % PHOTOS.length]} alt="" width={720} height={450} loading="lazy" decoding="async" />
                <span className={cx("lb-tag start", p.featured ? "featured" : "live")}>{p.featured ? "Featured" : "Published"}</span>
                <span className="lb-tag end">{p.trip_type === "hajj" ? "Hajj" : "Umrah"}</span>
              </div>
              <div className="lb-pkg-body">
                <h3 title={p.title}>{p.title}</h3>
                <span className="lb-pkg-meta">{[p.origin_city, p.nights ? `${p.nights} nights` : null, p.agency_name].filter(Boolean).join(" · ")}</span>
                <span className={cx("lb-seats", p.seats_total > 0 && p.seats_left <= 2 && "low")}>
                  {p.seats_total ? `${p.seats_left} of ${p.seats_total} seats left` : "Seats not set"}
                </span>
                <div className="lb-pkg-foot">
                  <p className="lb-price">
                    {p.price_per_person == null ? "—" : sar(p.price_per_person)}
                    <small>/person</small>
                  </p>
                  <a href={p.url} target="_blank" rel="noopener" className="lb-explore" aria-label={`Explore ${p.title} on the customer site`}>
                    Explore <ArrowUpRightMini />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="lb-empty">No packages are live on the customer site yet.</p>
      )}
    </Card>
  )
}

/** Team orders by stage, as a ring. */
function OrdersCard({ data }: { data: Overview }) {
  const hatch = `h${useId().replace(/[^a-zA-Z0-9]/g, "")}`
  const { completed, in_progress, waiting } = data.orders
  const total = completed + in_progress + waiting
  const parts = [
    { key: "completed", label: "Completed", value: completed, stroke: "var(--lb-rose)", dot: { background: "var(--lb-rose)" } },
    { key: "in_progress", label: "With teams", value: in_progress, stroke: "var(--lb-green)", dot: { background: "var(--lb-green)" } },
    { key: "waiting", label: "Waiting for a team", value: waiting, stroke: `url(#${hatch})`, dot: undefined },
  ]
  const R = 70
  const C = 2 * Math.PI * R
  const gap = 10
  let offset = 0
  return (
    <Card
      title="Team orders"
      testId="orders-card"
      action={
        <RoundLink to="/sales-orders" label="Assign paid orders to teams">
          <EllipsisHorizontal />
        </RoundLink>
      }
    >
      <div className="lb-ring-wrap">
        <div className="lb-ring">
          <svg viewBox="0 0 200 200" role="img" aria-label={`${total} orders: ${completed} completed, ${in_progress} with teams, ${waiting} waiting for a team`}>
            <defs>
              <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="6" height="6" fill="#ececec" />
                <line x1="0" y1="0" x2="0" y2="6" stroke="#9b9b9b" strokeWidth="2.5" />
              </pattern>
            </defs>
            {total === 0 ? <circle cx="100" cy="100" r={R} fill="none" stroke="var(--border-base)" strokeWidth="28" /> : null}
            {parts.map((p) => {
              if (!p.value) return null
              const share = (p.value / total) * C
              const len = Math.max(0.1, share - (parts.filter((x) => x.value).length > 1 ? gap : 0))
              const el = (
                <circle
                  key={p.key}
                  cx="100"
                  cy="100"
                  r={R}
                  fill="none"
                  stroke={p.stroke}
                  strokeWidth="28"
                  strokeLinecap="round"
                  strokeDasharray={`${len} ${C - len}`}
                  strokeDashoffset={-offset - (parts.filter((x) => x.value).length > 1 ? gap / 2 : 0)}
                />
              )
              offset += share
              return el
            })}
          </svg>
          <div className="lb-ring-center">
            <strong data-testid="orders-total">{total}</strong>
            <span className="lb-chip">Orders</span>
          </div>
        </div>
        <ul className="lb-ring-legend">
          {parts.map((p) => (
            <li key={p.key}>
              <span><i className={cx("lb-dot", !p.dot && "lb-hatch-dot")} style={p.dot} /> {p.label}</span>
              <p>
                {total ? Math.round((p.value / total) * 100) : 0}%<small>{p.value}</small>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

/** Monthly sales this year against last year. */
function TrendCard({ data }: { data: Overview }) {
  const ids = `t${useId().replace(/[^a-zA-Z0-9]/g, "")}`
  const { this_year, last_year, month, year, average_this_year, average_last_year } = data.trend
  const max = Math.max(1, ...this_year, ...last_year)
  const W = 360
  const H = 176
  const base = H - 8
  const x = (i: number) => (i / 11) * W
  const y = (v: number) => base - (v / max) * (H - 28)
  const path = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")
  const soFar = this_year.slice(0, month + 1)
  const change = average_last_year ? (average_this_year - average_last_year) / average_last_year : null
  return (
    <Card title="Sales trend" testId="trend-card">
      <div className="lb-trend">
        <span className="lb-year">{year}</span>
        <span className={cx("lb-trend-tip", month <= 1 && "at-start", month >= 10 && "at-end")} style={{ left: `${(month / 11) * 100}%` }}>SAR {compact(this_year[month])}</span>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Paid sales by month in ${year} and ${year - 1}`}>
          <defs>
            <pattern id={`${ids}a`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#f06ba8" strokeWidth="3" />
            </pattern>
            <pattern id={`${ids}b`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#9c6bff" strokeWidth="2" opacity="0.5" />
            </pattern>
          </defs>
          <path d={`${path(last_year)} L${W},${base} L0,${base} Z`} fill={`url(#${ids}b)`} />
          <path d={path(last_year)} fill="none" stroke="var(--lb-violet)" strokeWidth="1.5" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
          <path d={`${path(soFar)} L${x(soFar.length - 1)},${base} L0,${base} Z`} fill={`url(#${ids}a)`} />
          <path d={path(soFar)} fill="none" stroke="var(--lb-pink)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <line x1={x(month)} x2={x(month)} y1="0" y2={base} stroke="var(--fg-base)" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="lb-months">
          {MONTHS.map((m, i) => (
            <span key={m} className={cx(i === month && "is-now", i % 2 === 1 && i !== month && "odd")}>{m}</span>
          ))}
        </div>
      </div>
      <div className="lb-avgs">
        <div>
          <span className="lb-small">Average a month, {year - 1}</span>
          <p className="lb-num">{sar(average_last_year)}</p>
        </div>
        <div>
          <span className="lb-small">Average a month, {year} so far</span>
          <p className="lb-num">
            {sar(average_this_year)} {change !== null ? <Change value={change} /> : null}
          </p>
        </div>
      </div>
      <div className="lb-legend">
        <span><i className="lb-dot" style={{ background: "var(--lb-pink)" }} /> {year}</span>
        <span><i className="lb-dash-line" style={{ borderColor: "var(--lb-violet)" }} /> {year - 1}</span>
      </div>
    </Card>
  )
}

function AgentsCard({ data }: { data: Overview }) {
  const top = data.agents.top
  const most = Math.max(1, ...top.map((a) => a.paid + a.pending))
  const SEGMENTS = 28
  return (
    <Card
      title="Top agents this year"
      testId="agents-card"
      action={
        <RoundLink to="/agents" label="All agents">
          <EllipsisHorizontal />
        </RoundLink>
      }
    >
      {top.length ? (
        <div className="lb-agents">
          {top.map((a, i) => {
            const total = a.paid + a.pending
            const filled = Math.max(1, Math.round((total / most) * SEGMENTS))
            const paidSegs = total ? Math.round((a.paid / total) * filled) : 0
            const initials = a.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()
            const color = AGENT_COLORS[i]
            return (
              <div key={a.id} className="lb-agent" data-testid="top-agent">
                <div className="lb-agent-top">
                  <span className="lb-agent-name">
                    <span className="lb-avatar" aria-hidden="true">{initials}</span>
                    <b title={a.name}>{a.name}</b>
                    {i === 0 ? <span className="lb-top">Top</span> : null}
                  </span>
                  <span className="lb-agent-amount">{sar(a.paid)}</span>
                </div>
                <div className="lb-segs" role="img" aria-label={`${sar(a.paid)} paid, ${sar(a.pending)} awaiting payment`}>
                  {Array.from({ length: SEGMENTS }, (_, s) => (
                    <span key={s} style={s < paidSegs ? { background: color } : s < filled ? { background: color, opacity: 0.3 } : undefined} />
                  ))}
                </div>
                <div className="lb-agent-foot">
                  <span>
                    <span><i className="lb-dot" style={{ background: color }} /> Paid</span>
                    <span><i className="lb-dot" style={{ background: color, opacity: 0.3 }} /> Awaiting payment</span>
                  </span>
                  <span>
                    <Tooltip content="Sales this year"><span><ReceiptPercent /> {a.sales}</span></Tooltip>
                    <Tooltip content="Packages live"><span><ShoppingBag /> {a.live_packages}</span></Tooltip>
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <p className="lb-empty">No agent sales this year yet.</p>
      )}
    </Card>
  )
}

/**
 * The admin Dashboard: this week's sales, packages live on the customer
 * site, team orders by stage, the year's sales trend and the top agents.
 */
export default function OverviewPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => adminApi<Overview>("/admin/overview"),
    refetchInterval: 60_000,
  })
  const date = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Riyadh" }).format(new Date())
  return (
    <div className="lb-dash">
      <header className="lb-head">
        <div>
          <h1>Dashboard</h1>
          <span className="lb-sub">{date} · Saudi time</span>
        </div>
        <nav className="lb-nav" aria-label="Shortcuts">
          <span className="lb-pill" aria-current="page"><SquaresPlus /> Dashboard</span>
          <RoundLink to="/sales-orders" label="Sales & Orders"><ReceiptPercent /></RoundLink>
          <RoundLink to="/teams" label="Departments and teams"><BuildingStorefront /></RoundLink>
          <RoundLink to="/agents" label="Agents"><Users /></RoundLink>
          <RoundLink to="/packages" label="Packages"><ShoppingBag /></RoundLink>
          <RoundLink to="/messages" label="Messages"><ChatBubbleLeftRight /></RoundLink>
        </nav>
      </header>
      {isLoading ? (
        <div className="lb-row1" aria-busy="true">
          <div className="lb-skeleton" />
          <div className="lb-skeleton" />
        </div>
      ) : error || !data ? (
        <Card title="Dashboard">
          <p className="lb-error">{(error as Error)?.message ?? "Could not load the dashboard"}</p>
        </Card>
      ) : (
        <>
          <div className="lb-row1">
            <SalesCard data={data} />
            <PackagesCard data={data} />
          </div>
          <div className="lb-row2">
            <OrdersCard data={data} />
            <TrendCard data={data} />
            <AgentsCard data={data} />
          </div>
        </>
      )}
    </div>
  )
}
