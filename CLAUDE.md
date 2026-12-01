# Nine Acre Design Co. — notes for Claude

- Read `design/Portal Handoff Spec.md` and `design/exports/Claude Code Prompt.md` before planning work.
- Prototypes in `design/` are the visual source of truth; match them. Don't add copy, features or pricing.
- Tokens live only in `packages/ui/src/tokens.ts`; no ad-hoc hex values in components.
- Color numbers in the portal must come from `packages/color` (tests must pass).
- Package manager: pnpm 10 (`npx pnpm@10.34.9 …` if pnpm isn't installed globally).
- Build step status: step 1 (foundation) partly done — tokens, fonts, color port. UI primitives + /dev/ui next.
- `/` currently serves the v7 prototype from `apps/web/public/` (copied at dev/build; gitignored). The copy step resizes large images to WebP and lazy-loads them — keep full-res originals in `design/assets`.
