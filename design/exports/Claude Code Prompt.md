# Prompt for Claude Code: stand up Nine Acre Design Co. (site + portal)

Paste everything below into Claude Code from an empty folder. Put the design files in `/design` first.
- The two portal views can go in as the single-file HTML exports from `exports/`.
- The site is too large for a single file. Use the source files from the project download: `Nine Acre Design Site v7.dc.html`, `What We Do.dc.html`, `support.js` and `assets/`.
- Also copy in `colorAudit.js`, `colorAudit.test.js` and `Portal Handoff Spec.md`.

---

You're building the production codebase for **Nine Acre Design Co.**, a product studio. The repo has three surfaces that share one design system:

1. **Marketing site:** public pages at `nineacredesign.com`.
2. **Studio:** the internal app for the Nine Acre team at `/studio`, with all projects, drafts and publishing.
3. **Client portal:** the external app for clients at `/portal/[project]`, later on the client's own domain. It shows **published work only**.

The `/design` folder holds the approved designs, as HTML prototypes (the client portal and studio as self-contained exports, the site as source files). Treat them as the visual source of truth: match layout, typography, spacing, color, motion and copy closely. **Read `/design/Portal Handoff Spec.md` before planning.** It defines the roles, the content model, page status rules, the publish flow and the security requirements. Don't change those rules without asking.

## Stack
- Next.js (App Router, TypeScript, strict) + React Server Components
- Tailwind CSS with design tokens in `tailwind.config.ts`. No ad-hoc hex values in components.
- Postgres via Supabase, with row-level security, Auth (magic links for clients; email or Google for the studio) and Storage for assets
- Drizzle ORM + zod for validating block schemas
- Vitest for unit tests, Playwright for end-to-end and visual checks
- Deploy on Vercel. Use pnpm.

## Design tokens (pull from the prototypes; don't invent values)
- **Colors:** primary `#44799A` (hover `#2F5F7E`), ink `#22313D`, deep `#1C2933`, mist `#A9C4D6`, frost `#DCE6EE`, surface `#F4F6F7`, white.
- **Status colors:** published `#3F9B6E`, changes `#E0B25A`, draft (hollow `#9AA4AD`), internal `#7F93A3`.
- **Fonts:**
  - **Fraunces Light** (300), optical size 72, for display.
  - **Instrument Sans** (400/500/600) for UI and body.
  - **Josefin Sans** (700, uppercase, wide tracking) for small labels.
- **Elevation:** layered soft shadows, as in the portal, e.g. `0 0 0 1px rgba(34,49,61,.05), 0 1px 2px rgba(34,49,61,.04), 0 14px 34px -16px rgba(34,49,61,.18)`.
- **Radii:** 10, 14, 18 and 22, plus pill.

## Monorepo layout
```
apps/web            # Next.js: (site), studio/, portal/
packages/ui         # shared components + tokens
packages/blocks     # block registry: schema (zod) + Studio editor + read-only renderer per type
packages/color      # port of colorAudit.js to TS, plus its tests
packages/db         # Drizzle schema, migrations, RLS policies, seed
```

## Build order (stop for review after each)
1. **Foundation:** set up the monorepo, tokens, fonts, the `ui` primitives (Button, Pill, Card, Badge, Avatar, Toggle, Modal, Toast, SegmentedControl) and Storybook (or a `/dev/ui` page).
2. **Marketing site:** rebuild `Nine Acre Design Site v7` section by section.
   - Keep the scroll-driven sections, including the "What we do" Rubik's-cube engagement section with its snap-to-state scrolling and service drill-in.
   - Use CSS/Framer Motion, and respect `prefers-reduced-motion`.
   - Images go through `next/image`.
   - Lighthouse targets: performance ≥ 90, accessibility = 100.
3. **Data and security:** implement the content model from the spec.
   - Write RLS so client roles can read only `Version` snapshots of `visibility = client` pages on projects they belong to.
   - Add tests that try to read drafts, internal pages and team notes with a client token and expect them to fail.
4. **Block system:** build the registry with these types: Text, Gallery, Palette, Type specimen, Readout, Review request, Files, Timeline, Embed, Video, Hero, Activity and Team. Each block has a zod schema, an editor (Studio) and a renderer (both apps share it).
5. **Studio:** match `Portal Studio - Internal`.
   - All-projects dashboard.
   - Project editor with custom page structure (groups and pages, add and reorder).
   - Block list with add, drag to reorder, and page settings: visibility, request approval, versions, team notes.
   - Client preview "as" a specific client user.
   - Publish modal (pick pages, note, notify) and the Access modal.
6. **Client portal:** match `Client Portal`.
   - The nav comes from published pages only, and each page shows "Updated {date}".
   - Reviews support approve and request changes, which write `ReviewItem` status.
   - Client comments are separate from team notes.
   - Port the PCS **Brand language audit** and **Color palette audit** pages as Readout content.
   - The color numbers must come from `packages/color`, and its tests must pass.
7. **Publishing and notifications:** a transactional publish (Draft becomes Version n+1, plus a Release), rollback by republishing an old version, and an email digest to client contacts (Resend).
8. **Seed data:** seed the four projects shown in Studio (Portersville CS, Holy Trinity, Zaptitude, Carbon Cargo) with their pages and statuses, so the demo matches the designs.

## Quality bar
- Accessibility: keyboard paths for every interaction, visible focus, `aria-pressed`, `aria-current` and dialog semantics as in the prototypes, and 4.5:1 text contrast.
- Responsive at 375, 768, 1024, 1280 and 1440 widths. On narrow screens the Studio sidebar collapses into pill rows, as designed.
- Take Playwright screenshots of every main screen at desktop and mobile widths, and compare them with the HTML prototypes.
- Don't add new copy, features or pricing. If something in the designs is ambiguous, list it and ask.

Start by reading the spec and the prototypes. Then reply with a short implementation plan, open questions, and anything in the designs that conflicts with the spec, before writing any code.
