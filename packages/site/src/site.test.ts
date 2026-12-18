import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { SEED } from './content';
import { parseLive } from './live';
import { defineSection } from './define';
import { SECTIONS, SLUG, newSection, readSection, settingsSchema, type SectionProps } from './registry';

const design = fileURLToPath(new URL('../../../design', import.meta.url));
const read = (type: string) => SEED.pages.flatMap((p) => p.sections).filter((s) => s.type === type).map((s) => readSection(s));

describe('section registry', () => {
  it('keys every definition by its own type', () => {
    for (const [k, d] of Object.entries(SECTIONS)) expect(d.type).toBe(k);
  });

  it('makes a valid empty section of every type', () => {
    for (const t of Object.keys(SECTIONS) as (keyof typeof SECTIONS)[]) expect(readSection(newSection(t, 'x')).ok).toBe(true);
  });

  it('migrates older props on read and refuses newer ones', () => {
    const v2 = defineSection({
      type: 'marquee', label: 'Marquee', blurb: '', version: 2,
      schema: z.object({ items: z.array(z.string()) }),
      migrate: (p, from) => (from === 1 ? { items: (p as { words: string[] }).words } : p),
    });
    const reg = { marquee: v2 };
    const r = readSection({ id: 'm', type: 'marquee', v: 1, props: { words: ['A'] } }, reg);
    expect(r).toMatchObject({ ok: true, props: { items: ['A'] }, migratedFrom: 1 });
    expect(readSection({ id: 'm', type: 'marquee', v: 3, props: {} }, reg).ok).toBe(false);
    expect(readSection({ id: 'm', type: 'nope', props: {} }).ok).toBe(false);
  });
});

describe('seed content', () => {
  it('validates against the current section schemas', () => {
    for (const p of SEED.pages) for (const s of p.sections) expect(readSection(s), `${p.slug || 'home'} ${s.id}`).toMatchObject({ ok: true });
    expect(settingsSchema.safeParse(SEED.settings).success).toBe(true);
  });

  it('has unique, well-formed slugs and section ids', () => {
    const slugs = SEED.pages.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s === '' || SLUG.test(s), s).toBe(true);
    const ids = SEED.pages.flatMap((p) => p.sections.map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('links only to pages that exist', () => {
    const paths = new Set(SEED.pages.map((p) => '/' + p.slug));
    const hrefs = JSON.stringify(SEED).match(/"href":"(\/[^"#]*)/g)?.map((h) => h.slice(8)) ?? [];
    const internal = hrefs.filter((h) => !/^\/(login|privacy|terms)$/.test(h));
    for (const h of internal) expect(paths.has(h), h).toBe(true);
  });

  it('points at images that exist in design/assets', () => {
    const srcs = JSON.stringify(SEED).match(/"src":"\/assets\/[^"]+"/g)?.map((s) => s.slice(7, -1)) ?? [];
    expect(srcs.length).toBeGreaterThan(30);
    for (const s of srcs) expect(existsSync(join(design, s)), s).toBe(true);
  });

  it('keeps the cube consistent: engagements and connections name real services', () => {
    const [r] = read('what-we-do');
    if (!r?.ok) throw new Error('no what-we-do section');
    const p = r.props as SectionProps<'what-we-do'>;
    const ids = new Set(p.services.map((s) => s.id));
    for (const e of p.engagements) for (const id of e.services) expect(ids.has(id), id).toBe(true);
    for (const [a, b] of p.connections) expect(ids.has(a) && ids.has(b), `${a}–${b}`).toBe(true);
  });

  it('keeps showcase chapters pointing at screens that exist', () => {
    for (const r of read('product-showcase')) {
      if (!r.ok) throw new Error('bad showcase');
      const p = r.props as SectionProps<'product-showcase'>;
      for (const c of p.chapters) {
        expect(c.desktop).toBeLessThan(p.desktop.length);
        expect(c.phone).toBeLessThan(p.phone.length);
      }
    }
  });
});

describe('the live site from the database', () => {
  const release = { n: 3, settings: SEED.settings, pages: SEED.pages.map((p, i) => ({ id: `p${i}`, ...p, description: p.description ?? '' })) };

  it('reads a release, filling settings defaults; null before the first publish', () => {
    expect(parseLive(null)).toBeNull();
    const live = parseLive(JSON.parse(JSON.stringify(release)))!;
    expect(live.n).toBe(3);
    expect(live.pages.map((p) => p.slug)).toEqual(SEED.pages.map((p) => p.slug));
    expect(parseLive({ ...release, settings: {} })!.settings.footer.columns).toEqual([]);
  });

  it('refuses a malformed release instead of serving it', () => {
    expect(() => parseLive({})).toThrow();
    expect(() => parseLive({ ...release, pages: [{ ...release.pages[0], slug: '/Bad' }] })).toThrow();
    expect(() => parseLive({ ...release, pages: [{ ...release.pages[0], sections: [{ type: 'hero' }] }] })).toThrow();
  });

  it('keeps an unknown section type for the renderer to skip', () => {
    const live = parseLive({ ...release, pages: [{ ...release.pages[0], sections: [{ id: 'x', type: 'from-the-future', props: {} }] }] })!;
    expect(readSection(live.pages[0]!.sections[0]!).ok).toBe(false);
  });
});
