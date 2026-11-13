# Labayak — project context for Claude Code

Labayak is a B2B multivendor marketplace for group Umrah packages. It is **Powered by GraceLink**: show "Powered by GraceLink" in the storefront footer, the admin and vendor panel footers, and the README.

## Roles
- **Admin** (Labayak/GraceLink): approves vendors, sets commissions, manages the platform.
- **Vendor**: lists services in one or more categories: Visa, Hotels, Catering, Transport.
- **Agency** (the buyer): builds a group package from several vendors' services and checks out.

## Architecture
Scaffolded from the Mercur v2.4.1 `basic` template (Turborepo + Bun workspaces):
- `packages/api/`: Mercur on Medusa v2 — custom modules, workflows, links, API routes, subscribers, `src/scripts/seed.ts`.
- `apps/admin/`: admin panel host app (port 7000). Extend via `src/routes`, `src/widgets`, `src/_navigation.ts`.
- `apps/vendor/`: vendor panel host app (port 7001). Same extension points.
- `apps/storefront/`: Next.js storefront (port 3000). Still the Mercur demo design — to be rebuilt for Labayak (Arabic RTL + English, Umrah package builder).
- `docker-compose.yml`: local Postgres + Redis.

Mercur's own agent guidance follows; read the bundled docs in `node_modules/@mercurjs/docs` before changing marketplace logic.

@AGENTS.md

## Rules
- Currency SAR. Support Arabic RTL from day one.
- Payments: agency **wallet** (prepaid, topped up by bank transfer and approved by an admin) plus **Tabby** and **Tamara**. No card gateway for now. Don't assume Stripe Connect.
  - Wallet money only moves through `applyWalletTransaction` (`packages/api/src/workflows/wallet/utils`), under a per-agency lock, with a ledger row for every change.
  - Checkout debit happens in the `validate` hook of Mercur's cart completion (`src/workflows/hooks/wallet-checkout.ts`) and is compensated automatically if the order fails.
- Hotels come from LiteAPI (`packages/api/src/lib/liteapi`). Agencies only ever reference a server-side quote (`hotel_booking` with status `quoted`); never accept prices from the client, and never return `net_amount`/markup in store routes (`publicBooking`). Booking runs `bookHotelWorkflow` (wallet debit → supplier book → confirm, compensated on failure).
- Storefront text goes through `src/i18n` (`useT()` in client components, `getT()` in server components). Add every new string to both `en.ts` and `ar.ts`. Use logical Tailwind classes (`ms-`, `pe-`, `text-start`) so layouts mirror in RTL.
- Animations: Motion and Lenis. Animate only transform and opacity, respect `prefers-reduced-motion`, and lazy-load heavy animated components. Lighthouse budget: performance 90 or higher, LCP under 2.5s, CLS under 0.1.
- TypeScript strict. Never commit secrets: use `.env.example`.
- Branches: `feature/*` and `fix/*`. Changes reach `main` through PRs.
- Ask before anything you can't undo.

The original setup brief is in `docs/build-prompt.md`; the scaffold is done.
