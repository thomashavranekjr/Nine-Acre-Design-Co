# Nine Acre Design Co.

One codebase, three surfaces sharing one design system:

- **Marketing site** — `apps/web/app/(site)` → nineacredesign.com
- **Studio** (internal) — `apps/web/app/studio`
- **Client portal** (published work only) — `apps/web/app/portal/[project]`

## Layout

```
apps/web          Next.js (App Router, TS strict, Tailwind v4 reading tailwind.config.ts)
packages/ui       design tokens (+ UI primitives next)
packages/site     marketing-site section types + seed content
packages/blocks   block registry (zod schema + editor + renderer)  — stub (renderers live in apps/web/components/blocks for now)
packages/color    TS port of design/colorAudit.js, with tests
packages/db       content model, status rules, access rules (RLS stand-in), publish flow, seed + tests
design/           approved prototypes + handoff spec (visual source of truth)
```

The marketing site is built from sections (`packages/site`: types, props schemas and the seed content
taken from the approved v7 prototype in `design/`), rendered by `apps/web/components/site`. Images are
copied from `design/assets` into `apps/web/public/assets` (with WebP copies) on every `dev`/`build`.

## Portal + Studio (illustrative auth)

- **/login**: demo sign-in. Pick a person, no passwords. Studio people go to `/studio`, clients to `/portal/[project]`.
  The site's "Client login" links point here.
- **/studio**: dashboard, project editor (pages, blocks, visibility, approval, versions + restore, team notes),
  Client preview (renders the real portal as a chosen client), Time, Publish and Access dialogs.
- **/portal/[project]/[page]**: published pages only, reviews (approve / request changes), client comments.

Both surfaces share one database. For now it lives in the browser's localStorage (`apps/web/lib/store.ts`),
seeded from `packages/db/src/seed.ts`, so a publish in the Studio shows up in the portal immediately, even across tabs.
"Reset demo data" is on /login. Every read the portal does goes through the `client*` functions in
`packages/db/src/access.ts`; `access.test.ts` tries to read drafts, internal pages and team notes as a client.
Swapping in Supabase means backing those same functions with RLS-protected queries and real auth.

Seed content (page copy, reviews, the brand-language readout) is extracted from `design/Client Portal.dc.html`:
`pnpm --filter @nineacre/db extract-design`.

## Commands

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm test       # vitest (packages/color, packages/db)
pnpm build
```

## Deploy (Vercel)

Import the GitHub repo, set **Root Directory = `apps/web`** (framework: Next.js). pnpm is detected
from the lockfile.

## Build plan

See `design/exports/Claude Code Prompt.md` (8 steps, stop for review after each) and
`design/Portal Handoff Spec.md` (roles, content model, publish flow, security — don't change
without asking).
