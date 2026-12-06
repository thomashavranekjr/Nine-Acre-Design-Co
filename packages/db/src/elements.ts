// Brand elements (Addendum A5): proposed → in_review → approved → confirmed (→ superseded).
// Mirrors supabase/migrations/20261207000000_brand_elements.sql for the demo store and for
// Studio's optimistic updates; the database is the authority when Supabase is configured.
import { AccessDenied, assertActive, isStudio, membershipOf, userById } from './access';
import type { Block, DB, ID, ISODate } from './types';

export type ElementKind = 'color' | 'type' | 'logo' | 'voice' | 'asset' | 'pattern' | 'rule';
export type ElementStatus = 'proposed' | 'in_review' | 'approved' | 'confirmed' | 'superseded';

export interface BrandElement {
  id: ID;
  projectId: ID;
  /** Stable name across versions, e.g. "color.primary". Confirming one supersedes the last with this key. */
  key: string;
  kind: ElementKind;
  name: string;
  /** Per kind. color: { hex, role? } */
  value: Record<string, unknown>;
  status: ElementStatus;
  reviewId?: ID;
  supersedes?: ID;
  createdBy?: ID;
  createdAt: ISODate;
  confirmedBy?: ID;
  confirmedAt?: ISODate;
}

/** What a block holds for each referenced element (props.elements), frozen into Versions on publish. */
export interface ElementSnapshot { id: ID; key: string; kind: ElementKind; name: string; value: Record<string, unknown> }

const clone = <T>(v: T): T => structuredClone(v);
const uid = (p: string) => p + '-' + Math.random().toString(36).slice(2, 10);
const HEX = /^#[0-9A-Fa-f]{6}$/;

export const elementKey = (kind: ElementKind, name: string) =>
  kind + '.' + (name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'untitled');

const snapshot = (e: BrandElement): ElementSnapshot => ({ id: e.id, key: e.key, kind: e.kind, name: e.name, value: e.value });

/** Same rule as private.resolve_elements: confirmed/superseded → what's confirmed for the key now. */
export function resolveBlocks(blocks: Block[], elements: BrandElement[], projectId: ID): Block[] {
  const mine = elements.filter((e) => e.projectId === projectId);
  return blocks.map((b) => {
    const ids = b.props.elementIds;
    if (!Array.isArray(ids)) return b;
    const resolved = ids.flatMap((id) => {
      const e = mine.find((x) => x.id === id);
      if (!e) return [];
      const current = e.status === 'confirmed' || e.status === 'superseded' ? mine.find((x) => x.key === e.key && x.status === 'confirmed') : undefined;
      return [snapshot(current ?? e)];
    });
    return { ...b, props: { ...b.props, elements: resolved } };
  });
}

/** Re-resolves a project's drafts after its elements change (the database does this in a trigger). */
function refreshDrafts(db: DB, projectId: ID) {
  for (const p of db.pages) {
    if (p.projectId === projectId && p.draft.blocks.some((b) => Array.isArray(b.props.elementIds))) {
      p.draft.blocks = resolveBlocks(p.draft.blocks, db.elements, projectId);
    }
  }
}

function requireTeam(db: DB, by: ID, projectId: ID, publish = false) {
  const u = userById(db, by);
  if (!u || !isStudio(u)) throw new AccessDenied('Studio access required');
  if (publish && membershipOf(db, projectId, by)?.role === 'Collaborator') throw new AccessDenied('Only owners and editors can do that');
  assertActive(db, projectId);
  return u;
}

export interface NewElement { projectId: ID; kind: ElementKind; name: string; value: Record<string, unknown>; key?: string }

export function proposeElement(db: DB, input: NewElement, by: ID, now: string): { db: DB; id: ID } {
  requireTeam(db, by, input.projectId);
  const name = input.name.trim();
  if (!name) throw new Error('Give the element a name');
  if (input.kind === 'color' && !HEX.test(String(input.value.hex ?? ''))) throw new Error('Colors need a hex value');
  const next = clone(db);
  const id = uid('el');
  next.elements.push({
    id, projectId: input.projectId, key: input.key ?? elementKey(input.kind, name), kind: input.kind, name,
    value: input.value, status: 'proposed', createdBy: by, createdAt: now,
  });
  refreshDrafts(next, input.projectId);
  return { db: next, id };
}

export function deleteElement(db: DB, id: ID, by: ID): DB {
  const e = db.elements.find((x) => x.id === id);
  if (!e) return db;
  requireTeam(db, by, e.projectId);
  if (e.status !== 'proposed') throw new Error('Only proposals can be deleted');
  const next = clone(db);
  next.elements = next.elements.filter((x) => x.id !== id);
  refreshDrafts(next, e.projectId);
  return next;
}

export function attachElements(db: DB, reviewId: ID, ids: ID[], by: ID): DB {
  const r = db.reviews.find((x) => x.id === reviewId);
  if (!r) throw new Error('No such review');
  requireTeam(db, by, r.projectId, true);
  if (r.status !== 'open') throw new Error('That review has already been decided');
  const els = ids.map((id) => db.elements.find((e) => e.id === id));
  if (!ids.length || els.some((e) => !e || e.projectId !== r.projectId || e.status !== 'proposed')) {
    throw new Error('Only proposed elements from this project can be attached');
  }
  const next = clone(db);
  for (const e of next.elements) if (ids.includes(e.id)) Object.assign(e, { status: 'in_review', reviewId });
  return next;
}

export function confirmElements(db: DB, ids: ID[], by: ID, now: string): DB {
  const els = ids.map((id) => db.elements.find((e) => e.id === id));
  if (!ids.length || els.some((e) => !e)) throw new Error('No such element');
  assertActive(db, els[0]!.projectId);
  const next = clone(db);
  const ordered = next.elements.filter((e) => ids.includes(e.id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  for (const e of ordered) {
    requireTeam(db, by, e.projectId, true);
    if (e.status !== 'approved') throw new Error(`“${e.name}” hasn’t been approved`);
    const prev = next.elements.find((x) => x.projectId === e.projectId && x.key === e.key && x.status === 'confirmed');
    if (prev) prev.status = 'superseded';
    Object.assign(e, { status: 'confirmed', supersedes: prev?.id, confirmedBy: by, confirmedAt: now });
  }
  for (const p of new Set(ordered.map((e) => e.projectId))) refreshDrafts(next, p);
  return next;
}

/** decideReview's effect on the review's elements (called inside decideReview). */
export function moveReviewElements(db: DB, reviewId: ID, status: 'open' | 'approved' | 'changes') {
  for (const e of db.elements) {
    if (e.reviewId !== reviewId || (e.status !== 'in_review' && e.status !== 'approved')) continue;
    e.status = status === 'approved' ? 'approved' : status === 'changes' ? 'proposed' : 'in_review';
    if (status === 'changes') e.reviewId = undefined;
  }
}

/** Adds a block that shows these elements (a Palette for colors), resolved like any draft. */
export function addElementBlock(db: DB, pageId: ID, ids: ID[], by: ID, now: string, title = 'Palette'): DB {
  const page = db.pages.find((p) => p.id === pageId);
  if (!page) throw new Error('No such page');
  requireTeam(db, by, page.projectId);
  const next = clone(db);
  const p = next.pages.find((x) => x.id === pageId)!;
  const block: Block = { id: uid('b'), type: 'palette', title, sub: `${ids.length} color${ids.length === 1 ? '' : 's'}`, v: 1, props: { items: [], elementIds: ids } };
  p.draft.blocks.push(...resolveBlocks([block], next.elements, p.projectId));
  p.draft.updatedAt = now;
  p.draft.updatedBy = by;
  return next;
}

// ---- Design tokens (A5) -------------------------------------------------------------------

/** W3C Design Tokens (DTCG) JSON and CSS custom properties from a project's confirmed elements. */
export function designTokens(elements: BrandElement[], projectId: ID): { json: string; css: string } {
  const confirmed = elements.filter((e) => e.projectId === projectId && e.status === 'confirmed' && e.kind === 'color')
    .sort((a, b) => a.key.localeCompare(b.key));
  const tree: Record<string, unknown> = {};
  const lines: string[] = [];
  for (const e of confirmed) {
    const path = e.key.split('.');
    let node = tree;
    for (const seg of path.slice(0, -1)) node = (node[seg] ??= {}) as Record<string, unknown>;
    const hex = String(e.value.hex).toUpperCase();
    node[path.at(-1)!] = { $type: 'color', $value: hex, ...(e.value.role ? { $description: String(e.value.role) } : {}) };
    lines.push(`  --${path.join('-')}: ${hex};`);
  }
  return { json: JSON.stringify(tree, null, 2) + '\n', css: `:root {\n${lines.join('\n')}\n}\n` };
}
