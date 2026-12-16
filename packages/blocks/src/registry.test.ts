import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { BLOCKS, addableBlocks, defineBlock, newBlock, readBlock, readBlockWith, type BlockDef } from './index';

describe('block registry', () => {
  it('keys every definition by its own type', () => {
    for (const [k, d] of Object.entries(BLOCKS)) expect(d.type).toBe(k);
  });

  it('gives new blocks valid defaults at the current version', () => {
    for (const t of Object.keys(BLOCKS) as (keyof typeof BLOCKS)[]) {
      const n = newBlock(t);
      expect(n.v).toBe(BLOCKS[t].version);
      expect(readBlock({ type: t, ...n }).ok).toBe(true);
    }
    expect(newBlock('gallery').props).toEqual({ items: [], minW: '240px' });
  });

  it('reads old blocks saved without a version, filling defaults', () => {
    const r = readBlock({ type: 'timeline', props: {} });
    expect(r).toEqual({ ok: true, type: 'timeline', props: { items: [] } });
  });

  it('refuses props that don’t match, unknown types and versions newer than the app', () => {
    expect(readBlock({ type: 'palette', props: { items: [['Navy', 'navy', 'Primary']] } }).ok).toBe(false);
    expect(readBlock({ type: 'timeline', props: { items: [['a', 'b', 'c', 7]] } }).ok).toBe(false);
    expect(readBlock({ type: 'nope', props: {} })).toEqual({ ok: false, error: 'Unknown block type “nope”' });
    expect(readBlock({ type: 'text', v: 2, props: {} }).ok).toBe(false);
  });

  it('migrates older props on read without touching the stored block', () => {
    // v1 stored a single string; v2 stores a list of paragraphs.
    const quote = defineBlock({
      type: 'quote', label: 'Quote', scope: 'core', version: 2,
      schema: z.object({ lines: z.array(z.string()) }),
      migrate: (p, from) => (from === 1 ? { lines: [(p as { body: string }).body] } : p),
    });
    const stored = { type: 'quote', props: { body: 'Hello' } };
    expect(readBlockWith({ quote }, stored)).toEqual({ ok: true, type: 'quote', props: { lines: ['Hello'] }, migratedFrom: 1 });
    expect(stored.props).toEqual({ body: 'Hello' });
    expect(readBlockWith({ quote: { ...quote, migrate: undefined } }, stored).ok).toBe(false);
  });

  it('reads v1 File viewers as they are, and takes PNGs from v2', () => {
    const file = { path: 'pcs/p/f1/deck.pdf', name: 'deck.pdf', type: 'application/pdf', size: 1 };
    expect(readBlock({ type: 'viewer', v: 1, props: { file } })).toEqual({ ok: true, type: 'viewer', props: { file }, migratedFrom: 1 });
    const png = { ...file, path: 'pcs/p/f2/mark.png', name: 'mark.png', type: 'image/png' };
    expect(readBlock({ type: 'viewer', v: 2, props: { file: png } }).ok).toBe(true);
    expect(readBlock({ type: 'viewer', v: 2, props: { file: { ...png, type: 'image/jpeg' } } }).ok).toBe(false);
  });

  it('offers custom modules only on their own project', () => {
    const scoreboard: BlockDef = defineBlock({ type: 'scoreboard', label: 'Scoreboard', blurb: 'Live scores', scope: 'pcs', version: 1, schema: z.object({}) });
    const reg = { ...(BLOCKS as Record<string, BlockDef>), scoreboard };
    expect(addableBlocks('pcs', reg).map((d) => d.type)).toContain('scoreboard');
    expect(addableBlocks('optima', reg).map((d) => d.type)).not.toContain('scoreboard');
  });

  it('keeps the Add block menu as it was', () => {
    expect(addableBlocks('any').map((d) => [d.type, d.blurb])).toEqual([
      ['text', 'Rich text'], ['gallery', 'Images & mockups'], ['palette', 'Color swatches'], ['type', 'Fonts & scale'], ['readout', 'Long-form audit'],
      ['review', 'Ask for approval'], ['files', 'Downloads'], ['viewer', 'PDF, web page or PNG, inline'], ['timeline', 'Milestones'], ['embed', 'Figma, Loom, live data'], ['video', 'Walkthroughs'],
    ]);
  });
});

import { TEMPLATES, templateFor } from './templates';
describe('project templates', () => {
  it('use registered block types, unique slugs, and start with Overview', () => {
    for (const t of TEMPLATES) {
      expect(t.pages[0]!.slug).toBe('overview');
      expect(new Set(t.pages.map((p) => p.slug)).size).toBe(t.pages.length);
      for (const p of t.pages) {
        expect(p.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
        for (const b of p.blocks) expect(Object.keys(BLOCKS)).toContain(b.type);
      }
    }
  });
  it('default by engagement, falling back to Overview only', () => {
    expect(templateFor('Brand Identity & Strategy').id).toBe('brand');
    expect(templateFor('Internal Product Development').phases).toEqual(['Shape', 'Prove', 'Design', 'Build']);
    expect(templateFor('Something new').id).toBe('blank');
  });
});
