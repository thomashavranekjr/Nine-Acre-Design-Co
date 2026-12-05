import { describe, expect, it } from 'vitest';
import { readBlock } from '@nineacre/blocks';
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

  it('a new project’s starter page reads', () => {
    const { db, projectId } = createProject(seed(), { id: 'acme', name: 'Acme', short: '', engagement: 'Brand Identity & Strategy', accent: '#44799A', org: null }, 'th', SEED_NOW);
    for (const b of db.pages.find((p) => p.projectId === projectId)!.draft.blocks) expect(readBlock(b).ok).toBe(true);
  });
});
