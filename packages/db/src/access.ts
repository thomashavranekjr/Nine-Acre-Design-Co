// What each role is allowed to read (spec §2, §4, §6).
//
// The client portal reads ONLY through the client* functions below. They are the
// stand-in for Supabase row-level security: a client can read published Version
// snapshots of client-visible pages on projects they belong to — never drafts,
// internal pages, unpublished edits or team notes. access.test.ts tries to break this.
import { latestVersion, pageStatus } from './status';
import type { Activity, Block, Comment, DB, ID, Page, Project, ReviewItem, User } from './types';
import type { BrandElement } from './elements';

export class AccessDenied extends Error {}

export const userById = (db: DB, id: ID) => db.users.find((u) => u.id === id);

export const membershipOf = (db: DB, projectId: ID, userId: ID) =>
  db.projects.find((p) => p.id === projectId)?.members.find((m) => m.userId === userId && !m.pending);

export const isStudio = (u: User | undefined): boolean => !!u && u.kind === 'studio';

/** Archived projects are read-only for everyone (the database refuses too: private.refuse_archived). */
export function assertActive(db: DB, projectId: ID | undefined) {
  if (db.projects.find((p) => p.id === projectId)?.archivedAt) throw new Error('This project is archived. Unarchive it to make changes.');
}

/** Studio people and their highest role on any project (Owner/Editor are org-wide, Addendum A2). */
export function studioStaff(db: DB) {
  const staff = new Map<ID, 'Owner' | 'Editor'>();
  for (const p of db.projects) for (const m of p.members) {
    if (m.pending) continue;
    if (m.role === 'Owner') staff.set(m.userId, 'Owner');
    else if (m.role === 'Editor' && !staff.has(m.userId)) staff.set(m.userId, 'Editor');
  }
  return staff;
}

/** The studio team page: Owners first, then Editors, each by name. */
export function studioTeam(db: DB): { user: User; role: 'Owner' | 'Editor' }[] {
  return [...studioStaff(db)].flatMap(([id, role]) => { const user = userById(db, id); return user ? [{ user, role }] : []; })
    .sort((a, b) => (a.role === b.role ? a.user.name.localeCompare(b.user.name) : a.role === 'Owner' ? -1 : 1));
}

/** Studio users see every project; client users only the ones they're a member of. */
export function canOpenProject(db: DB, user: User, projectId: ID) {
  if (!db.projects.some((p) => p.id === projectId)) return false;
  return isStudio(user) || !!membershipOf(db, projectId, user.id);
}

export function projectsFor(db: DB, user: User): Project[] {
  return db.projects.filter((p) => canOpenProject(db, user, p.id));
}

function assertClientAccess(db: DB, user: User, projectId: ID) {
  // Studio users reach this code through "Client preview", which passes the client user
  // being impersonated, so a real request always carries a client user here.
  if (!canOpenProject(db, user, projectId)) throw new AccessDenied('No access to ' + projectId);
}

export interface ClientPage {
  id: ID;
  slug: string;
  label: string;
  group: string;
  icon: string;
  intro?: string;
  meta?: string[];
  version: number;
  publishedAt: string;
  blocks: Block[];
}

const clientVisible = (p: Page) => p.visibility === 'client' && p.versions.length > 0;

/** Published pages only, each as its latest Version snapshot. Draft edits never leave here. */
export function clientPages(db: DB, user: User, projectId: ID): ClientPage[] {
  assertClientAccess(db, user, projectId);
  return db.pages
    .filter((p) => p.projectId === projectId && clientVisible(p))
    .sort((a, b) => a.order - b.order)
    .map((p) => {
      const v = latestVersion(p)!;
      return {
        id: p.id, slug: p.slug, label: p.label, group: p.group, icon: p.icon, intro: p.intro, meta: p.meta,
        version: v.n, publishedAt: v.publishedAt, blocks: structuredClone(v.blocks),
      };
    });
}

/** Count of pages a client can't see (drafts + internal), for the Studio preview note. */
export function hiddenPageCount(db: DB, projectId: ID) {
  return db.pages.filter((p) => p.projectId === projectId && !clientVisible(p)).length;
}

const pageIsClientVisible = (db: DB, pageId: ID) => {
  const p = db.pages.find((x) => x.id === pageId);
  return !!p && clientVisible(p);
};

export function clientReviews(db: DB, user: User, projectId: ID): ReviewItem[] {
  assertClientAccess(db, user, projectId);
  return db.reviews.filter((r) => r.projectId === projectId && pageIsClientVisible(db, r.pageId));
}

/** Confirmed brand elements (the design-tokens download). Proposals and history stay in Studio. */
export function clientElements(db: DB, user: User, projectId: ID): BrandElement[] {
  assertClientAccess(db, user, projectId);
  return db.elements.filter((e) => e.projectId === projectId && e.status === 'confirmed');
}

export function clientComments(db: DB, user: User, projectId: ID, pageId: ID): Comment[] {
  assertClientAccess(db, user, projectId);
  if (!pageIsClientVisible(db, pageId)) return [];
  return db.comments.filter((c) => c.projectId === projectId && c.pageId === pageId && c.visibility === 'client');
}

export function clientActivity(db: DB, user: User, projectId: ID): Activity[] {
  assertClientAccess(db, user, projectId);
  return db.activity
    .filter((a) => a.projectId === projectId && a.audience === 'client')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** The portal welcome for a client member: the studio's note (blank: standard copy), who signs
 *  it, and whether they've already been through it. Null for anyone who isn't a client member
 *  (studio people opening the portal), and on archived projects, which have nothing to try out. */
export interface ClientWelcome { note: string; from?: User; onboarded: boolean }
export function clientWelcome(db: DB, user: User, projectId: ID): ClientWelcome | null {
  assertClientAccess(db, user, projectId);
  const project = db.projects.find((p) => p.id === projectId)!;
  const m = membershipOf(db, projectId, user.id);
  if (!m || isStudio(user) || project.archivedAt) return null;
  const from = project.welcomeBy && project.team.some((t) => t.userId === project.welcomeBy) ? userById(db, project.welcomeBy) : undefined;
  return { note: project.welcomeNote?.trim() ?? '', from, onboarded: !!m.onboardedAt };
}

/** Approvers and client admins can decide on reviews; viewers only read. */
export function canDecideReviews(db: DB, user: User, projectId: ID) {
  const m = membershipOf(db, projectId, user.id);
  return !!m && (m.role === 'Client admin' || m.role === 'Approver');
}

// ---- Studio-side helpers -------------------------------------------------------------

export const pagesOf = (db: DB, projectId: ID) =>
  db.pages.filter((p) => p.projectId === projectId).sort((a, b) => a.order - b.order);

export const dirtyPages = (db: DB, projectId: ID) =>
  pagesOf(db, projectId).filter((p) => {
    const s = pageStatus(p);
    return s === 'changes' || s === 'draft';
  });

export const openReviews = (db: DB, projectId: ID) =>
  db.reviews.filter((r) => r.projectId === projectId && r.status === 'open' && pageIsClientVisible(db, r.pageId));

export const clientMembers = (db: DB, projectId: ID) => {
  const p = db.projects.find((x) => x.id === projectId);
  return (p?.members ?? [])
    .map((m) => ({ m, u: userById(db, m.userId) }))
    .filter((x): x is { m: typeof x.m; u: User } => !!x.u && x.u.kind === 'client');
};
