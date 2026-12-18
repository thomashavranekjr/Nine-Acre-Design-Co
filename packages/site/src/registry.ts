import { z } from 'zod';
import type { SectionDef } from './define';
import * as S from './sections';

/** Every section type, keyed by type. Order here is the order of the editor's Add section menu. */
export const SECTIONS = {
  hero: S.hero, 'what-we-do': S.whatWeDo, 'section-header': S.sectionHeader, 'product-showcase': S.productShowcase,
  feature: S.feature, 'index-link': S.indexLink, marquee: S.marquee, principles: S.principles,
  'page-title': S.pageTitle, 'work-grid': S.workGrid, 'case-study': S.caseStudy, 'case-gallery': S.caseGallery,
  'brand-hero': S.brandHero, qualities: S.qualities, 'portal-story': S.portalStory, 'cta-split': S.ctaSplit,
};

export type SectionType = keyof typeof SECTIONS;
export type SectionProps<T extends SectionType> = z.output<(typeof SECTIONS)[T]['schema']>;

/** The stored shape. `v` is the props version it was saved at; missing means 1. */
export interface StoredSection {
  id: string;
  type: string;
  v?: number;
  props: Record<string, unknown>;
}

const defs = SECTIONS as Record<string, SectionDef>;
export const sectionDef = (type: string): SectionDef | undefined => defs[type];
export const isSectionType = (type: string): type is SectionType => type in defs;

export type ReadSection =
  | { [T in SectionType]: { ok: true; id: string; type: T; props: SectionProps<T>; migratedFrom?: number } }[SectionType]
  | { ok: false; id: string; error: string };

/** Migrates a stored section to the current version and validates it. Never mutates. */
export function readSection(s: StoredSection, registry: Record<string, SectionDef> = defs): ReadSection {
  const def = registry[s.type];
  if (!def) return { ok: false, id: s.id, error: `Unknown section type “${s.type}”` };
  const from = s.v ?? 1;
  if (from > def.version) return { ok: false, id: s.id, error: `${def.label} v${from} is newer than this app (v${def.version})` };
  let props: unknown = s.props ?? {};
  if (from < def.version) {
    if (!def.migrate) return { ok: false, id: s.id, error: `${def.label} has no migration from v${from}` };
    props = def.migrate(structuredClone(props), from);
  }
  const parsed = def.schema.safeParse(props);
  if (!parsed.success) {
    return { ok: false, id: s.id, error: `${def.label}: ${parsed.error.issues.map((i) => `${i.path.join('.') || 'props'} ${i.message}`).join('; ')}` };
  }
  return { ok: true, id: s.id, type: s.type, props: parsed.data, ...(from < def.version ? { migratedFrom: from } : {}) } as ReadSection;
}

/** Props and version for a newly added section. */
export function newSection(type: SectionType, id: string): StoredSection {
  const def = defs[type]!;
  return { id, type, v: def.version, props: def.schema.parse({}) as Record<string, unknown> };
}

// Site-wide settings: the parts every page shares (header, contact band, footer).
const link = S.link;
export const settingsSchema = z.object({
  name: z.string().default(''),
  description: z.string().default(''),
  login: link.default({ label: '', href: '' }),
  contact: z.object({ title: z.string().default(''), body: z.string().default(''), email: z.string().default('') }).default({ title: '', body: '', email: '' }),
  footer: z.object({
    /** Column items without an href render as plain text; \n breaks a line. */
    columns: z.array(z.object({ title: z.string(), items: z.array(z.object({ label: z.string(), href: z.string().default('') })) })).default([]),
    wordmark: z.string().default(''),
    copyright: z.string().default(''),
    legal: z.array(link).default([]),
    tagline: z.string().default(''),
  }).default({ columns: [], wordmark: '', copyright: '', legal: [], tagline: '' }),
});
export type SiteSettings = z.output<typeof settingsSchema>;

/** A page: its path (no leading slash; '' is home), title for the tab and sections in order. */
export interface SitePage {
  slug: string;
  title: string;
  description?: string;
  sections: StoredSection[];
}

export interface SiteContent {
  settings: SiteSettings;
  pages: SitePage[];
}

export const SLUG = /^(?:[a-z0-9]+(?:-[a-z0-9]+)*)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/;
