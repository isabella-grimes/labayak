# Labayak

**B2B multivendor marketplace for group Umrah packages.**

*Powered by GraceLink*

---

## What Labayak does

Labayak connects Umrah service providers with the agencies that sell group Umrah packages.

**Vendors** list their services:

| Category  | What vendors list |
|-----------|-------------------|
| Visa      | Visa price, stay duration, processing time |
| Hotels    | Hotels, room types, nightly price, distance to the Haram |
| Catering  | Meal plans, price per person per day |
| Transport | Vehicle types, routes, price per trip or per day |

**Agencies** pick services from different vendors, combine them into a group package that fits their budget, and buy it through Labayak. Labayak earns a commission on each order.

## Planned stack

- **Backend:** [Mercur](https://docs.mercurjs.com), an open-source marketplace built on Medusa v2 (MIT license)
- **Admin and vendor panels:** provided by Mercur
- **Storefront:** Next.js (App Router), TypeScript, Tailwind
- **Animations:** Motion and Lenis, held to a Lighthouse performance budget
- **Data:** PostgreSQL and Redis
- **Market:** SAR currency, Arabic (RTL) and English
- **Payments:** agency wallet (bank-transfer top-ups), Tabby, Tamara

## Roadmap

1. **M1 Foundation:** roles (admin, vendor, agency), vendor onboarding and approval, service categories
2. **M2 Vendor listings:** data models and forms for the four service types, plus availability and capacity
3. **M3 Package builder:** agencies combine services from several vendors and see live pricing by group size, nights and dates
4. **M4 Orders and payouts:** orders split per vendor, commission calculated, payment gateway, vendor payouts
5. **M5 Storefront UX:** fast, animated, mobile-first experience

## Repository layout

```
packages/api/      Mercur (Medusa v2) backend: modules, workflows, API routes, seed
apps/admin/        Admin panel (operator), dev port 7000
apps/vendor/       Vendor panel (sellers), dev port 7001
apps/storefront/   Next.js storefront for agencies, port 3000
docker-compose.yml Local Postgres + Redis
```

Built from the official Mercur **v2.4.1** `basic` template and storefront.

## Hotels (LiteAPI)

Agencies search live hotel availability in **Makkah and Madinah** (sorted by distance to the Haram), open a hotel to see rooms, meal plans and cancellation rules, and book by paying from their wallet.

- Prices shown to agencies = LiteAPI net price + `HOTEL_MARKUP_PERCENT` (default 8%). Agencies never see Labayak's cost.
- Choosing a room re-checks price and availability with LiteAPI and holds it for 20 minutes.
- Booking debits the wallet, then books with LiteAPI (paid from Labayak's LiteAPI account). If LiteAPI fails, the debit is reversed automatically.
- Cancelling refunds the wallet in proportion to what the hotel refunds.
- Admins see every booking, its cost and margin in **Admin → Hotel Bookings**.

Setup: create an account at liteapi.travel and set `LITEAPI_KEY` in `packages/api/.env`. Sandbox keys (`sand_…`) make test bookings only; switch to a production key (`prod_…`) and fund your LiteAPI account to go live.

## Packages: how the four roles work together

1. **Agency (agents site)** opens on flight search (the agents site has no home page). It searches flights for adults, children (2–11) and infants, hotels by room with adults and each child's age, and provider services, adds them to **My package**, sets one price per person, the country and city it sells in, dates and seats, picks a **lead provider** and sends it.
2. **Lead provider (vendor panel → Package requests)** checks the package, then accepts and publishes it to the customer site, and can feature it. Providers can also create new service types under **My services**.
3. **Customer (customer site → Packages)** searches by country and city of residence, compares prices and books. Payment is by card (Stripe) or bank transfer to Labayak.
4. **Admin (Package bookings)** confirms the payment. The agency then sees the customer's contact details, completes the documents and hands the booking to the provider, who marks it completed.

The package price is fixed by the agency. Flight and hotel prices inside a package are reference prices from LiteAPI at the time of building; the tickets and rooms are booked after the customer pays. Labayak holds the money and the admin settles with the agency and provider outside the system. Tabby and Tamara are not yet available for package bookings. Flight search can be switched on or off in **Admin → Integrations**.

## Four interfaces, one backend

| Interface | Who | URL (local) | Pays with |
|-----------|-----|-------------|-----------|
| **Admin panel** | Labayak / GraceLink team | http://localhost:7000/dashboard | — |
| **Service provider panel** | Vendors (visa, hotels, transport, catering) | http://localhost:7001/seller | — |
| **Agents site (B2B)** | Umrah agencies | http://localhost:3001 | Prepaid wallet only (topped up by bank deposit) |
| **Customer site (B2C)** | Pilgrims and families | http://localhost:3000 | Card, Tabby, Tamara, bank transfer, wallet |

The two sites are the same storefront code (`apps/storefront`) run in two modes (`NEXT_PUBLIC_LABAYAK_MODE=b2b|b2c`). Each has its own sales channel and publishable key, so the backend always knows which site an order came from:

- **Payment rules per site** are enforced at checkout (`packages/api/src/lib/channels`), not just hidden in the UI.
- **Agencies** can't sign up. The agents site is closed to the public: every page needs a login, and only an admin creates agency logins (email and password) in **Admin → Agencies → Create agency login**. The admin can also set a new password or suspend an agency there. Active agencies are in the **Agencies** customer group for agency pricing.
- **Hotel prices** use a trade markup on the agents site (`HOTEL_MARKUP_PERCENT`) and a retail markup on the customer site (`HOTEL_MARKUP_PERCENT_B2C`).
- **Vendors** see orders from both sites in their panel; **admins** see everything, with the site shown on orders and hotel bookings.

## Marketplace, quotations and providers

Both sites share the same public pages, all fed live from the backend the admin panel manages:

- **Home**: service categories, live counts (providers, services, agencies) and recently approved services. No hard-coded numbers.
- **Marketplace** (`/marketplace`): approved services with fees, filtered by category and search. Categories come from **Admin → Service Types**; listings from **Admin → Service Listings** and the provider panel's **My Services**.
- **Request quotation** (`/request-quotation`): open to guests and signed-in buyers. Requests land in **Admin → Quotation Requests**, tagged with the site they came from; the admin replies with a price, which signed-in buyers see on the same page.
- **Become a provider** (`/become-vendor`): explains the steps and links to provider signup (`NEXT_PUBLIC_VENDOR_URL`). Providers choose their service types at signup, wait for approval in **Admin → Service Providers**, then list services with fees for approval.

## Provider controls and integrations (admin)

- **Approval time limit.** In **Admin → Service Providers**, approve each service type with an optional "valid until" date. After that day the provider's services of that type leave the marketplace and they can't add new ones until they send updated documents or licences (provider panel → My Services → Documents and licences) and the admin approves again with a new date.
- **Freeze.** Freeze one service type, all of a provider's services, or a single listing (**Admin → Service Listings**). Frozen services leave both sites at once; the provider sees the reason and can't undo it.
- **Integrations.** **Admin → Integrations** switches hotel search on or off, stores the LiteAPI key (masked), sets the hotel markup per site, and chooses which payment methods each site offers. Gateway secret keys (Stripe, Tabby, Tamara) stay in the server's key file; the page shows which are ready.

## Emails, notifications, teams and documents

- **Emails** go to customers (every booking step), agencies (package answers, paid bookings), providers and the admin (payments to confirm), in English and Arabic. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `EMAIL_FROM` in the server keys file; switch emails on or off, set the sender name and the admin inbox, and send a test email in **Admin → Integrations**. Without SMTP details emails are only written to the server log. The code is in `packages/api/src/lib/notify`.
- **Provider notifications**: providers see every message in **Notifications** in their panel (also emailed). A daily job reminds them 14 and 3 days before a service type approval runs out.
- **Teams**: providers invite staff in **Settings → Users** (built into Mercur); the invitation link is emailed.
- **Private documents**: provider licences and documents are stored privately (`FILE_PRIVATE_DIR`) and open only for the admin and the provider that sent them, signed in. On the server, uploads live in `/var/lib/labayak` so updates no longer erase them; `make-documents-private.ts` moves documents uploaded before this change.

## Messages (Mercur "messaging" block)

Agencies chat with providers on the agents site (**Messages**); providers answer in their panel (**Messages**); the admin watches every conversation, manages content filters and blocks abusive buyers in the admin panel (**Messages**). New messages also reach the other side by email and, for providers, as a panel notification. By default, messages with email addresses, phone numbers or links are refused so deals stay on Labayak; the admin can switch these rules off under Messages → Filters. Needs Redis (`REDIS_URL`).

Labayak changes to the block, to re-apply after `bunx @mercurjs/cli diff messaging` / `add messaging --overwrite`: provider routes read the provider from `seller_context` (Mercur 2.4 members), new-message alerts go through `src/lib/notify`, and the panels keep their own `lib/client.ts`. Other official blocks were not added: wishlist, Algolia, Meilisearch and product import/export work on shop products (Labayak has none), vendor chat needs a paid TalkJS account, team management is already in Mercur core, vendor notifications targets an older panel, and reviews is no longer in the registry.

## Payments

| Method | Site | How it works | Setup |
|--------|------|--------------|-------|
| **Wallet** | Both | Buyers transfer money to Labayak's bank account and report it on **Account → Wallet**. An admin approves it in **Admin → Wallets**, which credits the balance. Checkout debits it; refunds go back to it automatically. | `LABAYAK_BANK_*` in `packages/api/.env` |
| **Bank transfer (per order)** | Customers | The order is placed straight away; the customer transfers the total and enters the reference on the order page. An admin confirms it in **Admin → Order Transfers** (which marks the order paid) or sends it back with a note. | `LABAYAK_BANK_*` |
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
| Vendor panel | http://localhost:7001/seller (register at `/seller/register`) |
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

The backend serves the admin panel at `https://api.yourdomain.com/dashboard` and the provider panel at `/seller`. This is a test-server setup: services run as root, and events and sessions are kept in memory.

---

© Labayak. Powered by GraceLink.
