# Setup prompt for Claude Code

Paste this into Claude Code with this repo open.

---

This repo is **Labayak**, a B2B multivendor marketplace for group Umrah packages, **Powered by GraceLink**. Read CLAUDE.md and README.md first.

Scaffold the project and the local dev environment. Don't build features yet: scaffold, configure, and plan.

## Stack
- Backend: Mercur (Medusa v2). Use the official create command from https://docs.mercurjs.com.
- Admin and vendor panels: the ones Mercur provides.
- Storefront: Next.js (App Router, TypeScript, Tailwind), with next-intl for Arabic (RTL) and English.
- Animations: Motion and Lenis, following the rules in CLAUDE.md.
- Postgres and Redis through docker-compose.
- One package manager everywhere: whatever Mercur recommends.

## Tasks
1. Check that Node LTS and Docker are installed. Stop and tell me if either is missing.
2. Monorepo layout: `/apps/backend`, `/apps/storefront`, `/apps/vendor` (if separate), `/packages/shared`, `/docs`.
3. Add `docker-compose.yml` and a commented `.env.example` per app. Make sure `.env` is gitignored.
4. Root scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `db:migrate`, `db:seed`.
5. ESLint, Prettier, TypeScript strict, Husky and lint-staged.
6. GitHub Actions:
   - CI on PRs: install, lint, typecheck, test, build
   - Lighthouse CI on the storefront with the budget in CLAUDE.md
7. PR template, issue templates (bug, feature), CONTRIBUTING.md.
8. Branding: Labayak name and logo placeholder, and a "Powered by GraceLink" footer on the storefront and both panels.
9. Default currency SAR. Add a placeholder payment module for a Saudi gateway (Moyasar, HyperPay or Tap).
10. Create GitHub milestones M1–M5 with issues, matching the roadmap in README.md.
11. Start the full stack locally and confirm all apps start. Commit on a `feature/scaffold` branch, open a PR, and summarize the local URLs and any manual steps left for me.
