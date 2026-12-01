// Page status is derived, never stored (spec §4).
import type { Block, Page, Version } from './types';

export type PageStatus = 'published' | 'changes' | 'draft' | 'internal';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export const latestVersion = (p: Page): Version | undefined => p.versions[p.versions.length - 1];

export function pageStatus(p: Page): PageStatus {
  if (p.visibility === 'internal') return 'internal';
  const v = latestVersion(p);
  if (!v) return 'draft';
  return same(v.blocks, p.draft.blocks) ? 'published' : 'changes';
}

/** Client-visible pages whose Draft differs from the latest Version (what "Publish (n)" lists). */
export const needsPublish = (p: Page) => {
  const s = pageStatus(p);
  return s === 'changes' || s === 'draft';
};

/** How a draft block differs from what the client currently sees. */
export function blockChange(p: Page, b: Block): 'new' | 'edited' | null {
  const v = latestVersion(p);
  if (!v) return null;
  const old = v.blocks.find((x) => x.id === b.id);
  if (!old) return 'new';
  return same(old, b) ? null : 'edited';
}

/** One line for the publish modal: "2 blocks edited since v2", "First publish". */
export function changeSummary(p: Page): string {
  const v = latestVersion(p);
  if (!v) return 'First publish';
  const changes = p.draft.blocks.map((b) => blockChange(p, b));
  const added = changes.filter((c) => c === 'new').length;
  const edited = changes.filter((c) => c === 'edited').length;
  const removed = v.blocks.filter((b) => !p.draft.blocks.some((d) => d.id === b.id)).length;
  const parts = [
    edited && `${edited} block${edited === 1 ? '' : 's'} edited`,
    added && `${added} new block${added === 1 ? '' : 's'}`,
    removed && `${removed} removed`,
  ].filter(Boolean);
  return (parts.length ? parts.join(', ') : 'Changes') + ` since v${v.n}`;
}
