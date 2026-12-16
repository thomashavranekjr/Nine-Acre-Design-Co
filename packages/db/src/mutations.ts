// Every write, as a pure function (db in, new db out). The illustrative store applies these
// in the browser; later they become server actions running in a transaction.
import { BLOCKS, newBlock, readBlock, templateById, templateFor } from '@nineacre/blocks';
import { AccessDenied, assertActive, canDecideReviews, canOpenProject, isStudio, membershipOf, studioStaff, userById } from './access';
import { moveReviewElements } from './elements';
import { latestVersion, pageStatus } from './status';
import type { Block, BlockType, ClientRole, CommentAnchor, DB, ID, Page, ReviewStatus, TimeEntry, User, Visibility } from './types';

/** "Thomas", "Dr. McDonald": how people are named in activity lines. */
export const shortName = (u: User) => (u.name.startsWith('Dr.') ? 'Dr. ' + u.name.split(' ').at(-1) : u.name.split(' ')[0]!);

/** Swatches for a review card: a simple palette's colors, or one blue + gold per explored direction. */
function paletteSwatches(props: Record<string, unknown>): string[] {
  const themes = props.themes as { colors: { key: string; hex: string }[]; core: { blue: string; gold: string } }[] | undefined;
  if (themes) return themes.flatMap((t) => [t.core.blue, t.core.gold].map((k) => t.colors.find((c) => c.key === k)?.hex ?? '')).filter(Boolean).slice(0, 10);
  const elements = props.elements as { kind: string; value: { hex?: string } }[] | undefined;
  if (elements) return elements.filter((e) => e.kind === 'color' && e.value.hex).map((e) => e.value.hex!).slice(0, 10);
  return ((props.items as [string, string, string][]) ?? []).map((i) => i[1]);
}

export const uid = (prefix: string) => prefix + '-' + Math.random().toString(36).slice(2, 10);

const clone = <T>(x: T): T => structuredClone(x);

function requireStudio(db: DB, byId: ID): User {
  const u = userById(db, byId);
  if (!u || !isStudio(u)) throw new AccessDenied('Studio access required');
  return u;
}

function touch(page: Page, by: ID, now: string) {
  page.draft.updatedAt = now;
  page.draft.updatedBy = by;
}

function editPage(db: DB, pageId: ID, by: ID, fn: (p: Page) => void): DB {
  requireStudio(db, by);
  const next = clone(db);
  const page = next.pages.find((p) => p.id === pageId);
  if (!page) throw new Error('No page ' + pageId);
  assertActive(db, page.projectId);
  fn(page);
  return next;
}

// ---- Publish flow (spec §5) ------------------------------------------------------------

export interface PublishInput {
  projectId: ID;
  pageIds: ID[];
  note: string;
  notify: boolean;
  by: ID;
  now: string;
}

/** Snapshot each Draft into Version n+1, write one Release, open ReviewItems where asked. */
export function publish(db: DB, input: PublishInput): DB {
  const { projectId, pageIds, note, notify, by, now } = input;
  const user = requireStudio(db, by);
  assertActive(db, projectId);
  const member = membershipOf(db, projectId, by);
  if (member?.role === 'Collaborator') throw new AccessDenied('Collaborators can’t publish');
  const next = clone(db);
  const project = next.projects.find((p) => p.id === projectId)!;
  const published: { pageId: ID; version: number }[] = [];

  for (const id of pageIds) {
    const page = next.pages.find((p) => p.id === id && p.projectId === projectId);
    if (!page) continue;
    const s = pageStatus(page);
    if (s === 'internal' || s === 'published') continue; // nothing to send
    const n = (latestVersion(page)?.n ?? 0) + 1;
    page.versions.push({ n, blocks: clone(page.draft.blocks), publishedAt: now, publishedBy: by, note: note || undefined });
    published.push({ pageId: page.id, version: n });

    if (page.requestApproval) {
      const gallery = page.draft.blocks.find((b) => b.type === 'gallery' || b.type === 'palette');
      next.reviews.push({
        id: uid('rv'), projectId, pageId: page.id, version: n,
        title: page.label, meta: `${page.group} · v${n}`, round: project.phaseState,
        preview: gallery?.type === 'palette'
          ? { swatches: paletteSwatches(gallery.props) }
          : { bg: '#F2F4F6' },
        status: 'open', createdAt: now,
      });
    }
  }
  if (!published.length) return db;

  const notified = notify
    ? project.members.filter((m) => !m.pending && userById(next, m.userId)?.kind === 'client').map((m) => m.userId)
    : [];
  next.releases.push({ id: uid('rel'), projectId, pages: published, note, notifiedUsers: notified, createdAt: now, createdBy: by });
  const labels = published.map((x) => next.pages.find((p) => p.id === x.pageId)!.label);
  next.activity.push({
    id: uid('act'), projectId, actorId: by, createdAt: now, audience: 'client',
    text: `${shortName(user)} published ${labels.length === 1 ? labels[0] : labels.length + ' pages'}`,
  });
  return next;
}

/** Rollback = republish an old snapshot as Version n+1. Published versions are never mutated. */
export function republish(db: DB, pageId: ID, n: number, by: ID, now: string): DB {
  requireStudio(db, by);
  assertActive(db, db.pages.find((p) => p.id === pageId)?.projectId);
  const next = clone(db);
  const page = next.pages.find((p) => p.id === pageId)!;
  const old = page.versions.find((v) => v.n === n);
  if (!old) throw new Error('No version ' + n);
  const v = latestVersion(page)!.n + 1;
  page.versions.push({ n: v, blocks: clone(old.blocks), publishedAt: now, publishedBy: by, note: `Restored v${n}` });
  page.draft = { blocks: clone(old.blocks), updatedAt: now, updatedBy: by };
  next.releases.push({ id: uid('rel'), projectId: page.projectId, pages: [{ pageId, version: v }], note: `Restored v${n}`, notifiedUsers: [], createdAt: now, createdBy: by });
  return next;
}

// ---- Studio editing ------------------------------------------------------------------

export function addPage(db: DB, projectId: ID, group: string, by: ID, now: string): { db: DB; pageId: ID } {
  requireStudio(db, by);
  assertActive(db, projectId);
  const next = clone(db);
  const order = Math.max(0, ...next.pages.filter((p) => p.projectId === projectId).map((p) => p.order)) + 1;
  const pageId = uid(projectId);
  next.pages.push({
    id: pageId, projectId, slug: pageId, label: 'Untitled page', group, icon: '·', order,
    visibility: 'client', requestApproval: false, draft: { blocks: [], updatedAt: now, updatedBy: by }, versions: [],
  });
  return { db: next, pageId };
}

// ---- Projects -----------------------------------------------------------------------------

export const ENGAGEMENTS = ['Brand Identity & Strategy', 'Internal Product Development', 'New Product Introduction'] as const;

export interface NewProject {
  /** URL id, e.g. "portersville". Lowercase letters, numbers and dashes. */
  id: ID;
  name: string;
  short: string;
  engagement: string;
  accent: string;
  /** Starter pages (a template id from @nineacre/blocks). Defaults to the engagement's template. */
  template?: string;
  /** An existing client org, a new one, or none (a Nine Acre product). */
  org: { existing: ID } | { create: { id: ID; name: string; emailDomains: string[] } } | null;
}

export const projectIdFrom = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

export const cleanDomains = (raw: string) =>
  [...new Set(raw.split(/[\s,;]+/).map((d) => d.trim().toLowerCase().replace(/^@/, '')).filter((d) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)))];

/** "Portersville CS" → "PC", "Acme" → "AC". */
export const monogram = (short: string) => {
  const words = short.trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words.map((w) => w[0]).join('') : words[0] ?? '').slice(0, 2).toUpperCase();
};

/** A new project with its client org (if new) and an Overview page to start from. Owners only. */
export function createProject(db: DB, input: NewProject, by: ID, now: string): { db: DB; projectId: ID; template: string } {
  requireStudio(db, by);
  const staff = studioStaff(db);
  if (staff.get(by) !== 'Owner') throw new AccessDenied('Only owners can create projects');
  const id = projectIdFrom(input.id);
  if (id.length < 2) throw new Error('Give the project a name');
  if (db.projects.some((p) => p.id === id)) throw new Error('A project called “' + id + '” already exists');
  const name = input.name.trim();
  if (!name) throw new Error('Give the project a name');
  const short = input.short.trim() || name;
  const template = input.template ? templateById(input.template) : templateFor(input.engagement);
  if (!template) throw new Error('No such template');

  const next = clone(db);
  let orgId: ID | undefined;
  if (input.org && 'existing' in input.org) {
    if (!next.orgs.some((o) => o.id === (input.org as { existing: ID }).existing)) throw new Error('No such client');
    orgId = input.org.existing;
  } else if (input.org) {
    const o = input.org.create;
    if (!o.name.trim()) throw new Error('Name the client organization');
    next.orgs.push({ id: o.id, name: o.name.trim(), emailDomains: o.emailDomains });
    orgId = o.id;
  }
  next.projects.push({
    id, name, short, mono: monogram(short), accent: input.accent,
    engagement: input.engagement, kind: orgId ? 'Client' : 'Nine Acre product', orgId,
    domain: 'nineacredesign.com/portal/' + id, phase: 0, phases: [...template.phases], phaseState: template.phases[0]!,
    members: [...staff].map(([userId, role]) => ({ userId, role })),
    team: [{ userId: by, role: 'Nine Acre' }],
  });
  template.pages.forEach((tp, order) => next.pages.push({
    id: id + '-' + tp.slug, projectId: id, slug: tp.slug, label: tp.label, group: tp.group, icon: tp.icon, order,
    visibility: tp.visibility ?? 'client', requestApproval: false, versions: [],
    draft: { blocks: tp.blocks.map((b) => ({ id: uid('b'), type: b.type, title: b.title, sub: b.sub ?? 'Draft', ...newBlock(b.type) })), updatedAt: now, updatedBy: by },
  }));
  return { db: next, projectId: id, template: template.id };
}

export const BLOCK_LABELS = Object.fromEntries(Object.values(BLOCKS).map((d) => [d.type, d.label])) as Record<BlockType, string>;

export function addBlock(db: DB, pageId: ID, type: BlockType, by: ID, now: string): DB {
  return editPage(db, pageId, by, (p) => {
    const b: Block = { id: uid('b'), type, title: 'Untitled ' + BLOCK_LABELS[type].toLowerCase(), sub: 'Draft', ...newBlock(type) };
    p.draft.blocks.push(b);
    touch(p, by, now);
  });
}

export function moveBlock(db: DB, pageId: ID, blockId: ID, dir: -1 | 1, by: ID, now: string): DB {
  return editPage(db, pageId, by, (p) => {
    const i = p.draft.blocks.findIndex((b) => b.id === blockId), j = i + dir;
    if (i < 0 || j < 0 || j >= p.draft.blocks.length) return;
    const list = p.draft.blocks;
    [list[i], list[j]] = [list[j]!, list[i]!];
    touch(p, by, now);
  });
}

export function removeBlock(db: DB, pageId: ID, blockId: ID, by: ID, now: string): DB {
  return editPage(db, pageId, by, (p) => {
    p.draft.blocks = p.draft.blocks.filter((b) => b.id !== blockId);
    touch(p, by, now);
  });
}

/** Puts an uploaded file in a File viewer block, named after it ("PCS Proposal", "PDF · 440 KB"). */
export function setBlockFile(db: DB, pageId: ID, blockId: ID, file: { path: string; name: string; type: 'application/pdf' | 'text/html' | 'image/png'; size: number }, by: ID, now: string): DB {
  return editPage(db, pageId, by, (p) => {
    const b = p.draft.blocks.find((x) => x.id === blockId);
    if (!b || b.type !== 'viewer') return;
    const kb = file.size / 1024;
    b.props = { ...b.props, file };
    b.title = file.name.replace(/\.[^.]+$/, '') || file.name;
    b.sub = `${file.type === 'application/pdf' ? 'PDF' : file.type === 'image/png' ? 'PNG image' : 'Web page'} · ${kb < 1024 ? `${Math.max(1, Math.round(kb))} KB` : `${(kb / 1024).toFixed(1)} MB`}`;
    touch(p, by, now);
  });
}

const COUNTED: Partial<Record<BlockType, [string, string]>> = { doc: ['sections', 'section'], timeline: ['items', 'milestone'], files: ['items', 'file'] };

/**
 * In-place editing in Studio: a block's title and/or new props for the draft. Props are
 * validated against the block's registry schema and saved at its current version, so an
 * edit can never leave a block the renderer refuses. Published versions are untouched.
 */
export function editBlock(db: DB, pageId: ID, blockId: ID, change: { title?: string; props?: Record<string, unknown> }, by: ID, now: string): DB {
  return editPage(db, pageId, by, (p) => {
    const b = p.draft.blocks.find((x) => x.id === blockId);
    if (!b) throw new Error('No block ' + blockId);
    if (change.title !== undefined && change.title.trim()) b.title = change.title.trim();
    if (change.props) {
      const def = BLOCKS[b.type];
      const r = readBlock({ type: b.type, v: def.version, props: change.props });
      if (!r.ok) throw new Error(r.error);
      b.v = def.version;
      b.props = r.props as Record<string, unknown>;
      const counted = COUNTED[b.type];
      if (counted) {
        const n = (b.props[counted[0]] as unknown[]).length;
        b.sub = `${n} ${counted[1]}${n === 1 ? '' : 's'}`;
      }
    }
    touch(p, by, now);
  });
}

export function renamePage(db: DB, pageId: ID, label: string, by: ID, now: string): DB {
  return editPage(db, pageId, by, (p) => {
    p.label = label.trim() || p.label;
    touch(p, by, now);
  });
}

/**
 * The Studio nav's drag and drop: `arrangement` is the project's pages in their new order,
 * each with the section it now sits in. Orders are renumbered 1…n. Like the page settings,
 * this is page metadata, not part of the draft, so it takes effect for clients right away.
 */
export function arrangePages(db: DB, projectId: ID, arrangement: { id: ID; group: string }[], by: ID): DB {
  requireStudio(db, by);
  assertActive(db, projectId);
  const next = clone(db);
  const mine = next.pages.filter((p) => p.projectId === projectId);
  if (arrangement.length !== mine.length || !mine.every((p) => arrangement.some((a) => a.id === p.id))) throw new Error('Arrangement must list every page of the project once');
  arrangement.forEach((a, i) => {
    const p = mine.find((x) => x.id === a.id)!;
    p.order = i + 1;
    p.group = a.group.trim() || p.group;
  });
  return next;
}

/** Rename a nav section: sections are just the pages' group label. */
export function renameGroup(db: DB, projectId: ID, from: string, to: string, by: ID): DB {
  requireStudio(db, by);
  assertActive(db, projectId);
  const name = to.trim();
  const mine = db.pages.filter((p) => p.projectId === projectId);
  if (!name || name === from) return db;
  if (mine.some((p) => p.group === name)) throw new Error(`There’s already a section called “${name}”`);
  const next = clone(db);
  next.pages.forEach((p) => { if (p.projectId === projectId && p.group === from) p.group = name; });
  return next;
}

export const setVisibility = (db: DB, pageId: ID, v: Visibility, by: ID) =>
  editPage(db, pageId, by, (p) => { p.visibility = v; });

export const setRequestApproval = (db: DB, pageId: ID, on: boolean, by: ID) =>
  editPage(db, pageId, by, (p) => { p.requestApproval = on; });

// ---- Comments, notes, reviews ------------------------------------------------------------

export function addComment(
  db: DB,
  c: {
    projectId: ID; pageId: ID; authorId: ID; body: string; visibility: 'team' | 'client'; now: string;
    /** Reply to this thread. */
    threadId?: ID;
    /** Start a thread on something in the page (supabase/migrations/20261208…). */
    anchor?: CommentAnchor;
    version?: number;
  },
): DB {
  const author = userById(db, c.authorId);
  if (!author || !canOpenProject(db, author, c.projectId)) throw new AccessDenied('No access');
  assertActive(db, c.projectId);
  // Clients can only ever write to the client thread; team notes are studio-only.
  if (c.visibility === 'team' && !isStudio(author)) throw new AccessDenied('Team notes are studio-only');
  if (!c.body.trim()) return db;
  if (c.threadId) {
    const root = db.comments.find((x) => x.id === c.threadId);
    if (!root || root.threadId || root.pageId !== c.pageId || root.visibility !== c.visibility) throw new Error('Reply to the thread, not to a reply');
  }
  const next = clone(db);
  next.comments.push({
    id: uid('c'), projectId: c.projectId, pageId: c.pageId, authorId: c.authorId, body: c.body.trim(), visibility: c.visibility, createdAt: c.now,
    ...(c.threadId ? { threadId: c.threadId } : { anchor: c.anchor, version: c.version }),
  });
  if (c.visibility === 'client' && !isStudio(author)) {
    const page = next.pages.find((p) => p.id === c.pageId);
    next.activity.push({ id: uid('act'), projectId: c.projectId, actorId: author.id, createdAt: c.now, audience: 'client', text: `${shortName(author)} ${c.threadId ? 'replied on' : 'commented on'} ${page?.label ?? 'a page'}` });
  }
  return next;
}

/** Delete your own comment. Deleting a thread's first comment deletes its replies (as in the database). */
export function deleteComment(db: DB, commentId: ID, by: ID): DB {
  const c = db.comments.find((x) => x.id === commentId);
  if (!c) return db;
  if (c.authorId !== by) throw new AccessDenied('You can only delete your own comments');
  assertActive(db, c.projectId);
  const next = clone(db);
  next.comments = next.comments.filter((x) => x.id !== commentId && x.threadId !== commentId);
  return next;
}

/** Resolve or reopen a thread. Anyone who may post in it may (matches set_thread_resolved). */
export function setThreadResolved(db: DB, threadId: ID, resolved: boolean, by: ID, now: string): DB {
  const root = db.comments.find((x) => x.id === threadId && !x.threadId);
  const user = userById(db, by);
  if (!root || !user) throw new Error('No such thread');
  if (!canOpenProject(db, user, root.projectId) || (root.visibility === 'team' && !isStudio(user))) throw new AccessDenied('You can’t resolve this thread');
  assertActive(db, root.projectId);
  const next = clone(db);
  const r = next.comments.find((x) => x.id === threadId)!;
  if (resolved) { r.resolvedAt = now; r.resolvedBy = by; } else { delete r.resolvedAt; delete r.resolvedBy; }
  return next;
}

export function decideReview(db: DB, reviewId: ID, status: ReviewStatus, by: ID, now: string): DB {
  const r = db.reviews.find((x) => x.id === reviewId);
  const user = userById(db, by);
  if (!r || !user) throw new Error('No review');
  if (!canDecideReviews(db, user, r.projectId)) throw new AccessDenied('Only approvers can decide');
  assertActive(db, r.projectId);
  const next = clone(db);
  const rr = next.reviews.find((x) => x.id === reviewId)!;
  rr.status = status;
  rr.decidedBy = status === 'open' ? undefined : by;
  rr.decidedAt = status === 'open' ? undefined : now;
  moveReviewElements(next, reviewId, status);
  if (status !== 'open') {
    next.activity.push({ id: uid('act'), projectId: r.projectId, actorId: by, createdAt: now, audience: 'client', text: `${shortName(user)} ${status === 'approved' ? 'approved' : 'requested changes on'} ${r.title}` });
  }
  return next;
}

// ---- Access ------------------------------------------------------------------------------

export function invite(db: DB, projectId: ID, email: string, role: ClientRole, by: ID): DB {
  requireStudio(db, by);
  assertActive(db, projectId);
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return db;
  const next = clone(db);
  let user = next.users.find((u) => u.email.toLowerCase() === clean);
  if (!user) {
    const name = clean.split('@')[0]!.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    user = { id: uid('u'), name, email: clean, init: name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase(), bg: '#EEF1F3', fg: '#22313D', kind: 'client' };
    next.users.push(user);
  }
  const project = next.projects.find((p) => p.id === projectId)!;
  if (!project.members.some((m) => m.userId === user!.id)) project.members.push({ userId: user.id, role, pending: true });
  return next;
}

// ---- Portal welcome (migration 20261212…) -----------------------------------------------

export const WELCOME_NOTE_MAX = 1200;

/** The studio's welcome note for a project's portal, and who signs it (Owners and Editors). */
export function setWelcome(db: DB, projectId: ID, note: string, signer: ID | undefined, by: ID): DB {
  if (!studioStaff(db).has(by)) throw new AccessDenied('Only owners and editors can change the welcome');
  assertActive(db, projectId);
  const clean = note.trim();
  if (clean.length > WELCOME_NOTE_MAX) throw new Error(`Keep the welcome under ${WELCOME_NOTE_MAX} characters`);
  const next = clone(db);
  const p = next.projects.find((x) => x.id === projectId);
  if (!p) throw new Error('Project not found');
  if (signer && !(p.team.some((t) => t.userId === signer) && isStudio(userById(next, signer)))) throw new Error('The welcome is signed by someone from Nine Acre on the project team');
  p.welcomeNote = clean || undefined;
  p.welcomeBy = signer;
  return next;
}

/** A client member is done with the portal's welcome tour (finished or skipped). Nothing to
 *  record on an archived project, or for anyone who isn't a member. */
export function finishOnboarding(db: DB, projectId: ID, userId: ID, now: string): DB {
  const p = db.projects.find((x) => x.id === projectId);
  const m = p?.members.find((x) => x.userId === userId && !x.pending);
  if (!p || p.archivedAt || !m || m.onboardedAt) return db;
  const next = clone(db);
  next.projects.find((x) => x.id === projectId)!.members.find((x) => x.userId === userId && !x.pending)!.onboardedAt = now;
  return next;
}

// ---- Archiving and deleting projects (migration 20261211…) -------------------------------

/** Archive (read-only for everyone) or unarchive a project. Owners only. */
export function setProjectArchived(db: DB, projectId: ID, archived: boolean, by: ID, now: string): DB {
  requireStudio(db, by);
  if (studioStaff(db).get(by) !== 'Owner') throw new AccessDenied('Only owners can archive projects');
  const next = clone(db);
  const p = next.projects.find((x) => x.id === projectId);
  if (!p) throw new Error('No such project');
  p.archivedAt = archived ? (p.archivedAt ?? now) : undefined;
  return next;
}

/** Delete an archived project and everything in it. Owners only. */
export function deleteProject(db: DB, projectId: ID, by: ID): DB {
  requireStudio(db, by);
  if (studioStaff(db).get(by) !== 'Owner') throw new AccessDenied('Only owners can delete projects');
  const p = db.projects.find((x) => x.id === projectId);
  if (!p) return db;
  if (!p.archivedAt) throw new Error('Archive the project before deleting it');
  const next = clone(db);
  const mine = <T extends { projectId: ID }>(xs: T[]) => xs.filter((x) => x.projectId !== projectId);
  next.projects = next.projects.filter((x) => x.id !== projectId);
  next.pages = mine(next.pages);
  next.reviews = mine(next.reviews);
  next.comments = mine(next.comments);
  next.releases = mine(next.releases);
  next.activity = mine(next.activity);
  next.time = mine(next.time);
  next.elements = mine(next.elements);
  return next;
}

/** Storage paths of every file a project's pages show (drafts and versions), for clean-up on delete. */
export function projectFiles(db: DB, projectId: ID): string[] {
  const paths = new Set<string>();
  for (const p of db.pages) if (p.projectId === projectId)
    for (const b of [...p.draft.blocks, ...p.versions.flatMap((v) => v.blocks)]) {
      const f = b.props.file as { path?: string } | null | undefined;
      if (f?.path) paths.add(f.path);
    }
  return [...paths];
}

// ---- Studio team (migration 20261210…) ----------------------------------------------------

type StudioRoleName = 'Owner' | 'Editor';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requireOwner(db: DB, by: ID) {
  requireStudio(db, by);
  if (studioStaff(db).get(by) !== 'Owner') throw new AccessDenied('Only owners manage the studio team');
}

/** The database refuses this too (private.keep_an_owner). */
function keepAnOwner(db: DB, userId: ID) {
  const staff = studioStaff(db);
  if (staff.get(userId) === 'Owner' && ![...staff].some(([id, r]) => r === 'Owner' && id !== userId)) throw new Error('The studio needs at least one owner');
}

/** Invite someone to the studio as an Owner or Editor. They join when they first sign in with that address. */
export function inviteToStudio(db: DB, email: string, role: StudioRoleName, by: ID, now: string): DB {
  requireOwner(db, by);
  const clean = email.trim().toLowerCase();
  if (!EMAIL.test(clean)) throw new Error('Enter an email address');
  const staff = studioStaff(db);
  if (db.users.some((u) => staff.has(u.id) && u.email.toLowerCase() === clean)) throw new Error(`${clean} is already in the studio`);
  if (db.studioInvites.some((i) => i.email === clean)) throw new Error(`${clean} has already been invited`);
  const next = clone(db);
  next.studioInvites.unshift({ id: uid('si'), email: clean, role, invitedBy: by, createdAt: now });
  return next;
}

export function withdrawStudioInvite(db: DB, inviteId: ID, by: ID): DB {
  requireOwner(db, by);
  const next = clone(db);
  next.studioInvites = next.studioInvites.filter((i) => i.id !== inviteId);
  return next;
}

/** Change someone's studio role. In the demo store studio roles sit on each project's members. */
export function setStudioRole(db: DB, userId: ID, role: StudioRoleName, by: ID): DB {
  requireOwner(db, by);
  const current = studioStaff(db).get(userId);
  if (!current) throw new Error('Not in the studio');
  if (current === role) return db;
  if (role !== 'Owner') keepAnOwner(db, userId);
  const next = clone(db);
  for (const p of next.projects) for (const m of p.members) if (m.userId === userId && (m.role === 'Owner' || m.role === 'Editor')) m.role = role;
  return next;
}

/** Take someone out of the studio. Their past work (pages, notes, time) stays. */
export function removeFromStudio(db: DB, userId: ID, by: ID): DB {
  requireOwner(db, by);
  if (!studioStaff(db).has(userId)) return db;
  keepAnOwner(db, userId);
  const next = clone(db);
  for (const p of next.projects) p.members = p.members.filter((m) => !(m.userId === userId && (m.role === 'Owner' || m.role === 'Editor')));
  const u = next.users.find((x) => x.id === userId);
  if (u && !next.projects.some((p) => p.members.some((m) => m.userId === userId && m.role === 'Collaborator'))) u.kind = 'client';
  return next;
}

// ---- Time --------------------------------------------------------------------------------

export function logTime(db: DB, e: Omit<TimeEntry, 'id'>): DB {
  requireStudio(db, e.userId);
  assertActive(db, e.projectId);
  const next = clone(db);
  next.time.unshift({ ...e, id: uid('t') });
  return next;
}

export function deleteTime(db: DB, id: ID, by: ID): DB {
  requireStudio(db, by);
  assertActive(db, db.time.find((t) => t.id === id)?.projectId);
  const next = clone(db);
  next.time = next.time.filter((t) => t.id !== id);
  return next;
}
