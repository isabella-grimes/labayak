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

## Payments

| Method | How it works | Setup |
|--------|--------------|-------|
| **Wallet** | Agencies transfer money to Labayak's bank account and report it on **Account → Wallet**. An admin checks the statement and approves it in **Admin → Agency Wallets**, which credits the balance. At checkout the order total is debited; refunds go back to the wallet automatically. | Set `LABAYAK_BANK_*` in `packages/api/.env` |
| **Tabby** | Pay in 4. The agency is redirected to Tabby; the order is only created once Tabby reports the payment as authorised. | `TABBY_SECRET_KEY`, `TABBY_MERCHANT_CODE` |
| **Tamara** | Pay later in instalments, same redirect flow; the order is authorised with Tamara before it's created. | `TAMARA_API_TOKEN`, `TAMARA_API_URL` |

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
#    (the seed also enables the wallet payment method for the Saudi region)
cd ../..

# 5. Configure the storefront
cp apps/storefront/.env.template apps/storefront/.env
#    set NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY (Admin → Settings → Publishable API keys)

# 6. Run everything
bun run dev
```

| App | URL |
|-----|-----|
| API | http://localhost:9000 |
| Admin panel | http://localhost:7000/dashboard |
| Vendor panel | http://localhost:7001/seller (register at `/seller/register`) |
| Storefront | http://localhost:3000 |

The seed currently loads Mercur's demo sellers (`seller@mercur.dev` / `supersecret`) and demo products, priced in SAR. These will be replaced with Umrah service data in M2.

---

© Labayak. Powered by GraceLink.
