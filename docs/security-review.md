# Security review: November 2026

Labayak's backend, storefronts (customer and agents sites), admin and Team panels, payments and deployment were reviewed before the design phase. Every finding marked **fixed** was first reproduced against a running copy, then fixed and tested again with the same attack.

## Fixed

| # | Severity | Finding | Fix |
|---|---|---|---|
| 1 | Critical | **Agents could set their own flight and hotel prices.** The agent's browser sent `unit_cost`, and the server trusted it when the item was added to a package. A 40-traveller package was bought from the wallet for SAR 40.50. Published packages took the same low cost, so most of each customer payment would have gone to the agent's wallet as "profit". | Flight and hotel searches return a signed, expiring `offer_token` for each result (HMAC, bound to the agent, valid for 6 hours, in `lib/offers`). Adding an item only accepts that token, and the server takes the price and details from it. The `custom` item type was removed. |
| 2 | Critical | **Approving a top-up several times at once credited it several times.** 4 parallel approvals of a SAR 1,000 transfer added SAR 4,000. Admin and team can both approve, so double clicks or two people at once would trigger it. | Every money or seat action now runs under a per-record lock (`withLock` in `lib/security`) and re-reads the state inside it. This covers top-up reviews, payment confirmations, purchases, customer bookings, hotel bookings, bank transfer reviews, assignments and team order updates. Tested again: 4 approvals give 1 credit, 3 confirmations give 1 profit credit, and 2 bookings of one hotel quote give 1 debit. |
| 3 | Critical (if Tabby or Tamara is on) | **A BNPL payment could be reused for another order.** The pending session stored whatever the browser sent, including `tabby_payment_id` or `tamara_order_id`. Authorising then only checked that this payment was approved, not its amount. | Only the fields the storefront may send are kept (`clientCheckoutData`). Authorising also checks that the provider's amount and currency match the session (`sameAmount`). |
| 4 | High | **Stored XSS in the admin and Team panels.** A top-up's `receipt_url` accepted `javascript:` links, and the panels rendered it as a link that runs on click inside the admin session. | The API accepts `http(s)` only, and both panels only render `http(s)` links. Links stored earlier are therefore harmless too. |
| 5 | High | **Trade (B2B) hotel rates were available to anyone.** The price list depended on the publishable key the browser sends. A self-registered customer using the agents site key got agency rates and could book at them. | `pricingMode` gives trade prices only to a signed-in, approved agency, whichever key is sent. Only agencies get offer tokens. |
| 6 | High | **Suspended agencies kept working.** They could still sign in, top up, book hotels and book packages with an open session. | Sign-in is refused for a suspended agency (`blockSuspendedLogin`). An open session gets 403 on wallet, hotel, flight, booking and agent routes (`blockSuspendedSession`). |
| 7 | High | **Default signing secrets.** If `JWT_SECRET` or `COOKIE_SECRET` was missing, the API used `supersecret`, so anyone could forge admin tokens. | In production the API now refuses to start without strong secrets of 32+ characters. The deploy script already generates them. |
| 8 | Medium | **No brute-force or abuse limits** on sign-in, password reset, sign-up, quote requests or paid supplier searches. | A rate limiter (Redis in production) now applies. Sign-in allows 60 tries per 10 minutes per address and 10 per 15 minutes per account. Reset and register allow 10 per 15 minutes per address and 5 per account. Other limits: sign-up 10 per hour, flights 40 per minute, hotels 60 per minute, places 240 per minute, and quote requests 6 per 10 minutes. Going over returns 429 with Retry-After. |
| 9 | Medium | **Seats could be blocked forever.** Unpaid customer bookings held their seats with no time limit. | An hourly job (`release-unpaid-bookings`) cancels bookings with no payment after `BOOKING_HOLD_HOURS` (default 72) and puts the seats back on sale. |
| 10 | Medium | **No security headers.** The admin panel could be framed (clickjacking), and there was no HSTS, no nosniff, and `X-Powered-By` banners were sent. | Caddy now adds HSTS, `X-Frame-Options: SAMEORIGIN`, `nosniff`, Referrer-Policy and Permissions-Policy, and removes the banners. Next.js sends the same headers and `poweredByHeader: false`. |
| 11 | Medium | **Vulnerable runtime packages.** nodemailer 7 (address-parsing bypasses and DoS), sharp 0.33 (libvips, libheif, librsvg CVEs), react-router 7.18.1. | Upgraded to nodemailer 10.6, sharp 0.35.5 (via overrides) and react-router 7.18.6. |
| 12 | Low | A team's description was rendered as raw HTML on the storefront. JSON-LD could be broken out of with `</script>`. | The description is sanitised (`sanitizeRichText`), and JSON-LD escapes `<` (`jsonLd`). |
| 13 | Low | The document ownership check matched a team tag anywhere in a file name. | The tag must now come right after the upload prefix. |
| 14 | Low | Local `docker-compose.yml` exposed Postgres and Redis on all network interfaces with the dev password. | Bound to 127.0.0.1. The server compose file was already local-only. |

## Checked and fine

- **Authentication on custom routes.** All admin, Team (vendor), agent, wallet and hotel routes refuse anonymous requests (401).
- **Record ownership.** Every `:id` route is scoped to its owner. Teams only see their own agents, top-ups, orders, documents and listings. Customers and agents only see their own bookings, purchases, transfers, quotes and hotel bookings.
- **Account metadata.** Customers can't change their account type, approval, team or creator. Empty or tampered metadata is merged with these fields kept.
- **No cost data in public answers.** Public package, hotel and service responses carry no costs, net prices, markups or agency ids. `/store/plugins` exposes only public keys.
- **Card payments.** Card and Moyasar payments are verified server-side, with amount, currency and booking id checked against the provider. Customers' own bank transfer reports still need admin confirmation.
- **Wallet ledger.** Every wallet change goes through `applyWalletTransaction`, under a lock, can't go below zero, and writes a ledger row. Hotel cancellation already had its own lock.
- **Uploads.** Uploads are type- and size-checked, their content is sniffed, they are stored privately and served only to the owner or the admin.
- **Emails.** User text in emails is HTML-escaped.
- **Deployment.** The server's Postgres and Redis listen on 127.0.0.1 only, the firewall allows only SSH, 80 and 443, and secrets are random with `.env` set to `chmod 600`.

## Still to decide or do

- **Packages created before this fix** may carry flight or hotel prices set in the browser. They can be found by the items with no `details.searched_at`:
  ```sql
  select id, status, title from umrah_package p
  where deleted_at is null and exists (select 1 from jsonb_array_elements(p.items) i
    where i->>'kind' in ('flight','hotel','custom') and (i->'details'->>'searched_at') is null);
  ```
  Check these against real prices, or unpublish them, before go-live.
- **Business rules, not bugs:**
  - A package's flight and hotel costs are the price at search time. The real price when the team books may be higher.
  - A published package spreads fixed costs, such as hotel rooms, over all its seats. If it sells only a few seats, those costs aren't fully covered.
  - Decide who carries these risks, or add a buffer.
- **Content-Security-Policy.** Not set yet. It needs an allow-list for Moyasar, analytics and Tawk, and should be tested on every page. Do this during the design work.
- **Two-step sign-in for admin and team accounts.** Mercur and Medusa don't offer it built in. Consider it, or restrict `/dashboard` by IP in Caddy.
- **Development-only packages** (Storybook, ESLint, webpack-dev-middleware) still report advisories. They are not part of what runs on the server.
