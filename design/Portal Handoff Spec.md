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

---

# Addendum A — Auth, permissions, spaces and the living brand portal

Status: **proposed** (2026-12-04). Extends §1–9; where it changes them, it says so. Goals it serves:
1. Studio is the hub for every project: publishing, time, access.
2. Clients get simple sign-in, viewing and commenting inside their project.
3. Each project's portal is structured for that engagement (brand, internal product, new-product launch), with custom modules where needed.
4. Confirmed brand elements become a living brand portal that can be exported to the client's environment, ideally keeping their existing credentials.

## A1. Identity: own the membership, not the credentials
- Clients sign in with **Microsoft or Google** (OAuth via Supabase Auth). **Magic link** is the fallback for anyone else. Studio uses Google.
- We never store a client password. Identity = verified email (+ provider). Access = Membership rows keyed by user.
- Consequence for export (A6): the client's own identity provider can protect the exported portal, and the exported member list becomes its access policy. Nobody re-registers.
- Later: SAML/OIDC SSO for larger clients' own identity providers. The model doesn't change.

## A2. Organizations and memberships (changes §2–3)
```
StudioOrg (Nine Acre)
  └─ StudioMember (userId, role: Owner | Editor)          ← org-level, sees every project
ClientOrg (name, emailDomains[], identityProvider?)
  └─ Project (clientOrgId, …)
       └─ Membership (userId, role: Collaborator | Client admin | Approver | Viewer, status: pending | active)
```
- `Project.members[]` moves to a Membership table.
- **Collaborator becomes per-project** (freelancers see only what they're added to). Owner/Editor stay org-wide.
- `ClientOrg.emailDomains` scopes what a Client admin may invite (spec §2: "people from their own organization") and seeds the export access rule.

### Roles grant capabilities
Check capabilities in code and in row-level security, never role names directly.

| Capability | Owner | Editor | Collaborator | Client admin | Approver | Viewer |
|---|---|---|---|---|---|---|
| `project.manage` (create, delete, transfer, export) | ✓ | | | | | |
| `page.edit` | ✓ | ✓ | ✓ | | | |
| `publish` | ✓ | ✓ | | | | |
| `member.invite` | ✓ | ✓ | | own domain | | |
| `page.read` (published only for client roles) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `comment.create` (client thread) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `note.create` (team notes) | ✓ | ✓ | ✓ | | | |
| `review.decide` | | | | ✓ | ✓ | |
| `time.log` | ✓ | ✓ | ✓ | | | |

Viewers may comment (goal 2: "viewing and commenting"). §2 said "read and download only". Decided 2026-12-05: all client roles comment.

## A3. Spaces (new)
A **Space** is a set of pages with its own navigation, publish history and **export target**. Every project has at least one.

```
Project ─┬─ Space (kind: working | brand-portal | launch-kit | custom, exportTarget?)
         │    ├─ PageGroup → Page → Draft / Version[]   (unchanged from §3–5)
         │    └─ Release[]
         ├─ Membership, ReviewItem, Comment, TimeEntry, Activity   (project-level)
         └─ BrandElement[]                                         (A5)
```
- A brand engagement has **Working** (audits, explorations, reviews) and **Brand portal**.
- A launch engagement might have a **Launch kit** for the client's sales team.
- Internal product work may need only one space.
- Space-level visibility (e.g. a space only certain members see) is a later option; it is not in v1.
- **Project templates** (Brand, Product, Launch) are starter sets of spaces, groups, pages and blocks, copied in at creation. They are presets, not types: everything stays editable.

## A4. Modules: content blocks vs live modules (extends §3 block registry)
| | Content blocks | Live modules |
|---|---|---|
| Examples | Text, Palette, Readout, Gallery, Type specimen | Reviews, Comments, Time, launch checklist, spec tracker |
| Data | `props` in the page Draft, snapshotted into a Version on publish | Their own tables, read and written live |
| Governed by | Publish flow (§4–5) | Capabilities (A2) + row-level security |
| Export | Required: must render to static HTML | Left out, or frozen as a content snapshot at handoff |

Every content block registers:
- `type`, `schemaVersion`, zod `schema`, `migrate(oldProps, fromVersion)`
- `Editor` (Studio), `Renderer` (shared), `renderStatic` (export; no client JS required, or a small island at most)
- `scope: 'core' | projectId`: project-scoped custom blocks appear only in that project's "Add block" menu.

**Rule:** published Versions are immutable (§5), so a renderer must be able to show every past `schemaVersion`. Old props are migrated when read, never rewritten in place.

Custom modules are code (in `packages/blocks/custom/<project>/`), reviewed and deployed like everything else. There is no in-app code editor. One-off needs that don't justify a module use the Embed block.

## A5. Brand elements and the living brand portal (new)
```
BrandElement (projectId, key, kind: color | type | logo | voice | asset | pattern | rule,
              value (JSON, schema per kind), status: proposed | in-review | confirmed | superseded,
              supersedes?, sourceReviewId?, confirmedBy?, confirmedAt?)
```
- **Lifecycle:** explorations create `proposed` elements. Attaching them to a ReviewItem makes them `in-review`. When that review is **approved**, they become `approved` in the same transaction as `decideReview`; an Owner or Editor then **confirms** them in Studio (decided 2026-12-05, see A9). "Changes requested" returns them to `proposed`. Confirming a new element with the same `key` marks the old one `superseded`.
- **Brand portal blocks reference elements by ID**: e.g. a Palette block holds `elementIds[]`, not hex values. The renderer resolves confirmed values when the Version is snapshotted. Publish freezes the resolved values into the Version, so published history stays exact.
- When elements change, the brand portal space shows "unpublished changes" (§4), so the Editor republishes. Nothing goes live without publishing.
- Color values still come from `packages/color` (CLAUDE.md rule).
- Confirmed elements also generate a **design-tokens file**: W3C Design Tokens JSON, CSS custom properties and Figma variables. It ships as a download on the portal and with the export.
- Superseded elements are kept, so the portal can show a change log ("Primary blue updated 2027-03-02, approved by …").

## A6. Export and handoff (replaces §7)
Exports work **per space** (normally the brand portal). Studio keeps the source, and later changes republish to the same target.

| Target | What ships | Auth | When |
|---|---|---|---|
| **Static + client sign-in (default)** | Static HTML from `renderStatic`, assets, token files | Edge gate on the client's Microsoft / Google sign-in (e.g. Cloudflare Access, Azure Static Web Apps auth). Policy = exported members + `emailDomains` | Most handoffs. Nothing for the client to run |
| **Static, public** | Same | None | Public brand guidelines |
| **Hosted instance** | Brand portal app on the client's domain and their own Supabase project | Their sign-in, same model as A1 | Client wants to keep editing themselves |

- "Credentials carry over" is fully true for clients on Microsoft or Google work accounts. Magic-link-only clients keep their access by email and get a new link from the new host.
- An export writes a Release and an audit entry (A7), pinned to the Versions it shipped.

## A7. Hub and governance
- One app, one Postgres database, rows tagged by `project_id`, row-level security for isolation. **No database per client.**
- **Audit log** (append-only): publishes, republishes, approvals, element confirmations, invites, role changes, exports. The brand portal is the client's record of what was approved, so this has to be trustworthy.
- Time tracking stays as `TimeEntry`, with CSV export for billing. No invoicing in the portal.

## A8. Build order
1. **Auth and tables:**
   - Supabase Auth (Google, Microsoft, magic link).
   - Tables for the §3 model plus StudioOrg, ClientOrg, Membership, Space.
   - Port `packages/db/src/access.ts` to row-level-security policies, keeping the `client*` function signatures so portal code doesn't change.
   - Run `access.test.ts` against real client JWTs.
2. **Block registry:** `packages/blocks` with `schemaVersion` + `migrate`, `renderStatic`, `scope`. Move the existing block components in. Add project templates.
3. **Brand elements:** confirm on approval, element-referencing blocks, token-file generation.
4. **Export:** static render per space, client sign-in gate, republish-to-target from Studio.
5. **When a project needs it:** custom live modules, space- or page-level audiences, expiring guest review links, SSO for client identity providers.

## A9. Open decisions
- ~~May Viewers comment? (A2 vs §2)~~ Decided 2026-12-05: yes, all client roles.
- Inline comments (decided 2026-12-05): clients comment on selected text, on an item (swatch, image, file, row) or a whole block, or drop a pin on an image. Threads are one level deep; anyone who may post in a thread may resolve or reopen it. The studio team is emailed when a client comments or replies; clients see replies in the portal. Anchors name a block (stable across Versions); ones a newer Version no longer contains are listed as "from earlier versions".
- Default export host for the sign-in gate (Cloudflare Access vs per-client choice)?
- ~~Does approving a review always confirm its elements, or does the Editor confirm afterwards?~~ Decided 2026-12-05: the Editor confirms afterwards (A5).
