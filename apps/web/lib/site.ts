// Where the public site's content comes from: the latest release published in the site editor,
// read through public.site_live() (migration 20261218…), the only site read open to visitors.
//
// Cached in Next's data cache under the `site` tag: pages are static and refresh when the site is
// published (app/api/site/revalidate) or, as a backstop, every REVALIDATE seconds. Without
// Supabase configured, or before the first publish, the seed in @nineacre/site is the content.
// A failed or malformed read throws, so Next keeps serving the last good page.
import { SEED, pageBySlug, parseLive, type SiteContent } from '@nineacre/site';
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from './supabase/config';

export const SITE_TAG = 'site';
export const REVALIDATE = 300;

export async function siteContent(): Promise<SiteContent> {
  if (!supabaseConfigured) return SEED;
  // A stable function, so PostgREST serves it over GET, which Next can cache.
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/site_live`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    next: { tags: [SITE_TAG], revalidate: REVALIDATE },
  });
  if (!res.ok) throw new Error(`site_live failed: ${res.status} ${await res.text()}`);
  return parseLive(await res.json()) ?? SEED;
}

export async function sitePage(slug: string) {
  const content = await siteContent();
  return { settings: content.settings, page: pageBySlug(content, slug) };
}
