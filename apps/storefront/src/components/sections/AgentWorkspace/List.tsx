import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { PerPage } from "./PerPage"

/**
 * Building blocks for the agents workspace lists (bookings, purchases,
 * packages): page title, status chips, a search box, the table card and the
 * pager. They work without JavaScript: everything is plain links and a GET
 * form, so the URL always describes the view (?status=…&q=…&page=…&per=…).
 */

export type ListParams = { status?: string; q?: string; page?: string; per?: string }

export const PER_PAGE = [10, 25, 50] as const

export function readList(p: ListParams) {
  const per = PER_PAGE.includes(Number(p.per) as (typeof PER_PAGE)[number]) ? Number(p.per) : 10
  const page = Math.max(1, Math.floor(Number(p.page) || 1))
  const q = (p.q ?? "").trim().slice(0, 80)
  return { status: p.status || "all", q, page, per }
}

/** Builds ?query strings for links that change one part of the view. */
export function hrefFor(base: string, cur: { status: string; q: string; page: number; per: number }, change: Partial<{ status: string; q: string; page: number; per: number }>) {
  const next = { ...cur, ...change }
  const sp = new URLSearchParams()
  if (next.status && next.status !== "all") sp.set("status", next.status)
  if (next.q) sp.set("q", next.q)
  if (next.page > 1) sp.set("page", String(next.page))
  if (next.per !== 10) sp.set("per", String(next.per))
  const s = sp.toString()
  return s ? `${base}?${s}` : base
}

export function paginate<T>(rows: T[], page: number, per: number) {
  const pages = Math.max(1, Math.ceil(rows.length / per))
  const p = Math.min(page, pages)
  return { rows: rows.slice((p - 1) * per, p * per), page: p, pages, from: rows.length ? (p - 1) * per + 1 : 0, to: Math.min(rows.length, p * per) }
}

/** Matches a search against any of the given fields (case- and accent-insensitive). */
export function matches(q: string, ...fields: (string | number | null | undefined)[]) {
  if (!q) return true
  const norm = (s: string) => s.toLocaleLowerCase().normalize("NFKD").replace(/\p{Diacritic}/gu, "")
  const needle = norm(q)
  return fields.some((f) => f != null && norm(String(f)).includes(needle))
}

/** "Hotel Bookings List" style: the first word bold, the rest light. */
export function PageTitle({ text, testid }: { text: string; testid?: string }) {
  const [first, ...rest] = text.split(" ")
  return (
    <h1 className="ag-title" data-testid={testid}>
      <b>{first}</b>
      {rest.length ? ` ${rest.join(" ")}` : null}
    </h1>
  )
}

export function PageHead({ title, sub, actions, testid }: { title: string; sub?: string; actions?: React.ReactNode; testid?: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <PageTitle text={title} testid={testid} />
        {sub ? <p className="label-md mt-1 max-w-3xl text-secondary">{sub}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

export function StatusChips({
  base,
  cur,
  chips,
  label,
}: {
  base: string
  cur: { status: string; q: string; page: number; per: number }
  chips: { id: string; label: string; count: number }[]
  label: string
}) {
  return (
    <nav className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-0.5" aria-label={label}>
      {chips.map((c) => (
        <LocalizedClientLink
          key={c.id}
          href={hrefFor(base, cur, { status: c.id, page: 1 })}
          className="ag-chip"
          aria-current={cur.status === c.id ? "true" : undefined}
          data-testid={`chip-${c.id}`}
        >
          {c.label}
          {c.count ? <span className="ms-1.5 text-[12px] text-secondary tabular-nums">{c.count}</span> : null}
        </LocalizedClientLink>
      ))}
    </nav>
  )
}

/** Search inside the list: a GET form, so it works before scripts load. */
export function ListSearch({ cur, placeholder, clearLabel, base }: { cur: { status: string; q: string; per: number }; placeholder: string; clearLabel: string; base: string }) {
  return (
    <form method="get" role="search" className="flex items-center gap-2">
      {cur.status !== "all" ? <input type="hidden" name="status" value={cur.status} /> : null}
      {cur.per !== 10 ? <input type="hidden" name="per" value={cur.per} /> : null}
      <label className="relative">
        <span className="sr-only">{placeholder}</span>
        <svg className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-secondary" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          name="q"
          defaultValue={cur.q}
          maxLength={80}
          placeholder={placeholder}
          className="h-8 w-44 rounded-lg border bg-component ps-8 pe-2 text-[13px] text-primary placeholder:text-secondary sm:w-56"
          data-testid="list-search"
        />
      </label>
      {cur.q ? (
        <LocalizedClientLink href={hrefFor(base, { ...cur, page: 1 }, { q: "", page: 1 })} className="label-sm text-secondary underline">
          {clearLabel}
        </LocalizedClientLink>
      ) : null}
    </form>
  )
}

export function Pager({
  base,
  cur,
  page,
  pages,
  from,
  to,
  total,
  t,
}: {
  base: string
  cur: { status: string; q: string; page: number; per: number }
  page: number
  pages: number
  from: number
  to: number
  total: number
  t: (k: string, v?: Record<string, string | number>) => string
}) {
  // 1 2 … 10 11 12 … 14: first, last, and two either side of the current page.
  const nums: (number | "…")[] = []
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 1) nums.push(n)
    else if (nums[nums.length - 1] !== "…") nums.push("…")
  }
  const arrow = (dir: "prev" | "next") => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="rtl-flip">
      {dir === "prev" ? <path d="M19 12H5M11 18l-6-6 6-6" /> : <path d="M5 12h14M13 6l6 6-6 6" />}
    </svg>
  )
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3" data-testid="pager">
      <div className="flex items-center gap-3">
        <PerPage value={cur.per} options={[...PER_PAGE]} label={t("ws.perPage")} hrefs={PER_PAGE.map((n) => hrefFor(base, cur, { per: n, page: 1 }))} />
        <span className="label-sm text-secondary">{total ? t("ws.showing", { from, to, total }) : null}</span>
      </div>
      {pages > 1 ? (
        <nav className="flex flex-wrap items-center gap-1" aria-label="Pages">
          {page > 1 ? (
            <LocalizedClientLink href={hrefFor(base, cur, { page: page - 1 })} className="ag-btn-soft !h-8 !text-[13px]" rel="prev">
              {arrow("prev")} {t("ws.previous")}
            </LocalizedClientLink>
          ) : null}
          {nums.map((n, i) =>
            n === "…" ? (
              <span key={`e${i}`} className="ag-page-btn" aria-hidden="true">…</span>
            ) : (
              <LocalizedClientLink key={n} href={hrefFor(base, cur, { page: n })} className="ag-page-btn" aria-current={n === page ? "page" : undefined}>
                {n}
              </LocalizedClientLink>
            )
          )}
          {page < pages ? (
            <LocalizedClientLink href={hrefFor(base, cur, { page: page + 1 })} className="ag-btn-soft !h-8 !bg-component !text-[13px] border" rel="next">
              {t("ws.next")} {arrow("next")}
            </LocalizedClientLink>
          ) : null}
        </nav>
      ) : null}
    </div>
  )
}

export function Empty({ text }: { text: string }) {
  return <p className="label-md px-4 py-10 text-center text-secondary">{text}</p>
}
