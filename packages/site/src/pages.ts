import type { SiteContent, SitePage } from './registry';

/** The page at a path ('' or '/' is home). */
export const pageBySlug = (content: SiteContent, slug: string): SitePage | undefined =>
  content.pages.find((p) => p.slug === slug.replace(/^\/+|\/+$/g, ''));

/** A page's URL path. */
export const pagePath = (p: Pick<SitePage, 'slug'>) => '/' + p.slug;
