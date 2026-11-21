# Labayak storefronts

One Next.js app, two sites:

- **Customer site** (`bun run dev` / `build` / `start`, port 3000): Umrah and Hajj packages that agents publish, plus customer bookings.
- **Agents site** (`bun run dev:agents` / `build:agents` / `start:agents`, port 3001): it reads `.env.agents` and provides the package builder, flights, hotels, services, wallet and messages.

Text lives in `src/i18n/dictionaries/en.ts` and `ar.ts`. Every string goes in both files, and layouts use logical Tailwind classes so Arabic mirrors right-to-left. Themes are in `src/app/themes.css`: the Kiswa behind every page, as ivory calligraphy by day and black cloth by night. It scrolls with the page on computers and slides slowly on phones.

**Images.** The home page photographs are in `src/assets/home`. They are 2× AI-upscaled masters. Next.js serves each one as AVIF (or WebP) at the width the screen needs, so only the hero photo loads straight away. To change a photo, replace the file and keep its name. The Kiswa backgrounds are in `public/kiswa` (AVIF with a WebP fallback) and are made by `tools/build-kiswa.py`.

`bun run build` type-checks the app, so a type error fails the build. `bun run lint` runs Next.js's ESLint rules.

See the [main README](../../README.md) for setup, accounts and deployment.

Powered by GraceLink.
