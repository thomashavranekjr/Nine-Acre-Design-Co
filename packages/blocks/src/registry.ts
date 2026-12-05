import type { z } from 'zod';
import * as core from './core';
import { CUSTOM } from './custom';
import type { BlockDef } from './define';

/** Every block type, keyed by type. Order here is the order of Studio's Add block menu. */
export const BLOCKS = {
  text: core.text, gallery: core.gallery, palette: core.palette, type: core.type, readout: core.readout,
  review: core.review, files: core.files, viewer: core.viewer, timeline: core.timeline, embed: core.embed, video: core.video,
  doc: core.doc, hero: core.hero, activity: core.activity, team: core.team,
  ...CUSTOM,
};

export type BlockType = keyof typeof BLOCKS;
/** A block's props after migrating and validating (defaults filled in). */
export type PropsOf<T extends BlockType> = z.output<(typeof BLOCKS)[T]['schema']>;

/** The stored shape. `v` is the props schema version it was saved at; missing means 1. */
export interface StoredBlock {
  type: string;
  v?: number;
  props: Record<string, unknown>;
}

const defs = BLOCKS as Record<string, BlockDef>;
export const blockDef = (type: string): BlockDef | undefined => defs[type];
export const isBlockType = (type: string): type is BlockType => type in defs;
export const blockLabel = (type: BlockType): string => BLOCKS[type].label;

export type ReadResult<T extends BlockType = BlockType> =
  | { ok: true; type: T; props: PropsOf<T>; migratedFrom?: number }
  | { ok: false; error: string };

/** Migrates a stored block's props to the current version and validates them. Never mutates. */
export function readBlock<T extends BlockType>(b: StoredBlock & { type: T }): ReadResult<T>;
export function readBlock(b: StoredBlock): ReadResult;
export function readBlock(b: StoredBlock): ReadResult {
  return readBlockWith(defs, b);
}

/** readBlock against another registry (tests: fake custom modules and future versions). */
export function readBlockWith(registry: Record<string, BlockDef>, b: StoredBlock): ReadResult {
  const def = registry[b.type];
  if (!def) return { ok: false, error: `Unknown block type “${b.type}”` };
  const from = b.v ?? 1;
  if (from > def.version) return { ok: false, error: `${def.label} v${from} is newer than this app (v${def.version})` };
  let props: unknown = b.props ?? {};
  if (from < def.version) {
    if (!def.migrate) return { ok: false, error: `${def.label} has no migration from v${from}` };
    props = def.migrate(structuredClone(props), from);
  }
  const parsed = def.schema.safeParse(props);
  if (!parsed.success) return { ok: false, error: `${def.label}: ${parsed.error.issues.map((i) => `${i.path.join('.') || 'props'} ${i.message}`).join('; ')}` };
  return { ok: true, type: b.type as BlockType, props: parsed.data as PropsOf<BlockType>, ...(from < def.version ? { migratedFrom: from } : {}) };
}

/** Blocks Studio offers on a project: the core ones plus that project's custom modules. */
export function addableBlocks(projectId: string, registry: Record<string, BlockDef> = defs): BlockDef[] {
  return Object.values(registry).filter((d) => d.blurb && (d.scope === 'core' || d.scope === projectId));
}

/** Props and version for a newly added block. */
export function newBlock(type: BlockType): { v: number; props: Record<string, unknown> } {
  const def = defs[type]!;
  return { v: def.version, props: def.schema.parse({}) as Record<string, unknown> };
}
