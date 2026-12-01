# Nine Acre Design Co.

One codebase, three surfaces sharing one design system:

- **Marketing site** — `apps/web/app/(site)` → nineacredesign.com
- **Studio** (internal) — `apps/web/app/studio`
- **Client portal** (published work only) — `apps/web/app/portal/[project]`

## Layout

```
apps/web          Next.js (App Router, TS strict, Tailwind v4 reading tailwind.config.ts)
packages/ui       design tokens (+ UI primitives next)
packages/blocks   block registry (zod schema + editor + renderer)  — stub
packages/color    TS port of design/colorAudit.js, with tests
packages/db       Drizzle schema, RLS, seed                         — stub
design/           approved prototypes + handoff spec (visual source of truth)
```

Until the marketing site is rebuilt in Next.js, the approved v7 prototype is the live home page:
it is copied from `design/` into `apps/web/public/` on every `dev`/`build` and served at **/**.
When the rebuilt site is ready, remove the `/` rewrite in `apps/web/next.config.ts` and the copy step.

## Commands

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm test       # vitest (packages/color)
pnpm build
```

## Deploy (Vercel)

Import the GitHub repo, set **Root Directory = `apps/web`** (framework: Next.js). pnpm is detected
from the lockfile.

## Build plan

See `design/exports/Claude Code Prompt.md` (8 steps, stop for review after each) and
`design/Portal Handoff Spec.md` (roles, content model, publish flow, security — don't change
without asking).
