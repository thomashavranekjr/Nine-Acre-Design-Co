// Demo data matching the approved designs: the four Studio projects (Portersville CS,
// Holy Trinity, Zaptitude, Carbon Cargo) from "Portal Studio - Internal", plus Optima
// from "Client Portal". Page copy and content come from design-content.json, which is
// extracted from the portal design (scripts/extract-design.cjs).
import content from './design-content.json';
import { paletteIntro, paletteThemes } from './palette-themes';
import type { Activity, Block, BlockType, ClientOrg, DB, Page, Project, ReviewItem, TimeEntry, User } from './types';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const C = content as Any;
const pcs = C.projects.pcs, opt = C.projects.optima;

// Fixed so the demo reads the same every time ("Today" = Dec 1, 2026).
export const SEED_NOW = '2026-12-01T17:00:00.000Z';
const d = (s: string) => new Date(s + (s.length === 10 ? 'T15:00:00.000Z' : '')).toISOString();
const ago = (h: number) => new Date(Date.parse(SEED_NOW) - h * 3600e3).toISOString();

const u = (id: string, name: string, init: string, bg: string, fg: string, kind: User['kind'], email: string, title?: string): User =>
  ({ id, name, init, bg, fg, kind, email, title });

const users: User[] = [
  u('th', 'Thomas Havranek Jr.', 'TH', '#44799A', '#FFFFFF', 'studio', 'thomas@nineacredesign.com'),
  u('js', 'Jordan Smith', 'JS', '#22313D', '#FFFFFF', 'studio', 'jordan@nineacredesign.com'),
  u('ar', 'Anna Rhoden', 'AR', '#DCE6EE', '#22313D', 'client', 'arhoden@ourpcs.org', 'Guidance Office'),
  u('mm', 'Dr. Mike McDonald', 'MM', '#E8E2D4', '#5A4A2A', 'client', 'mmcdonald@ourpcs.org', 'Head Administrator'),
  u('fd', 'Fr. David', 'FD', '#EFE3DC', '#6B2A2A', 'client', 'rector@htzelienople.org', 'Rector'),
  u('ag', 'Advisory group', 'AG', '#ECE6F7', '#2C1F4A', 'client', 'advisors@zaptitude.io', 'Investor preview'),
  u('dr', 'Dana Ruiz', 'DR', '#E3ECE6', '#1F2A24', 'client', 'dana@carboncargo.com', 'Founder'),
  u('je', 'Jordan Ellis', 'JE', '#D8E8E4', '#1F4F47', 'client', 'jellis@optima-analytics.com', 'Director of Operations'),
  u('ps', 'Priya Shah', 'PS', '#EDE4F3', '#4B3366', 'client', 'pshah@optima-analytics.com', 'Ops analyst'),
  u('so', 'Sam Ortiz', 'SO', '#E6EAEE', '#22313D', 'client', 'sortiz@optima-analytics.com', 'Engineering'),
];

const projects: Project[] = [
  { id: 'pcs', name: pcs.name, short: pcs.short, mono: pcs.mono, accent: pcs.accent, engagement: pcs.engagement, kind: 'Client', domain: pcs.domain,
    phase: 2, phases: pcs.phases, phaseState: pcs.phaseState,
    members: [{ userId: 'th', role: 'Owner' }, { userId: 'js', role: 'Editor' }, { userId: 'ar', role: 'Client admin' }, { userId: 'mm', role: 'Approver' }],
    team: [{ userId: 'th', role: 'Nine Acre · Lead designer' }, { userId: 'ar', role: 'Day-to-day contact' }, { userId: 'mm', role: 'Head Administrator' }] },
  { id: 'htaz', name: 'Holy Trinity Anglican Zelienople', short: 'Holy Trinity', mono: 'HT', accent: '#6B2A2A', engagement: 'Brand Identity & Strategy', kind: 'Client', domain: 'brand.htzelienople.org',
    phase: 4, phases: ['Discover', 'Define', 'Design', 'Deliver'], phaseState: 'Delivered',
    members: [{ userId: 'th', role: 'Owner' }, { userId: 'fd', role: 'Client admin' }],
    team: [{ userId: 'th', role: 'Nine Acre · Lead designer' }, { userId: 'fd', role: 'Rector' }] },
  { id: 'zap', name: 'Zaptitude', short: 'Zaptitude', mono: 'ZP', accent: '#2C1F4A', engagement: 'New Product Introduction', kind: 'Nine Acre product', domain: 'portal.nineacredesign.com/zaptitude',
    phase: 3, phases: ['Discover', 'Define', 'Design', 'Deliver'], phaseState: 'Live',
    members: [{ userId: 'th', role: 'Owner' }, { userId: 'js', role: 'Editor' }, { userId: 'ag', role: 'Viewer' }],
    team: [{ userId: 'th', role: 'Nine Acre · Product lead' }, { userId: 'js', role: 'Nine Acre · Editor' }] },
  { id: 'cc', name: 'Carbon Cargo', short: 'Carbon Cargo', mono: 'CC', accent: '#1F2A24', engagement: 'Brand Identity & Strategy', kind: 'Client', domain: 'brand.carboncargo.com',
    phase: 1, phases: ['Discover', 'Define', 'Design', 'Deliver'], phaseState: 'Discovery',
    members: [{ userId: 'th', role: 'Owner' }, { userId: 'dr', role: 'Client admin' }],
    team: [{ userId: 'th', role: 'Nine Acre · Lead designer' }, { userId: 'dr', role: 'Founder' }] },
  { id: 'optima', name: opt.name, short: opt.short, mono: opt.mono, accent: opt.accent, engagement: opt.engagement, kind: 'Client', domain: opt.domain,
    phase: 2, phases: opt.phases, phaseState: opt.phaseState,
    members: [{ userId: 'th', role: 'Owner' }, { userId: 'je', role: 'Client admin' }, { userId: 'ps', role: 'Approver' }, { userId: 'so', role: 'Viewer' }],
    team: [{ userId: 'th', role: 'Nine Acre · Product lead' }, { userId: 'je', role: 'Product owner' }, { userId: 'ps', role: 'Ops analyst' }, { userId: 'so', role: 'Engineering' }] },
];

let bn = 0;
const B = (type: BlockType, title: string, sub: string, props: Record<string, unknown> = {}): Block => ({ id: 'b' + ++bn, type, title, sub, props });

/** Content block(s) for a portal section from the design, as typed Blocks. */
const fromDesign = (sec: Any, title: string, sub: string): Block[] =>
  (sec?.blocks ?? []).map((b: Any) => {
    const t = b.t as string;
    if (t === 'doc') return B('doc', title, sub, { sections: b.sections });
    if (t === 'gallery') return B('gallery', title, sub, { items: b.items, minW: b.minW });
    if (t === 'type') return B('type', title, sub, { items: b.items });
    if (t === 'files') return B('files', title, sub, { items: b.items });
    if (t === 'timeline') return B('timeline', title, sub, { items: b.items });
    return B('text', title, sub);
  });

interface PageSpec {
  id: string; label: string; group: string; icon: string;
  status: 'published' | 'changes' | 'draft' | 'internal';
  ver: number; edited: string; blocks: Block[];
  /** Blocks the client saw in the latest version, when they differ from the draft. */
  published?: Block[];
  intro?: string; meta?: string[]; approval?: boolean;
}

function page(projectId: string, order: number, s: PageSpec): Page {
  const versions = [];
  for (let n = 1; n <= s.ver; n++) {
    const at = new Date(Date.parse(s.edited) - (s.ver - n) * 7 * 86400e3).toISOString();
    const blocks = n === s.ver && s.published ? s.published : s.blocks;
    versions.push({ n, blocks: structuredClone(blocks), publishedAt: s.status === 'changes' && n === s.ver ? new Date(Date.parse(s.edited) - 6 * 86400e3).toISOString() : at, publishedBy: 'th' });
  }
  return {
    id: projectId + '-' + s.id, projectId, slug: s.id, label: s.label, group: s.group, icon: s.icon, order,
    visibility: s.status === 'internal' ? 'internal' : 'client', requestApproval: !!s.approval,
    intro: s.intro, meta: s.meta, draft: { blocks: s.blocks, updatedAt: s.edited, updatedBy: 'th' }, versions,
  };
}

const sec = (p: Any, id: string) => p.sections[id] ?? {};
const hdr = (p: Any, id: string) => ({ intro: sec(p, id).intro, meta: sec(p, id).meta });

// ---- Portersville CS (studio page list; content from the portal design) ----
const pcsColorReadout = B('readout', 'Color palette audit', 'Read-out · 5 chapters · 12 colors', { variant: 'color' });
const pcsPalette = B('palette', 'Exploration: core palette', 'Round 2 · 5 directions', {
  variant: 'exploration', intro: paletteIntro, themes: paletteThemes,
});
const pcsSwatches = B('files', 'Swatch exports', 'ASE, PDF', { items: [['PCS-Palette-R2.ase', 'ASE', '12 KB · Nov 16']] });
const pcsPages: PageSpec[] = [
  { id: 'overview', label: 'Overview', group: 'Project', icon: '◎', status: 'published', ver: 4, edited: d('2026-11-24'),
    blocks: [B('hero', 'Welcome', 'Phase + next steps'), B('activity', 'Recent activity', 'Auto-generated'), B('team', 'Your team', '3 people')] },
  { id: 'reviews', label: 'Reviews', group: 'Project', icon: '✓', status: 'published', ver: 6, edited: d('2026-11-28'),
    intro: 'Approve work or request changes. Your feedback goes straight to the Nine Acre team.',
    blocks: [B('review', 'Secondary lockups', 'Round 1 · 6 lockups')] },
  { id: 'timeline', label: 'Timeline', group: 'Project', icon: '→', status: 'published', ver: 2, edited: d('2026-10-20'), ...hdr(pcs, 'timeline'),
    blocks: fromDesign(sec(pcs, 'timeline'), 'Project timeline', '6 milestones') },
  { id: 'audit', label: 'Brand audit', group: 'Brand system', icon: '¶', status: 'published', ver: 3, edited: d('2026-11-18'), ...hdr(pcs, 'audit'),
    blocks: [B('readout', 'Brand language audit', 'Editorial read-out · 4 chapters', { variant: 'language' })] },
  { id: 'story', label: 'Story & messaging', group: 'Brand system', icon: '“', status: 'published', ver: 2, edited: d('2026-11-24'), ...hdr(pcs, 'story'),
    blocks: fromDesign(sec(pcs, 'story'), 'Brand story', '4 sections') },
  { id: 'color', label: 'Color', group: 'Brand system', icon: '◐', status: 'changes', ver: 2, edited: ago(2), approval: true, ...hdr(pcs, 'color'),
    blocks: [{ ...pcsColorReadout, props: { variant: 'color', revision: 2 } }, pcsPalette, pcsSwatches],
    // The client sees the exploration (v2); the readout revision is the unpublished edit.
    published: [pcsColorReadout, pcsPalette, pcsSwatches] },
  { id: 'type', label: 'Typography', group: 'Brand system', icon: 'Aa', status: 'draft', ver: 0, edited: ago(26), ...hdr(pcs, 'type'),
    blocks: [...fromDesign(sec(pcs, 'type'), 'Primary + secondary', '2 families'), B('text', 'Usage notes', 'Draft')] },
  { id: 'logo', label: 'Logo suite', group: 'Brand system', icon: '◆', status: 'draft', ver: 0, edited: d('2026-11-27'), ...hdr(pcs, 'logo'),
    blocks: [...fromDesign(sec(pcs, 'logo'), 'Secondary lockups', '6 images'), B('gallery', 'Clear space & minimum size', '4 images', { items: [], minW: '220px' })] },
  { id: 'athletics', label: 'Athletics marks', group: 'Brand system', icon: '★', status: 'internal', ver: 0, edited: d('2026-11-21'), ...hdr(pcs, 'athletics'),
    blocks: [...fromDesign(sec(pcs, 'athletics'), 'Mascot explorations', '12 sketches'), B('text', 'Direction notes', 'Internal')] },
  { id: 'files', label: 'Files', group: 'Resources', icon: '↓', status: 'published', ver: 5, edited: d('2026-11-24'), ...hdr(pcs, 'files'),
    blocks: fromDesign(sec(pcs, 'files'), 'Brand assets', '14 files') },
];

// ---- Optima (all pages published, as in the portal design) ----
const optNav: [string, string, string, string][] = opt.nav.flatMap((g: Any) => g.items.map(([id, label, ic]: string[]) => [id!, label!, ic!, g.label]));
const optSubs: Record<string, [string, string]> = {
  roadmap: ['Sprint roadmap', 'Sprints'], strategy: ['Product strategy', '3 sections'], prototype: ['Sprint 3 screens', 'Screens'],
  research: ['Usability findings', '3 sections'], files: ['Working files', 'Files'],
};
const optPages: PageSpec[] = optNav.map(([id, label, icon, group]) => {
  if (id === 'overview') return { id, label, group, icon, status: 'published', ver: 3, edited: d('2026-11-26'), blocks: [B('hero', 'Welcome', 'Phase + next steps'), B('activity', 'Recent activity', 'Auto-generated'), B('team', 'Your team', '4 people')] };
  if (id === 'reviews') return { id, label, group, icon, status: 'published', ver: 2, edited: d('2026-11-26'), intro: 'Approve work or request changes. Your feedback goes straight to the Nine Acre team.', blocks: [B('review', 'Sprint 3 review', '2 items')] };
  const [t, s] = optSubs[id] ?? [label, ''];
  return { id, label, group, icon, status: 'published', ver: 2, edited: d('2026-11-20'), ...hdr(opt, id), blocks: fromDesign(sec(opt, id), t, s) };
});

// ---- The other Studio projects (page lists from the Studio design) ----
const simple = (id: string, label: string, group: string, icon: string, status: PageSpec['status'], ver: number, edited: string, blocks: Block[]): PageSpec =>
  ({ id, label, group, icon, status, ver, edited, blocks });
const htazPages = [
  simple('overview', 'Overview', 'Project', '◎', 'published', 3, d('2026-10-02'), [B('hero', 'Welcome', 'Delivered'), B('team', 'Your team', '2 people')]),
  simple('guidelines', 'Brand guidelines', 'Brand system', '¶', 'published', 4, d('2026-10-02'), [B('doc', 'Guidelines', '32 pages', { sections: [] })]),
  simple('files', 'Files', 'Resources', '↓', 'published', 4, d('2026-10-02'), [B('files', 'Final assets', '22 files', { items: [] })]),
];
const zapRoadmap = B('timeline', 'Q1 roadmap', '8 items', { items: [] });
const zapPages = [
  simple('overview', 'Overview', 'Product', '◎', 'published', 5, d('2026-11-12'), [B('hero', 'Product overview', 'Live')]),
  { ...simple('roadmap', 'Roadmap', 'Product', '→', 'changes', 3, ago(3), [{ ...zapRoadmap, sub: '8 items · edited' }]), published: [zapRoadmap] },
  simple('metrics', 'Metrics', 'Product', '⧉', 'internal', 0, ago(26), [B('embed', 'Product analytics', 'Live dashboard')]),
];
const ccPages = [
  simple('overview', 'Overview', 'Project', '◎', 'published', 2, d('2026-11-20'), [B('hero', 'Welcome', 'Discovery'), B('team', 'Your team', '2 people')]),
  simple('reviews', 'Reviews', 'Project', '✓', 'published', 2, d('2026-11-20'), [B('review', 'Naming shortlist', '5 names')]),
  simple('audit', 'Competitive audit', 'Discovery', '¶', 'draft', 0, ago(4), [B('readout', 'Competitive landscape', '9 competitors', { variant: 'none' })]),
];

const pages: Page[] = [
  ...pcsPages.map((s, i) => page('pcs', i, s)),
  ...htazPages.map((s, i) => page('htaz', i, s)),
  ...zapPages.map((s, i) => page('zap', i, s)),
  ...ccPages.map((s, i) => page('cc', i, s)),
  ...optPages.map((s, i) => page('optima', i, s)),
];

const reviewFrom = (projectId: string, pageSlug: string, r: Any, version: number, status: ReviewItem['status'] = 'open', decidedBy?: string): ReviewItem => ({
  id: projectId + '-' + r.id, projectId, pageId: projectId + '-' + pageSlug, version, title: r.title, meta: r.meta, round: r.round,
  preview: { img: r.img ? '/' + r.img.replace('work/optima.png', 'work/optima.webp') : undefined, bg: r.pbg, fit: r.fit, swatches: r.sw },
  status, createdAt: d('2026-11-28'), decidedBy, decidedAt: decidedBy ? ago(24) : undefined,
});
const reviews: ReviewItem[] = [
  reviewFrom('pcs', 'reviews', pcs.reviews[0], 6),
  reviewFrom('pcs', 'color', pcs.reviews[1], 2),
  // pcs.reviews[2] (Athletics wordmark) is left out: Athletics is internal-only in the Studio design.
  reviewFrom('optima', 'reviews', opt.reviews[0], 2),
  reviewFrom('optima', 'reviews', opt.reviews[1], 2),
  reviewFrom('cc', 'reviews', { id: 'n1', title: 'Naming shortlist', meta: 'Naming · 5 names', round: 'Round 1', pbg: '#E3ECE6' }, 2, 'approved', 'dr'),
];

const when = (w: string) => {
  if (w.startsWith('Today')) { const m = /(\d+):(\d+) (AM|PM)/.exec(w); return m ? d(`2026-12-01T${String((+m[1]! % 12) + (m[3] === 'PM' ? 12 : 0)).padStart(2, '0')}:${m[2]}:00`) : ago(1); }
  if (w === 'Yesterday') return ago(24);
  return d(new Date(w + ' 2026 12:00').toISOString().slice(0, 10));
};
const initToId: Record<string, string> = { TH: 'th', MM: 'mm', AR: 'ar', JE: 'je', PS: 'ps', DR: 'dr' };
const activity: Activity[] = [
  ...pcs.activity.map(([i, t, w]: string[], n: number) => ({ id: 'a-pcs' + n, projectId: 'pcs', actorId: initToId[i!]!, text: t!, createdAt: when(w!), audience: 'client' as const })),
  ...opt.activity.map(([i, t, w]: string[], n: number) => ({ id: 'a-opt' + n, projectId: 'optima', actorId: initToId[i!]!, text: t!, createdAt: when(w!), audience: 'client' as const })),
  { id: 'a-cc0', projectId: 'cc', actorId: 'dr', text: 'Dana approved the naming shortlist', createdAt: ago(24), audience: 'client' },
];

const time: TimeEntry[] = [
  ['pcs', '2026-12-01', 2, 'Design', 'color', 'Color audit: matrix and CVD simulation QA'],
  ['pcs', '2026-12-01', 0.5, 'Meetings', '', 'Check-in with Anna'],
  ['pcs', '2026-11-30', 3, 'Design', 'logo', 'Secondary lockups, round 1'],
  ['pcs', '2026-11-28', 1.5, 'Revisions', 'color', 'Palette notes from Anna'],
  ['pcs', '2026-11-26', 1, 'Admin', '', 'Portal setup and access'],
  ['pcs', '2026-11-24', 2.5, 'Strategy', 'story', 'Story & messaging final pass'],
  ['cc', '2026-11-30', 2, 'Discovery', 'audit', 'Competitive landscape research'],
  ['zap', '2026-11-29', 1.5, 'Strategy', 'roadmap', 'Q1 roadmap draft'],
].map(([projectId, date, hours, category, pg, desc], i) => ({
  id: 't' + i, projectId: projectId as string, userId: 'th', date: date as string, hours: hours as number,
  category: category as TimeEntry['category'], pageId: pg ? projectId + '-' + pg : '', desc: desc as string,
}));

// One client organization per client project, from its client members' email domains.
const orgs: ClientOrg[] = projects.filter((p) => p.kind === 'Client').map((p) => ({
  id: p.id + '-org', name: p.name,
  emailDomains: [...new Set(p.members.map((m) => users.find((x) => x.id === m.userId)!).filter((x) => x.kind === 'client').map((x) => x.email.split('@')[1]!))],
}));
for (const o of orgs) projects.find((p) => p.id + '-org' === o.id)!.orgId = o.id;

export function seed(): DB {
  return structuredClone({
    version: 6 as const,
    users, orgs, projects, pages, reviews, time, activity, releases: [], elements: [], studioInvites: [],
    comments: [
      { id: 'n1', projectId: 'pcs', pageId: 'pcs-athletics', authorId: 'th', body: 'Hold athletics until Mike signs off on the core palette.', visibility: 'team' as const, createdAt: d('2026-11-26') },
      { id: 'n2', projectId: 'pcs', pageId: 'pcs-color', authorId: 'js', body: 'Color readout numbers re-checked against the test suite. Good to publish.', visibility: 'team' as const, createdAt: ago(2) },
      // Inline client threads on the published Color page (v2): text, an item, a resolved one, and the whole page.
      { id: 'cm1', projectId: 'pcs', pageId: 'pcs-color', authorId: 'ar', visibility: 'client' as const, createdAt: ago(30), version: 2,
        body: 'Could the readout say which materials these came from? Our board will ask.',
        anchor: { blockId: pcsColorReadout.id, kind: 'text' as const, quote: { exact: 'found in PCS’s current materials', prefix: 'Twelve colors in four families were ', suffix: '. This readout documents each color' } } },
      { id: 'cm1r', projectId: 'pcs', pageId: 'pcs-color', authorId: 'th', visibility: 'client' as const, createdAt: ago(27), threadId: 'cm1',
        body: 'Good call. We’ll list the sources (signage, the athletics kit, the 2024 viewbook) in the next revision.' },
      { id: 'cm2', projectId: 'pcs', pageId: 'pcs-color', authorId: 'mm', visibility: 'client' as const, createdAt: ago(20), version: 2,
        body: 'This one feels closest to what parents already know. Can we see it with the gold a touch warmer?',
        anchor: { blockId: pcsPalette.id, kind: 'item' as const, item: 'Heritage, refined' } },
      { id: 'cm3', projectId: 'pcs', pageId: 'pcs-color', authorId: 'ar', visibility: 'client' as const, createdAt: ago(50), version: 2,
        body: 'Is there a PDF of the swatches for our printer?', resolvedAt: ago(44), resolvedBy: 'th',
        anchor: { blockId: pcsSwatches.id, kind: 'item' as const, item: 'PCS-Palette-R2.ase' } },
      { id: 'cm3r', projectId: 'pcs', pageId: 'pcs-color', authorId: 'th', visibility: 'client' as const, createdAt: ago(44), threadId: 'cm3',
        body: 'Added to the export folder. It ships with the final palette.' },
      { id: 'cm4', projectId: 'pcs', pageId: 'pcs-color', authorId: 'mm', visibility: 'client' as const, createdAt: ago(18), version: 2,
        body: 'Really clear write-up overall. Thank you.' },
    ],
  });
}

/** The brand-language readout content (PCS Brand audit), from the portal design. */
export const languageReadout = C.languageReadout as {
  haven: ReadoutCard[]; prepared: ReadoutCard[]; values: ReadoutCard[]; obs: [string, string][];
};
export interface ReadoutCard {
  name: string; summary: string; from?: string;
  links: { l: string; c: 'b' | 'p' }[];
  groups: { label: string; items: string[] }[];
}
