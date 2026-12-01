# Nine Acre Portal — Two-view architecture (handoff for Claude Code)

Design references:
- **Internal view:** `Portal Studio - Internal.dc.html`
- **External view:** `Client Portal.dc.html`
- Content pages already designed: Brand language audit, Color palette audit (`colorAudit.js` and its tests)

## 1. One app, two surfaces
| | Studio (internal) | Client portal (external) |
|---|---|---|
| Who | Nine Acre team and collaborators | Client contacts, stakeholders, reviewers |
| Scope | All projects | One project (or the projects they're invited to) |
| Sees | Drafts, internal-only pages, unpublished edits, team notes, version history | **Published versions only** |
| Can | Create projects, edit IA, author blocks, publish, manage access | Read, comment, approve or request changes, download files |
| Route | `studio.nineacredesign.com` (or `/studio`) | `portal.nineacredesign.com/{project}`, or the client's own domain at handoff |

Both surfaces render the **same block components**. The client portal is a read-only renderer that only ever reads published snapshots.

## 2. Roles
- **Studio:**
  - **Owner:** everything, including billing, delete and transfer.
  - **Editor:** author, publish, manage client access.
  - **Collaborator:** author and comment; can't publish.
- **Client:**
  - **Client admin:** invite people from their own organization, approve.
  - **Approver:** approve or request changes on review items.
  - **Viewer:** read and download only.

Enforce this on the server (row-level security). Client tokens must not be able to query drafts, internal pages or notes, even by ID.

## 3. Content model
```
Organization ─┬─ Project (client | nine-acre-product, engagementType, phase, domain)
              │     ├─ PageGroup (label, order)           ← per-project IA, fully custom
              │     │    └─ Page (slug, title, visibility: client|internal, order)
              │     │         ├─ Draft (blocks[], updatedAt, updatedBy)     ← working copy
              │     │         └─ Version[] (n, blocks[] snapshot, publishedAt, publishedBy, note)
              │     ├─ Membership (userId, role)
              │     ├─ ReviewItem (pageId, blockId, round, status: open|approved|changes)
              │     ├─ Comment (target, author, body, visibility: team|client)
              │     └─ Release (pages[], note, notifiedUsers[], createdAt)
              └─ User
```
**Block types** (extensible registry): Text, Gallery, Palette, Type specimen, Readout, Review request, Files, Timeline, Embed, Video, Hero, Activity, Team. Each block stores `{ type, props, order }`. Add new types without schema changes.

## 4. Page status (derived, never stored)
| Status | Rule | Client sees |
|---|---|---|
| Published | Latest Version equals the Draft | That version |
| Unpublished changes | A Version exists and the Draft is newer | **The last Version** (edits are hidden) |
| Draft | No Version yet | Nothing; page is hidden from the nav |
| Internal only | `visibility = internal` | Nothing, ever |

Sidebar dot colors: green (published), amber (unpublished changes), hollow gray (draft), muted gray with "INT" (internal).

## 5. Publish flow
1. "Publish (n)" lists every client-visible page with Draft ≠ latest Version.
2. The Editor picks pages, adds an optional note to the client, and turns email notification on or off.
3. In one transaction per page, snapshot the Draft into Version n+1 and write a Release.
4. If "Request client approval" is on for a page, create ReviewItems so they show in the client's Reviews.
5. Notify the client contacts through the email notification setting.

Rollback means "republish version n" (it creates n+1 from an old snapshot). Never mutate published versions.

## 6. Client preview (in Studio)
"Client preview" renders the external renderer with the selected client user's permissions ("View as Anna / Dr. McDonald"). It shows exactly what that user would see: published nav only, with a count of hidden pages. Use it as the QA gate before publishing.

## 7. Handoff and deployment
At project close, a project can be "deployed": export the latest Versions to a static site or a hosted instance on the client's domain (e.g. `brand.ourpcs.org`). Studio keeps the source so later updates republish to that target.

## 8. External view changes still to make in `Client Portal.dc.html`
- Drive the nav from published pages only; drop the static "Work in progress" chip, or bind it to project phase.
- Show "Updated {publishedAt}" on each page from its Version.
- Add a client comments thread on each page (`visibility: client`). Team notes never cross over.

## 9. Suggested stack
Next.js (app router) + Postgres (Supabase or Neon) with row-level security + an auth provider with magic-link login for clients + object storage for assets. Keep blocks as JSONB; validate them with a zod schema per block type.
