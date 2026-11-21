# Labayak API

Mercur 2.4 on Medusa 2.22. Custom code is in `src/`:

| Folder | What |
|---|---|
| `api/` | Routes for admin (`/admin`), teams (`/vendor`) and storefronts (`/store`); `middlewares.ts` holds the validation, authentication, rate limits and account guards |
| `modules/` | Packages, wallet, hotel bookings, Tabby, Tamara, messaging, platform settings… |
| `workflows/` | Multi-step money flows (wallet, hotel booking) with compensation |
| `lib/` | Shared logic: agents, teams (`departments`), packages, places, offers (signed prices), security, LiteAPI, notifications, plugins |
| `jobs/`, `subscribers/`, `links/`, `scripts/` | Scheduled jobs, event handlers, module links, seed and maintenance scripts |

Money only moves through `applyWalletTransaction`, under a lock, with a ledger row for every change. Prices never come from the browser. See [`docs/security-review.md`](../../docs/security-review.md) and the [main README](../../README.md).

Commands: `bun run dev`, `bun run build`, `bun run codegen` (route types used by the storefront's typed client), `bunx medusa db:migrate`.

Powered by GraceLink.
