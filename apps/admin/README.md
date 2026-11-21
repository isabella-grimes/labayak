# Labayak admin panel

The operator panel, served at `/dashboard` by the API. Labayak's own pages live in `src/routes`: Teams, Agents, Sales & Orders, Services, Packages, Quote requests, Plugins and Messages. Tabbed sections are in `src/sections`. Every built-in Mercur page is listed under **Marketplace tools** (`src/_navigation.ts`), and `src/i18n/labels.*.json` relabel Mercur's own text ("team" for seller/vendor).

`bun run build` builds the panel into `dist/`; the API serves it. See [`src/README.md`](src/README.md) for how custom pages work and the [main README](../../README.md) for everything else.

Powered by GraceLink.
