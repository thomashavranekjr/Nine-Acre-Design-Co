# Nine Acre Design Co. — notes for Claude

- Read `design/Portal Handoff Spec.md` and `design/exports/Claude Code Prompt.md` before planning work.
- Prototypes in `design/` are the visual source of truth; match them. Don't add copy, features or pricing.
- Tokens live only in `packages/ui/src/tokens.ts`; no ad-hoc hex values in components.
- Color numbers in the portal must come from `packages/color` (tests must pass).
- Package manager: pnpm 10 (`npx pnpm@10.34.9 …` if pnpm isn't installed globally).
- Build status: with `apps/web/.env.local` set, the app runs on Supabase: real sign-in (/login, `/auth/callback`, `proxy.ts`), reads via `loadDB` (RLS decides what comes back) and writes via `act(fn, ok, remote)` with ops in `apps/web/lib/ops.ts`. Without the keys it falls back to the illustrative localStorage demo. Schema/RLS/RPCs in `supabase/migrations` (setup: `supabase/README.md`), tested in PGlite by `packages/db/src/rls.test.ts`. Every new mutation needs a remote op.
- Any schema or policy change needs a test in `rls.test.ts`. After changing `seed.ts`, run `pnpm --filter @nineacre/db seed-sql` to regenerate `supabase/seed.sql` (demo only; never run against production).
- The portal must read only through the `client*` functions in `packages/db/src/access.ts`; add a test in `access.test.ts` for any new client read.
- Block types live in the registry, `packages/blocks` (zod props schema, `version`, `migrate`, `scope`). Changing a block's props shape means bumping its version and adding a migrate step; never rewrite stored versions. Each type needs a renderer in `apps/web/components/blocks/blocks.tsx` and an icon in `icons.tsx` (the compiler enforces both). Custom modules go in `packages/blocks/src/custom/` with `scope: '<project-id>'`.
- Inline comments (`apps/web/components/portal/Comments.tsx`, migration `20261208…`): renderers mark commentable things with `data-comment-item` (and `data-comment-pin` on images); `BlockView` wraps each block in `data-block`. Text anchors are quotes (`lib/anchor.ts`), highlighted with the CSS Custom Highlight API, never by rewrapping the DOM.
- Brand elements (`packages/db/src/elements.ts`, migration `20261207…`): blocks reference them by `props.elementIds`; the database resolves `props.elements` on every draft save (trigger), and `resolveBlocks` mirrors it for the demo store, so keep the two in step (an `rls.test.ts` case compares them). New tables need `revoke all … from anon, authenticated` before their grants: Supabase's defaults grant everything.
- Icons: Phosphor (`@phosphor-icons/react`); page/block icon maps live in `apps/web/components/icons.tsx`. No placeholder glyphs.
- `/` currently serves the v7 prototype from `apps/web/public/` (copied at dev/build; gitignored). The copy step resizes large images to WebP and lazy-loads them — keep full-res originals in `design/assets`.
