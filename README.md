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
- **Market:** SAR currency, Arabic (RTL) and English, a Saudi payment gateway (Moyasar, HyperPay or Tap)

## Roadmap

1. **M1 Foundation:** roles (admin, vendor, agency), vendor onboarding and approval, service categories
2. **M2 Vendor listings:** data models and forms for the four service types, plus availability and capacity
3. **M3 Package builder:** agencies combine services from several vendors and see live pricing by group size, nights and dates
4. **M4 Orders and payouts:** orders split per vendor, commission calculated, payment gateway, vendor payouts
5. **M5 Storefront UX:** fast, animated, mobile-first experience

## Getting started

The project hasn't been scaffolded yet. Open this repo in Claude Code and follow [`docs/build-prompt.md`](docs/build-prompt.md).

---

© Labayak. Powered by GraceLink.
