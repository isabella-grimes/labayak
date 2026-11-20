# Labayak storefronts

One Next.js app, two sites:

- **Customer site** (`bun run dev` / `build` / `start`, port 3000): Umrah and Hajj packages that agents publish, plus customer bookings.
- **Agents site** (`bun run dev:agents` / `build:agents` / `start:agents`, port 3001): it reads `.env.agents` and provides the package builder, flights, hotels, services, wallet and messages.

Text lives in `src/i18n/dictionaries/en.ts` and `ar.ts`. Every string goes in both files, and layouts use logical Tailwind classes so Arabic mirrors right-to-left. Themes (the sky from above, by day and by night) are in `src/app/themes.css`.

`bun run build` type-checks the app, so a type error fails the build. `bun run lint` runs Next.js's ESLint rules.

See the [main README](../../README.md) for setup, accounts and deployment.

Powered by GraceLink.
