// Where the public site's content comes from. For now the seed in @nineacre/site (the v7
// prototype's content); the site editor will publish versions to the database and this
// becomes the read of the latest published version.
import { SEED, pageBySlug, type SiteContent } from '@nineacre/site';

export async function siteContent(): Promise<SiteContent> {
  return SEED;
}

export async function sitePage(slug: string) {
  const content = await siteContent();
  return { settings: content.settings, page: pageBySlug(content, slug) };
}
