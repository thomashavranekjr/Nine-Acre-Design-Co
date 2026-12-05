// Project templates (Addendum A3): starter pages and blocks copied into a new project. They are
// presets, not types; everything stays editable. Page sets and names follow the demo projects
// in the designs: PCS for Brand, Optima for Product, Zaptitude for Launch.
import type { BlockType } from './registry';

export interface TemplatePage {
  slug: string;
  label: string;
  group: string;
  /** Glyph the designs used; Studio maps it (or the slug) to a Phosphor icon. */
  icon: string;
  visibility?: 'client' | 'internal';
  blocks: { type: BlockType; title: string; sub?: string }[];
}

export interface ProjectTemplate {
  id: string;
  label: string;
  /** Engagement this template is the default for. */
  engagement?: string;
  phases: string[];
  pages: TemplatePage[];
}

const overview = (extra: TemplatePage['blocks'] = []): TemplatePage => ({
  slug: 'overview', label: 'Overview', group: 'Project', icon: '◎',
  blocks: [{ type: 'hero', title: 'Welcome', sub: 'Phase + next steps' }, ...extra, { type: 'team', title: 'Your team', sub: '1 person' }],
});
const activity = { type: 'activity', title: 'Recent activity', sub: 'Auto-generated' } as const;
const reviews: TemplatePage = { slug: 'reviews', label: 'Reviews', group: 'Project', icon: '✓', blocks: [{ type: 'review', title: 'Reviews' }] };
const files = (title: string): TemplatePage => ({ slug: 'files', label: 'Files', group: 'Resources', icon: '↓', blocks: [{ type: 'files', title }] });

export const TEMPLATES: ProjectTemplate[] = [
  {
    id: 'brand', label: 'Brand', engagement: 'Brand Identity & Strategy',
    phases: ['Discover', 'Define', 'Design', 'Deliver'],
    pages: [
      overview([activity]),
      reviews,
      { slug: 'timeline', label: 'Timeline', group: 'Project', icon: '→', blocks: [{ type: 'timeline', title: 'Project timeline' }] },
      { slug: 'audit', label: 'Brand audit', group: 'Brand system', icon: '¶', blocks: [{ type: 'readout', title: 'Brand audit' }] },
      { slug: 'story', label: 'Story & messaging', group: 'Brand system', icon: '“', blocks: [{ type: 'doc', title: 'Brand story' }] },
      { slug: 'color', label: 'Color', group: 'Brand system', icon: '◐', blocks: [{ type: 'palette', title: 'Color' }] },
      { slug: 'type', label: 'Typography', group: 'Brand system', icon: 'Aa', blocks: [{ type: 'type', title: 'Typography' }] },
      { slug: 'logo', label: 'Logo suite', group: 'Brand system', icon: '◆', blocks: [{ type: 'gallery', title: 'Logo suite' }] },
      files('Brand assets'),
    ],
  },
  {
    id: 'product', label: 'Product', engagement: 'Internal Product Development',
    phases: ['Shape', 'Prove', 'Design', 'Build'],
    pages: [
      overview([activity]),
      reviews,
      { slug: 'roadmap', label: 'Roadmap', group: 'Project', icon: '→', blocks: [{ type: 'timeline', title: 'Roadmap' }] },
      { slug: 'strategy', label: 'Product strategy', group: 'Product', icon: '¶', blocks: [{ type: 'doc', title: 'Product strategy' }] },
      { slug: 'prototype', label: 'Prototype', group: 'Product', icon: '▦', blocks: [{ type: 'gallery', title: 'Prototype' }] },
      { slug: 'research', label: 'Usability findings', group: 'Product', icon: '◉', blocks: [{ type: 'doc', title: 'Usability findings' }] },
      files('Working files'),
    ],
  },
  {
    id: 'launch', label: 'Launch', engagement: 'New Product Introduction',
    phases: ['Discover', 'Define', 'Design', 'Deliver'],
    pages: [
      overview(),
      reviews,
      { slug: 'roadmap', label: 'Roadmap', group: 'Project', icon: '→', blocks: [{ type: 'timeline', title: 'Roadmap' }] },
      { slug: 'metrics', label: 'Metrics', group: 'Product', icon: '⧉', visibility: 'internal', blocks: [{ type: 'embed', title: 'Product analytics' }] },
      files('Files'),
    ],
  },
  { id: 'blank', label: 'Overview only', phases: ['Discover', 'Define', 'Design', 'Deliver'], pages: [overview()] },
];

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id);
/** The template a new project with this engagement starts from. */
export const templateFor = (engagement: string): ProjectTemplate =>
  TEMPLATES.find((t) => t.engagement === engagement) ?? TEMPLATES.find((t) => t.id === 'blank')!;
