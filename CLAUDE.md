# Labayak — project context for Claude Code

Labayak is a B2B multivendor marketplace for group Umrah packages. It is **Powered by GraceLink**: show "Powered by GraceLink" in the storefront footer, the admin and vendor panel footers, and the README.

## Roles
- **Admin** (Labayak/GraceLink): approves vendors, sets commissions, manages the platform.
- **Vendor**: lists services in one or more categories: Visa, Hotels, Catering, Transport.
- **Agency** (the buyer): builds a group package from several vendors' services and checks out.

## Architecture (planned)
- `/apps/backend`: Mercur on Medusa v2. Read https://docs.mercurjs.com and don't guess commands.
- `/apps/storefront`: Next.js App Router, TypeScript, Tailwind, next-intl (Arabic RTL and English).
- `/apps/vendor`: the Mercur vendor panel, if it's separate.
- `/packages/shared`: shared types.
- Local Postgres and Redis through docker-compose.

## Rules
- Currency SAR. Support Arabic RTL from day one.
- Payments go through a Saudi gateway (Moyasar, HyperPay or Tap). Don't assume Stripe Connect.
- Animations: Motion and Lenis. Animate only transform and opacity, respect `prefers-reduced-motion`, and lazy-load heavy animated components. Lighthouse budget: performance 90 or higher, LCP under 2.5s, CLS under 0.1.
- TypeScript strict. Never commit secrets: use `.env.example`.
- Branches: `feature/*` and `fix/*`. Changes reach `main` through PRs.
- Ask before anything you can't undo.

The full setup task is in `docs/build-prompt.md`.
