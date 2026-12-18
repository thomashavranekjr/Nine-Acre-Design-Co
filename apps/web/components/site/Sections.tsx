// Renders a page's sections. Every section type in @nineacre/site needs a renderer here; the
// Record type makes a missing one a compile error.
import type { ComponentType } from 'react';
import { readSection, type SectionProps, type SectionType, type StoredSection } from '@nineacre/site';
import { BrandHero, CtaSplit, PortalStory, Qualities } from './sections/brand';
import { Feature, Hero, IndexLink, Marquee, Principles, ProductShowcase, SectionHeader } from './sections/home';
import { WhatWeDo } from './sections/WhatWeDo';
import { CaseGallery, CaseStudy, PageTitle, WorkGrid } from './sections/work';

export const RENDERERS: { [T in SectionType]: ComponentType<{ props: SectionProps<T> }> } = {
  hero: Hero, 'what-we-do': WhatWeDo, 'section-header': SectionHeader, 'product-showcase': ProductShowcase,
  feature: Feature, 'index-link': IndexLink, marquee: Marquee, principles: Principles,
  'page-title': PageTitle, 'work-grid': WorkGrid, 'case-study': CaseStudy, 'case-gallery': CaseGallery,
  'brand-hero': BrandHero, qualities: Qualities, 'portal-story': PortalStory, 'cta-split': CtaSplit,
};

export function Sections({ sections }: { sections: StoredSection[] }) {
  return sections.map((s) => {
    const r = readSection(s);
    // A section this build can't read (unknown type, bad props) is left out of the public page.
    if (!r.ok) return null;
    const C = RENDERERS[r.type] as ComponentType<{ props: unknown }>;
    return <div key={r.id} data-section={r.type} style={{ display: 'contents' }}><C props={r.props} /></div>;
  });
}
