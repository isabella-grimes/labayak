# Labayak

**B2B multivendor marketplace for group Umrah packages.**

*Powered by GraceLink*

---

## What Labayak does

Labayak is an Umrah marketplace run by one operator (Labayak / GraceLink) with two storefronts.

- **Admin** has full control. It creates **teams** (Hotel, Flight Ticketing, Visa, Transport, Catering, Ziyarat and more), confirms payments and assigns each paid order's work to the teams.
- **Teams** each have their own dashboard (the Team panel, at `team.labayak.com` in production and `/team` in development) where they receive the orders the admin assigned, start them and mark them completed.
- **Agencies** (agents site, behind a login) browse flights, hotels and the teams' services, build a package, and then either **buy it** for their own group (wallet or bank transfer) or **publish it** to the customer site at their own price.
- **Customers** (customer site) book published packages and pay Labayak. The agency's profit on each seat goes into its wallet.

Flight and hotel search are **powered by GraceLink Travel**.

## Stack

- **Backend:** [Mercur](https://docs.mercurjs.com) 2.4, an open-source marketplace built on Medusa v2 (MIT license)
- **Admin and Team panels:** provided by Mercur, extended with Labayak's own pages
- **Storefront:** Next.js (App Router), TypeScript, Tailwind
- **Animations:** Motion and Lenis, held to a Lighthouse performance budget
- **Data:** PostgreSQL and Redis
- **Market:** SAR currency, Arabic (RTL) and English
- **Payments:** agency wallet (bank-transfer top-ups), Moyasar cards, Tabby, Tamara

## Status

Built and merged:
- the roles (admin, teams, agents, customers) and team management;
- services, the package builder with live flights and hotels, buying and publishing, and customer bookings;
- Umrah and Hajj;
- the wallet, bank transfers and payments;
- messages, notifications and the plugin center;
- Arabic and English, and the sky themes;
- a security review ([`docs/security-review.md`](docs/security-review.md)).

**Next:** the storefront redesign.

## Repository layout

```
packages/api/      Mercur (Medusa v2) backend: modules, workflows, API routes, jobs, seed
apps/admin/        Admin panel (served at /dashboard)
apps/vendor/       Team panel (team.labayak.com in production; /team in development)
apps/storefront/   Next.js: customer site (port 3000) and agents site (port 3001)
deploy/            One-command server setup (Caddy, Postgres, Redis, systemd)
docs/              Setup brief and the security review
tools/             Generators: airport list, sky images, Team wording, locale trimming
docker-compose.yml Local Postgres + Redis
```

Built from the official Mercur **v2.4.1** `basic` template and storefront.

## Hotels (LiteAPI)

Agencies search live hotel availability in **Makkah and Madinah** (sorted by distance to the Haram), open a hotel to see rooms, meal plans and cancellation rules, and book by paying from their wallet.

- Prices shown to agencies = LiteAPI net price + `HOTEL_MARKUP_PERCENT` (default 8%). Agencies never see Labayak's cost.
- Choosing a room re-checks price and availability with LiteAPI and holds it for 20 minutes.
- Booking debits the wallet, then books with LiteAPI (paid from Labayak's LiteAPI account). If LiteAPI fails, the debit is reversed automatically.
- Cancelling refunds the wallet in proportion to what the hotel refunds.
- Admins see every booking, its cost and margin in **Admin → Sales & Orders → Hotel bookings**.

Setup: create an account at liteapi.travel and set `LITEAPI_KEY` in `packages/api/.env`. Sandbox keys (`sand_…`) make test bookings only; switch to a production key (`prod_…`) and fund your LiteAPI account to go live.

## Packages: how the four roles work together

1. **Agency (agents site → My package)** adds flights, hotels and team services. Each item is priced per traveller (flights, per-person services) or fixed for the group (hotel rooms as searched, vehicles). Then it either:
   - **Buys for my group:** enters the travellers and pays from its wallet (debited at once) or by bank transfer (confirmed in **Admin → Sales & Orders → Agent purchases**); or
   - **Sells on the customer site:** sets the country, city, seats and its own price per person. The cost per seat is fixed at publishing (`per-traveller cost + group cost ÷ seats`) and the price must cover it. A live package can't be edited; take it off the site first.
2. **Customer (customer site → Packages)** books and pays Labayak (card or bank transfer). Customers never see the cost or the agency's profit.
3. **Admin** confirms the payment (**Sales & Orders → Customer bookings**). The agency's profit, `(price − cost per seat) × travellers`, is added to its wallet once, with a ledger row; cancelling a confirmed booking takes it back.
4. **Admin → Sales & Orders → Assign to teams** lists every paid purchase and booking with a suggested team per item (services go to the team that listed them, flights to the Flight team, hotels to the Hotel team). Assigning creates one order per team and emails it.
5. **Team panel → Team orders** shows the items (without Labayak's costs), the travellers and, for customer bookings, the contact details. The team starts the order, adds a note (ticket or voucher numbers) and marks it completed; the purchase or booking is completed when every team is done.
6. **Agency → Dashboard** shows the wallet, customer sales, profit earned, a monthly sales report, its purchases with their progress, and printable invoices and sale statements ("Download PDF" uses the browser's Save as PDF). These are records, not ZATCA e-invoices.

Flight and hotel prices inside a package are reference prices from the search at the time of building; tickets and rooms are booked by the teams after payment. Tabby and Tamara are not yet available for package bookings. Flight search can be switched on or off in **Admin → Plugins → Travel, payments & email**.

## Four interfaces, one backend

| Interface | Who | URL (local) | Pays with |
|-----------|-----|-------------|-----------|
| **Admin panel** | Labayak / GraceLink team | http://localhost:7000/dashboard | — |
| **Team panel** | Labayak teams (hotels, flights, visa, transport…) | http://localhost:9000/team | — |
| **Agents site (B2B)** | Umrah agencies | http://localhost:3001 | Prepaid wallet only (topped up by bank deposit) |
| **Customer site (B2C)** | Pilgrims and families | http://localhost:3000 | Card, Tabby, Tamara, bank transfer, wallet |

The two sites are the same storefront code (`apps/storefront`) run in two modes (`NEXT_PUBLIC_LABAYAK_MODE=b2b|b2c`). Each has its own sales channel and publishable key, so the backend always knows which site an order came from:

- **Payment rules per site** are enforced at checkout (`packages/api/src/lib/channels`), not just hidden in the UI.
- **Agents** (agencies) can't sign up. The agents site is closed to the public: every page needs a login, and only a **team** (in its panel under **Agents**) or the **admin** (Admin → Agents) creates agent logins (email and password). Each agent belongs to the team that created it, which can also suspend it, set a new password, delete it (once its wallet is at zero and nothing is open) and approve its wallet top-ups. The admin only monitors agents (**Admin → Agents**). Active agents are in the **Agencies** customer group for agency pricing. Agents created before teams owned them are given to one with `bunx medusa exec ./src/scripts/assign-agents-to-team.ts "<team name, type or id>"` (run it without a name to list them).
- **Hotel prices** use a trade markup on the agents site (`HOTEL_MARKUP_PERCENT`) and a retail markup on the customer site (`HOTEL_MARKUP_PERCENT_B2C`).
- **Teams** can't sign up: only the admin creates and deletes them, with their login, in **Admin → Teams** (the panel shows no "Create an account" link). A team can be deleted once it has no agents and no open orders. In Mercur a team is a seller ("store"), so Mercur's own Stores page is hidden. **Admins** see everything, with the site shown on orders and hotel bookings.

## Admin and Team panels

**Admin sidebar**: Labayak's pages first, then every built-in Mercur page under **Marketplace tools** (orders, products, inventory, customers, promotions, price lists, team accounts, payouts) and all settings. Labayak's pages: Teams (with service approvals and documents), Agents (create agents for any team, move them between teams, suspend, reset passwords, adjust wallets, approve or reject any top-up, delete), Sales & Orders (assign to teams, customer bookings, agent purchases, hotel bookings), Packages, Services (team items and service types), Quotation Requests, Messages, Plugins. Mercur's shop pages (products, orders, stores, customers, customer groups, payouts, commissions) are hidden in `apps/admin/src/_navigation.ts`.

**Team sidebar** (`/team`): Team orders (work the admin assigned), Agents (create, suspend, delete, approve top-ups), My Services (add and remove items), Notifications, Messages (reply to agents), then every built-in Mercur page under **Store tools** (orders, products, inventory, customers, promotions, price lists, payouts, reviews) and settings.

**Load speed.** Mercur bundles its dashboard text in 29 languages into the first script (about 7 MB). `tools/vite-trim-dashboard-locales.ts` keeps English and Arabic at build time, so each panel's main script is about 3.5 MB, or under 1 MB compressed. The server's Caddy config compresses responses and lets browsers cache the panels' files until the next deploy.

## Marketplace, quotations and providers

Both sites share the same public pages, all fed live from the backend the admin panel manages:

- **Home**: service categories, live counts (providers, services, agencies) and recently approved services. No hard-coded numbers.
- **Marketplace** (`/marketplace`): approved services with fees, filtered by category and search. Categories come from **Admin → Services → Service types**; listings from **Admin → Services → Team items** and the provider panel's **My Services**.
- **Request quotation** (`/request-quotation`): open to guests and signed-in buyers. Requests land in **Admin → Quotation Requests**, tagged with the site they came from; the admin replies with a price, which signed-in buyers see on the same page.
- The customer site has no "become a provider" page any more (`/become-vendor` redirects home); teams are created by the admin.

## Provider controls and integrations (admin)

- **Approval time limit.** In **Admin → Teams → Service approvals and documents**, approve each service type with an optional "valid until" date. After that day the provider's services of that type leave the marketplace and they can't add new ones until they send updated documents or licences (provider panel → My Services → Documents and licences) and the admin approves again with a new date.
- **Freeze.** Freeze one service type, all of a provider's services, or a single listing (**Admin → Services → Team items**). Frozen services leave both sites at once; the provider sees the reason and can't undo it.
- **Integrations.** **Admin → Plugins → Travel, payments & email** switches hotel search on or off, stores the LiteAPI key (masked), sets the hotel markup per site, and chooses which payment methods each site offers. Gateway secret keys (Stripe, Tabby, Tamara) stay in the server's key file; the page shows which are ready.

## Emails, notifications, teams and documents

- **Emails** go to customers (every booking step), agencies (package answers, paid bookings), providers and the admin (payments to confirm), in English and Arabic. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `EMAIL_FROM` in the server keys file; switch emails on or off, set the sender name and the admin inbox, and send a test email in **Admin → Plugins → Travel, payments & email**. Without SMTP details emails are only written to the server log. The code is in `packages/api/src/lib/notify`.
- **Provider notifications**: providers see every message in **Notifications** in their panel (also emailed). A daily job reminds them 14 and 3 days before a service type approval runs out.
- **Teams**: providers invite staff in **Settings → Users** (built into Mercur); the invitation link is emailed.
- **Private documents**: provider licences and documents are stored privately (`FILE_PRIVATE_DIR`) and open only for the admin and the provider that sent them, signed in. On the server, uploads live in `/var/lib/labayak` so updates no longer erase them; `make-documents-private.ts` moves documents uploaded before this change.

## Hajj

Packages are **Umrah** or **Hajj** (`trip_type`). Agents choose the trip in the package builder; a Hajj package also has a class (economy, standard, premium, VIP), its Mina camp and whether it is shifting (nights in Aziziyah around the Hajj days).

- **Season check.** Publishing a Hajj package checks its dates against the expected Hajj days (8–12 Dhul Hijjah) on the Umm al-Qura calendar: the group must arrive by the 8th and stay until at least the 12th. The expected dates are in `packages/api/src/lib/hajj` (Day of Arafah 15 May 2027 for Hajj 1448, then 2028–2030); add each new season there. They are confirmed by the moon sighting, and the site says so.
- **Customer site.** Umrah and Hajj in the menu and footer, Umrah / Hajj tabs with counts on the packages page, a "Hajj 2027 · 1448 AH" badge on cards, a Hajj details box on the package page, a Hajj section on the home page, and an Umrah / Hajj choice on the quote form (`/request-quotation?trip=hajj`).
- **Panels.** Admin → Packages filters by trip and shows Hajj details; quote requests and team orders show Umrah or Hajj; teams can have the type "Hajj and Mashair (Mina, Arafat, Muzdalifah)".
- Selling Hajj is licensed separately from Umrah in Saudi Arabia and in most pilgrims' home countries: only list Hajj packages from agencies licensed for Hajj.

## Plugins (Admin → Plugins)

Built-in add-ons the admin switches on and fills in from the panel. Secret keys are stored encrypted (AES-256-GCM with `PLUGIN_SECRETS_KEY` from the server's `.env`), shown only masked, and can be replaced but never read back; the LiteAPI key is stored the same way. Each plugin has a **Test** button and an **Activity** log.

| Plugin | What it does |
|---|---|
| **Moyasar payments** | Customers pay for packages with mada, cards, Apple Pay or STC Pay in Moyasar's form (3-D Secure included). The server fetches each payment from Moyasar and accepts it only if it is paid, in SAR, for the exact amount and booking. When on, it replaces Stripe for package card payments. Apple Pay needs your domain verified with Moyasar. |
| **WhatsApp (Meta Cloud API)** | Booking, payment, progress, purchase, sale and wallet updates to customers and agents. Needs one approved Utility template whose body is `{{1}}` (default name `labayak_update`), in Arabic or English. |
| **SMS (Unifonic)** | The same updates by SMS, with a registered sender name. |
| **Google Analytics 4**, **Meta Pixel**, **Live chat (Tawk.to)** | Added to the customer site, the agents site or both. Loaded after the page is idle (`lazyOnload`), so they don't count against the Lighthouse budget. Storefronts pick up changes within a minute. |
| **Accounting (Odoo) with ZATCA** | Creates and posts a customer invoice in Odoo for every confirmed customer booking and every paid agent purchase (reference `LBK-<id>`, never twice). With Odoo's Saudi e-invoicing (l10n_sa_edi) on, Odoo signs and reports them to ZATCA; Labayak itself is not a ZATCA-certified invoicing solution. Failed sends can be retried from Activity. |

**Server plugins** (official Medusa modules, switched on in the server's `.env`, shown under Admin → Plugins → Server plugins):
- **Redis** events, background workflows, locks (the wallet's per-agency lock), cache and sign-in sessions: on whenever `REDIS_URL` is set, so jobs and sessions survive restarts and work across processes (`MEDUSA_REDIS_MODULES=false` keeps the in-memory defaults).
- **S3 file storage** (`S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION`, `S3_FILE_URL`, `S3_ENDPOINT`): the bucket must honour private objects (ACLs), since provider documents are private files. Move existing uploads first.
- **PostHog** (`POSTHOG_EVENTS_KEY`): server-side business events through Medusa's Analytics module.

**Mercur blocks.** `messaging` is installed (see Messages). The rest of the registry doesn't fit yet: product import/export, wishlist, Algolia and Meilisearch work on shop products; `requests` reviews product and category requests; `vendor-chat` needs a paid TalkJS account; `vendor-notifications` targets an older panel (teams already have Notifications).

For local testing, `MOYASAR_API_URL`, `WHATSAPP_API_URL` and `UNIFONIC_API_URL` point the plugins at a test server.

## Messages (Mercur "messaging" block)

Agencies chat with providers on the agents site (**Messages**); providers answer in their panel (**Messages**); the admin watches every conversation, manages content filters and blocks abusive buyers in the admin panel (**Messages**). New messages also reach the other side by email and, for providers, as a panel notification. By default, messages with email addresses, phone numbers or links are refused so deals stay on Labayak; the admin can switch these rules off under Messages → Filters. Needs Redis (`REDIS_URL`).

Labayak changes to the block, to re-apply after `bunx @mercurjs/cli diff messaging` / `add messaging --overwrite`: provider routes read the provider from `seller_context` (Mercur 2.4 members), new-message alerts go through `src/lib/notify`, and the panels keep their own `lib/client.ts`. Other official blocks were not added: wishlist, Algolia, Meilisearch and product import/export work on shop products (Labayak has none), vendor chat needs a paid TalkJS account, team management is already in Mercur core, vendor notifications targets an older panel, and reviews is no longer in the registry.

## Payments

| Method | Site | How it works | Setup |
|--------|------|--------------|-------|
| **Wallet** | Both | Buyers transfer money to Labayak's bank account and report it on **Account → Wallet**. The agent's team approves it in its panel (**Agents → Top-ups to check**), or the admin in **Admin → Agents → Wallet top-ups**, which credits the balance; the admin can follow every wallet and top-up in **Admin → Agents**. Checkout debits it; refunds go back to it automatically. | `LABAYAK_BANK_*` in `packages/api/.env` |
| **Bank transfer (per order)** | Customers | The order is placed straight away; the customer transfers the total and enters the reference on the order page. An admin confirms it in **Admin → Sales & Orders → Shop bank transfers** (which marks the order paid) or sends it back with a note. | `LABAYAK_BANK_*` |
| **Card (Stripe)** | Customers | Card form at checkout; the payment is taken when authorised. Test mode for now. | `STRIPE_API_KEY` (api), `NEXT_PUBLIC_STRIPE_KEY` (storefront) |
| **Tabby** | Customers | Pay in 4. Redirect to Tabby; the order is created only once Tabby authorises it. | `TABBY_SECRET_KEY`, `TABBY_MERCHANT_CODE` |
| **Tamara** | Customers | Pay later in instalments, same redirect flow. | `TAMARA_API_TOKEN`, `TAMARA_API_URL` |

After changing payment keys, run `bunx medusa exec ./src/scripts/enable-payment-providers.ts` in `packages/api` to turn the methods on for the Saudi region.

## Getting started

Requirements: Node 22.23+ (24 LTS recommended), [Bun](https://bun.sh) 1.3+, and Docker (or a local PostgreSQL 14+ and Redis).

```bash
# 1. Start Postgres and Redis
docker compose up -d

# 2. Install dependencies
bun install

# 3. Configure the backend
cp packages/api/.env.template packages/api/.env
#    set DATABASE_URL=postgres://postgres:postgres@localhost:5432/labayak

# 4. Build, migrate and seed (Saudi Arabia region, SAR)
cd packages/api
bun run build
bunx medusa db:migrate
bun run seed
bunx medusa user -e admin@labayak.local --invite   # prints an admin invite token
#    (the seed also enables payment methods and creates both sales channels;
#     it prints the B2C and B2B publishable keys)
cd ../..

# 5. Configure both sites
cp apps/storefront/.env.template apps/storefront/.env                 # customer site: B2C key
cp apps/storefront/.env.agents.template apps/storefront/.env.agents   # agents site: B2B key

# 6. Run everything (customer site on :3000)
bun run dev
# …and the agents site on :3001
cd apps/storefront && bun run dev:agents
```

| App | URL |
|-----|-----|
| API | http://localhost:9000 |
| Admin panel | http://localhost:7000/dashboard |
| Team panel | http://localhost:9000/team (register at `/team/register`) |
| Customer site (B2C) | http://localhost:3000 |
| Agents site (B2B) | http://localhost:3001 |

The seed no longer loads Mercur's demo products, the product catalogue pages are hidden in both panels (`apps/*/src/_navigation.ts`), and `deploy/server-setup.sh` clears the demo products from a server once. Set `SEED_DEMO_CATALOG=true` if you want them for testing. To clear demo products, offers and categories from an existing database (this cannot be undone):

```bash
cd packages/api && bunx medusa exec ./src/scripts/remove-demo-catalog.ts
```

## Running on a server

For a single Ubuntu server with a domain (4 GB memory or more):

1. Point DNS A records for `yourdomain.com`, `www`, `agents` and `api` at the server.
2. Clone the repository on the server and run, as root:
   ```bash
   bash deploy/server-setup.sh yourdomain.com
   ```

The script installs Docker, Bun and Caddy; keeps Postgres and Redis private to the server; builds everything in production mode; generates passwords; and sets up HTTPS. It prints the addresses and logins at the end and saves them in `/root/labayak-credentials.txt`. Run it again to update after pulling new code. Put LiteAPI, Stripe and bank details in `/root/labayak-keys.env`.

The backend serves the admin panel at `https://api.yourdomain.com/dashboard`. The Team panel is built for its own domain, `https://team.yourdomain.com` (Caddy serves it; old `api.yourdomain.com/team` and `/seller` links redirect there). Add a DNS record for `team` before running the setup script. The admin and Team panels open in the light theme and both storefronts in the dark theme; anyone can switch in the user menu or the header. This is a test-server setup: services run as root, and events and sessions are kept in memory.

---

© Labayak. Powered by GraceLink.
