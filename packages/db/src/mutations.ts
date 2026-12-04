// Every write, as a pure function (db in, new db out). The illustrative store applies these
// in the browser; later they become server actions running in a transaction.
import { AccessDenied, canDecideReviews, canOpenProject, isStudio, membershipOf, userById } from './access';
import { latestVersion, pageStatus } from './status';
import type { Block, BlockType, ClientRole, DB, ID, Page, ReviewStatus, TimeEntry, User, Visibility } from './types';

/** "Thomas", "Dr. McDonald": how people are named in activity lines. */
export const shortName = (u: User) => (u.name.startsWith('Dr.') ? 'Dr. ' + u.name.split(' ').at(-1) : u.name.split(' ')[0]!);

/** Swatches for a review card: a simple palette's colors, or one blue + gold per explored direction. */
function paletteSwatches(props: Record<string, unknown>): string[] {
  const themes = props.themes as { colors: { key: string; hex: string }[]; core: { blue: string; gold: string } }[] | undefined;
  if (themes) return themes.flatMap((t) => [t.core.blue, t.core.gold].map((k) => t.colors.find((c) => c.key === k)?.hex ?? '')).filter(Boolean).slice(0, 10);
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
  const next = clone(db);
  const order = Math.max(0, ...next.pages.filter((p) => p.projectId === projectId).map((p) => p.order)) + 1;
  const pageId = uid(projectId);
  next.pages.push({
    id: pageId, projectId, slug: pageId, label: 'Untitled page', group, icon: '·', order,
    visibility: 'client', requestApproval: false, draft: { blocks: [], updatedAt: now, updatedBy: by }, versions: [],
  });
  return { db: next, pageId };
}

export const BLOCK_LABELS: Record<BlockType, string> = {
  hero: 'Hero', activity: 'Activity', team: 'Team', review: 'Review request', timeline: 'Timeline',
  readout: 'Readout', doc: 'Document', palette: 'Palette', type: 'Type specimen', files: 'Files',
  gallery: 'Gallery', text: 'Text', embed: 'Embed', video: 'Video',
};

export function addBlock(db: DB, pageId: ID, type: BlockType, by: ID, now: string): DB {
  return editPage(db, pageId, by, (p) => {
    const b: Block = { id: uid('b'), type, title: 'Untitled ' + BLOCK_LABELS[type].toLowerCase(), sub: 'Draft', props: {} };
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

export function renamePage(db: DB, pageId: ID, label: string, by: ID, now: string): DB {
  return editPage(db, pageId, by, (p) => {
    p.label = label.trim() || p.label;
    touch(p, by, now);
  });
}

export const setVisibility = (db: DB, pageId: ID, v: Visibility, by: ID) =>
  editPage(db, pageId, by, (p) => { p.visibility = v; });

export const setRequestApproval = (db: DB, pageId: ID, on: boolean, by: ID) =>
  editPage(db, pageId, by, (p) => { p.requestApproval = on; });

// ---- Comments, notes, reviews ------------------------------------------------------------

export function addComment(
  db: DB,
  c: { projectId: ID; pageId: ID; authorId: ID; body: string; visibility: 'team' | 'client'; now: string },
): DB {
  const author = userById(db, c.authorId);
  if (!author || !canOpenProject(db, author, c.projectId)) throw new AccessDenied('No access');
  // Clients can only ever write to the client thread; team notes are studio-only.
  if (c.visibility === 'team' && !isStudio(author)) throw new AccessDenied('Team notes are studio-only');
  if (!c.body.trim()) return db;
  const next = clone(db);
  next.comments.push({ id: uid('c'), projectId: c.projectId, pageId: c.pageId, authorId: c.authorId, body: c.body.trim(), visibility: c.visibility, createdAt: c.now });
  if (c.visibility === 'client' && !isStudio(author)) {
    const page = next.pages.find((p) => p.id === c.pageId);
    next.activity.push({ id: uid('act'), projectId: c.projectId, actorId: author.id, createdAt: c.now, audience: 'client', text: `${shortName(author)} commented on ${page?.label ?? 'a page'}` });
  }
  return next;
}

export function decideReview(db: DB, reviewId: ID, status: ReviewStatus, by: ID, now: string): DB {
  const r = db.reviews.find((x) => x.id === reviewId);
  const user = userById(db, by);
  if (!r || !user) throw new Error('No review');
  if (!canDecideReviews(db, user, r.projectId)) throw new AccessDenied('Only approvers can decide');
  const next = clone(db);
  const rr = next.reviews.find((x) => x.id === reviewId)!;
  rr.status = status;
  rr.decidedBy = status === 'open' ? undefined : by;
  rr.decidedAt = status === 'open' ? undefined : now;
  if (status !== 'open') {
    next.activity.push({ id: uid('act'), projectId: r.projectId, actorId: by, createdAt: now, audience: 'client', text: `${shortName(user)} ${status === 'approved' ? 'approved' : 'requested changes on'} ${r.title}` });
  }
  return next;
}

// ---- Access ------------------------------------------------------------------------------

export function invite(db: DB, projectId: ID, email: string, role: ClientRole, by: ID): DB {
  requireStudio(db, by);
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

// ---- Time --------------------------------------------------------------------------------

export function logTime(db: DB, e: Omit<TimeEntry, 'id'>): DB {
  requireStudio(db, e.userId);
  const next = clone(db);
  next.time.unshift({ ...e, id: uid('t') });
  return next;
}

export function deleteTime(db: DB, id: ID, by: ID): DB {
  requireStudio(db, by);
  const next = clone(db);
  next.time = next.time.filter((t) => t.id !== id);
  return next;
}
