// The published site as the database serves it (public.site_live(), migration 20261218…).
import { z } from 'zod';
import { SLUG, settingsSchema, type SiteContent } from './registry';

const stored = z.object({ id: z.string(), type: z.string(), v: z.number().optional(), props: z.record(z.string(), z.unknown()).default({}) });
const liveSchema = z.object({
  n: z.number().int().positive(),
  settings: settingsSchema,
  pages: z.array(z.object({
    id: z.string(),
    slug: z.string().refine((s) => s === '' || SLUG.test(s)),
    title: z.string(),
    description: z.string().default(''),
    sections: z.array(stored),
  })),
});

export interface LiveSite extends SiteContent {
  /** The release number. */
  n: number;
}

/**
 * Reads site_live()'s result. Null before the first publish. Throws if the shape is wrong, so a
 * bad release never replaces a good page. Sections are checked one by one when rendered
 * (readSection), where an unknown or newer one is skipped rather than failing the page.
 */
export function parseLive(json: unknown): LiveSite | null {
  if (json === null) return null;
  return liveSchema.parse(json);
}
