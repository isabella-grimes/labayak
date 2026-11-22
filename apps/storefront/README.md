# Labayak storefronts

One Next.js app, two sites:

- **Customer site** (`bun run dev` / `build` / `start`, port 3000): Umrah and Hajj packages that agents publish, plus customer bookings.
- **Agents site** (`bun run dev:agents` / `build:agents` / `start:agents`, port 3001): it reads `.env.agents` and provides the package builder, flights, hotels, services, wallet and messages.

Text lives in `src/i18n/dictionaries/en.ts` and `ar.ts`. Every string goes in both files, and layouts use logical Tailwind classes so Arabic mirrors right-to-left. Themes are in `src/app/themes.css`. The site is dark by default, with off-white text and gold (#C9A24B) for buttons, borders and headings; visitors can switch to day. Behind every page is a seamless tile of the Kiswa jacquard that repeats and scrolls with the page. A veil over it keeps text readable, and cards, forms and listings sit on semi-transparent dark surfaces.

**Images.** The home page photographs are in `src/assets/home`. They are 2× AI-upscaled masters. Next.js serves each one as AVIF (or WebP) at the width the screen needs, so only the hero photo loads straight away. To change a photo, replace the file and keep its name. The Kiswa tile is in `public/images` (`kiswa-tile.avif` and `kiswa-tile.webp` for screens 768 px and wider, `kiswa-tile-m.*` for phones). It's made by `tools/build-kiswa-tile.py` from `docs/brand/kiswa-weave-source.webp`.

`bun run build` type-checks the app, so a type error fails the build. `bun run lint` runs Next.js's ESLint rules.

See the [main README](../../README.md) for setup, accounts and deployment.

Powered by GraceLink.

**Agents site: Create a package** (`/agent/package`) is a one-page portal with tabs for Flight, Hotel and each service type, with the package summary alongside. Flight search is round trip only, because the Umrah visa needs a return ticket, and capped at 90 nights. It shows every fare option with baggage and refund terms, filters for stops, times, price, journey time, bags, refundable fares and airlines, and the lowest fares three days either side. That lookup goes through `app/api/flights/calendar`, so it never holds up the page. The customer site has no hotel pages; hotels are sold inside packages.
