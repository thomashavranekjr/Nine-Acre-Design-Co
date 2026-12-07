// Content model from design/Portal Handoff Spec.md §3.
// This is the in-memory shape used by the illustrative store. When Supabase lands, the
// same shapes become tables (blocks stay JSONB) and the functions in access.ts become
// row-level-security policies + queries.

export type ID = string;
export type ISODate = string; // e.g. 2026-11-24T15:00:00.000Z

export type StudioRole = 'Owner' | 'Editor' | 'Collaborator';
export type ClientRole = 'Client admin' | 'Approver' | 'Viewer';

export interface User {
  id: ID;
  name: string;
  email: string;
  init: string;
  bg: string;
  fg: string;
  kind: 'studio' | 'client';
  /** Shown under the name in the portal ("Guidance Office"). */
  title?: string;
}

/** A client organization (Addendum A2). Client admins may invite only its email domains. */
export interface ClientOrg {
  id: ID;
  name: string;
  emailDomains: string[];
}

export interface Membership {
  userId: ID;
  role: StudioRole | ClientRole;
  /** Pending invites have no account yet (illustrative). */
  pending?: boolean;
  /** When this client finished or skipped the portal's welcome tour (migration 20261212…). */
  onboardedAt?: ISODate;
}

export interface Project {
  id: ID;
  name: string;
  short: string;
  mono: string;
  accent: string;
  engagement: string;
  kind: 'Client' | 'Nine Acre product';
  /** The client organization; none for Nine Acre's own products. */
  orgId?: ID;
  domain: string;
  /** Index into `phases`; phases.length means delivered. */
  phase: number;
  phases: string[];
  phaseState: string;
  members: Membership[];
  /** Portal "Your team" list (people + display roles), in design order. */
  team: { userId: ID; role: string }[];
  /** Archived (migration 20261211…): read-only for everyone until an Owner unarchives it. */
  archivedAt?: ISODate;
  /** The studio's personal note in the portal welcome (migration 20261212…); blank uses the standard copy. */
  welcomeNote?: string;
  /** Who signs the welcome note: someone on the project's team. */
  welcomeBy?: ID;
}

export type Visibility = 'client' | 'internal';

/** Block types and their props schemas live in the block registry (@nineacre/blocks). */
export type { BlockType } from '@nineacre/blocks';
import type { BlockType } from '@nineacre/blocks';
import type { BrandElement } from './elements';

export interface Block {
  id: ID;
  type: BlockType;
  title: string;
  /** One-line summary shown in the Studio block list ("6 sections · 12 colors"). */
  sub: string;
  /** Props schema version the block was saved at (missing = 1); see readBlock. */
  v?: number;
  props: Record<string, unknown>;
}

export interface Draft {
  blocks: Block[];
  updatedAt: ISODate;
  updatedBy: ID;
}

export interface Version {
  n: number;
  blocks: Block[];
  publishedAt: ISODate;
  publishedBy: ID;
  note?: string;
}

export interface Page {
  id: ID;
  projectId: ID;
  slug: string;
  label: string;
  group: string;
  icon: string;
  order: number;
  visibility: Visibility;
  requestApproval: boolean;
  /** Portal page header copy. */
  intro?: string;
  meta?: string[];
  draft: Draft;
  versions: Version[];
}

export type ReviewStatus = 'open' | 'approved' | 'changes';

export interface ReviewItem {
  id: ID;
  projectId: ID;
  pageId: ID;
  /** Version the client is reviewing. */
  version: number;
  title: string;
  meta: string;
  round: string;
  preview: { img?: string; bg?: string; fit?: 'contain' | 'cover'; swatches?: string[] };
  status: ReviewStatus;
  createdAt: ISODate;
  decidedBy?: ID;
  decidedAt?: ISODate;
}

/**
 * Where on a page a thread was started (supabase/migrations/20261208…). Anchors name a block,
 * which keeps its id across Versions, so they can be found again after republishing.
 */
export type CommentAnchor =
  | { blockId: ID; kind: 'block' }
  /** One swatch, image, file or row inside the block. */
  | { blockId: ID; kind: 'item'; item: string }
  /** A point on an image; x and y are fractions of its width and height. */
  | { blockId: ID; kind: 'pin'; item: string; x: number; y: number }
  /** Selected text, found again by its exact words and a little context either side. */
  | { blockId: ID; kind: 'text'; quote: { exact: string; prefix: string; suffix: string }; start?: number };

export interface Comment {
  id: ID;
  projectId: ID;
  pageId: ID;
  authorId: ID;
  body: string;
  /** team = Studio team notes (never sent to clients); client = client comment thread. */
  visibility: 'team' | 'client';
  createdAt: ISODate;
  /** Set on replies: the comment that started the thread. */
  threadId?: ID;
  /** Set on thread starters left on something in the page (not the whole page). */
  anchor?: CommentAnchor;
  /** The page Version the thread was started on. */
  version?: number;
  resolvedAt?: ISODate;
  resolvedBy?: ID;
}

export interface Release {
  id: ID;
  projectId: ID;
  pages: { pageId: ID; version: number }[];
  note: string;
  notifiedUsers: ID[];
  createdAt: ISODate;
  createdBy: ID;
}

export interface Activity {
  id: ID;
  projectId: ID;
  actorId: ID;
  text: string;
  createdAt: ISODate;
  /** client = shown in the portal's Recent activity; team = Studio only. */
  audience: 'client' | 'team';
}

export interface TimeEntry {
  id: ID;
  projectId: ID;
  userId: ID;
  date: string; // YYYY-MM-DD
  hours: number;
  category: 'Discovery' | 'Strategy' | 'Design' | 'Revisions' | 'Meetings' | 'Admin';
  pageId: ID | '';
  desc: string;
}

/** An open invitation to join the studio as an Owner or Editor (migration 20261210…). */
export interface StudioInvite {
  id: ID;
  email: string;
  role: 'Owner' | 'Editor';
  invitedBy: ID;
  createdAt: ISODate;
}

export interface DB {
  version: 6;
  users: User[];
  orgs: ClientOrg[];
  projects: Project[];
  pages: Page[];
  reviews: ReviewItem[];
  comments: Comment[];
  releases: Release[];
  activity: Activity[];
  time: TimeEntry[];
  elements: BrandElement[];
  /** Open studio invitations (Owners and Editors see them; clients never do). */
  studioInvites: StudioInvite[];
}
