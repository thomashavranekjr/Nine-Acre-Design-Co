import { describe, expect, it } from 'vitest';
import { TEMPLATES, readBlock } from '@nineacre/blocks';
import { createProject } from './mutations';
import { seed, SEED_NOW } from './seed';

// The portal renders every block through readBlock, so stored content must pass its schema.
describe('stored blocks match the block registry', () => {
  it('every seed draft and published version reads', () => {
    const db = seed();
    const bad = db.pages.flatMap((p) => [...p.draft.blocks, ...p.versions.flatMap((v) => v.blocks)])
      .map((b) => ({ id: b.id, r: readBlock(b) })).filter((x) => !x.r.ok);
    expect(bad).toEqual([]);
  });

  it('every template’s starter pages read', () => {
    for (const t of TEMPLATES) {
      const { db, projectId } = createProject(seed(), { id: 'acme', name: 'Acme', short: '', engagement: '', template: t.id, accent: '#44799A', org: null }, 'th', SEED_NOW);
      for (const p of db.pages.filter((x) => x.projectId === projectId)) for (const b of p.draft.blocks) expect(readBlock(b).ok).toBe(true);
    }
  });
});
