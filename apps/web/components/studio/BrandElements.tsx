'use client';
// Studio → "Brand": the project's brand elements (Addendum A5). Not in the designs yet: built
// from the Access modal's parts. Colors only for now; other kinds come when there's a design.
// proposed → attach to an open review → client approves → confirm here → in the token files.
import { useState } from 'react';
import { DownloadSimple, Trash } from '@phosphor-icons/react';
import {
  addElementBlock, attachElements, confirmElements, deleteElement, designTokens, proposeElement,
  type BrandElement, type DB, type ElementStatus, type Page, type Project, type User,
} from '@nineacre/db';
import { colors } from '@nineacre/ui';
import { Eyebrow, Modal, cx, field } from '@/components/ui';
import { downloadText } from '@/lib/download';
import * as ops from '@/lib/ops';
import { act, now } from '@/lib/store';
import { when } from '@/lib/format';

const GROUPS: [ElementStatus, string][] = [
  ['proposed', 'Proposed'], ['in_review', 'In review'], ['approved', 'Approved · ready to confirm'], ['confirmed', 'Confirmed'], ['superseded', 'Replaced'],
];

export function BrandElementsModal({ db, user, project, page, onClose }: { db: DB; user: User; project: Project; page: Page; onClose: () => void }) {
  const [name, setName] = useState('');
  const [hex, setHex] = useState<string>(colors.primary.DEFAULT);
  const [role, setRole] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const openReviews = db.reviews.filter((r) => r.projectId === project.id && r.status === 'open');
  const [review, setReview] = useState(openReviews[0]?.id ?? '');
  const els = db.elements.filter((e) => e.projectId === project.id && e.kind === 'color');
  const picked = els.filter((e) => sel.includes(e.id));
  const all = (s: ElementStatus) => picked.length > 0 && picked.every((e) => e.status === s);
  const byId = (id?: string) => els.find((e) => e.id === id);
  const done = () => setSel([]);

  const propose = () => {
    if (act((d) => proposeElement(d, { projectId: project.id, kind: 'color', name, value: role.trim() ? { hex, role: role.trim() } : { hex } }, user.id, now()).db,
      `${name.trim()} proposed`, ops.proposeElements)) { setName(''); setRole(''); }
  };
  const tokens = designTokens(db.elements, project.id);
  const confirmedCount = els.filter((e) => e.status === 'confirmed').length;

  return (
    <Modal label="Brand elements" onClose={onClose}>
      <div className="flex flex-col gap-1.5"><Eyebrow>Brand · {project.short}</Eyebrow><span className="font-display-72 text-[30px] leading-[1.1] tracking-[-.02em]">Brand elements.</span></div>
      <div className="flex flex-wrap gap-2">
        <input type="color" value={hex} onChange={(e) => setHex(e.target.value.toUpperCase())} aria-label="Color" className="h-[42px] w-12 shrink-0 cursor-pointer rounded-xl bg-surface p-1" />
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Color name" className={cx(field, 'min-w-[140px] flex-1 rounded-xl px-3.5 py-[11px]')} />
        <input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Role" className={cx(field, 'min-w-[100px] flex-1 rounded-xl px-3.5 py-[11px] sm:max-w-[140px]')} />
        <button type="button" onClick={propose} disabled={!name.trim()} className="rounded-xl bg-ink px-[18px] py-[11px] text-[13.5px] font-medium text-white disabled:opacity-40">Propose</button>
      </div>

      {GROUPS.map(([status, label]) => {
        const list = els.filter((e) => e.status === status);
        if (!list.length) return null;
        return (
          <div key={status} className="flex flex-col gap-0.5">
            <span className="pb-1.5 text-[13.5px] font-semibold">{label}</span>
            {list.map((e) => <Row key={e.id} e={e} on={sel.includes(e.id)} toggle={status === 'superseded' ? undefined : () => setSel((s) => (s.includes(e.id) ? s.filter((x) => x !== e.id) : [...s, e.id]))}
              note={status === 'in_review' || status === 'approved' ? db.reviews.find((r) => r.id === e.reviewId)?.title
                : status === 'confirmed' ? [e.confirmedAt && when(e.confirmedAt), byId(e.supersedes) && `replaces ${byId(e.supersedes)!.value.hex}`].filter(Boolean).join(' · ')
                : undefined}
              remove={status === 'proposed' ? () => act((d) => deleteElement(d, e.id, user.id), `${e.name} deleted`, ops.deleteElement(e.id)) : undefined} />)}
          </div>
        );
      })}
      {!els.length && <span className="text-[13px] text-fg-muted">No brand elements yet.</span>}

      {picked.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-wash px-3.5 py-3">
          {all('proposed') && openReviews.length > 0 && (
            <>
              <select value={review} onChange={(e) => setReview(e.target.value)} aria-label="Review" className={cx(field, 'w-full min-w-0 rounded-xl bg-white sm:w-auto sm:max-w-[260px]')}>
                {openReviews.map((r) => <option key={r.id} value={r.id}>{r.title} · {r.meta}</option>)}
              </select>
              <button type="button" onClick={() => { if (act((d) => attachElements(d, review, sel, user.id), 'Attached for approval', ops.attachElements(review, sel))) done(); }}
                className="rounded-pill bg-ink px-4 py-[9px] text-[12.5px] font-medium text-white">Attach to review</button>
            </>
          )}
          {all('approved') && (
            <button type="button" onClick={() => { if (act((d) => confirmElements(d, sel, user.id, now()), `${plural(sel.length)} confirmed`, ops.confirmElements(sel))) done(); }}
              className="rounded-pill bg-ink px-4 py-[9px] text-[12.5px] font-medium text-white">Confirm</button>
          )}
          <button type="button" onClick={() => { if (act((d) => addElementBlock(d, page.id, sel, user.id, now()), `Palette added to ${page.label}`, ops.saveDraft(page.id))) done(); }}
            className="rounded-pill bg-white px-4 py-[9px] text-[12.5px] font-medium shadow-chip">Add palette to {page.label}</button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          {confirmedCount > 0 && (['json', 'css'] as const).map((f) => (
            <button key={f} type="button" onClick={() => downloadText(`${project.id}-tokens.${f}`, tokens[f], f === 'json' ? 'application/json' : 'text/css')}
              className="flex items-center gap-1.5 rounded-[9px] bg-white px-3 py-[7px] text-xs font-medium shadow-[0_0_0_1px_rgba(34,49,61,.1)]"><DownloadSimple size={14} />Tokens · {f.toUpperCase()}</button>
          ))}
        </div>
        <button type="button" onClick={onClose} className="rounded-pill bg-wash-2 px-[18px] py-[11px] text-[13.5px] font-medium">Done</button>
      </div>
    </Modal>
  );
}

const plural = (n: number) => (n === 1 ? '1 color' : `${n} colors`);

function Row({ e, on, toggle, note, remove }: { e: BrandElement; on: boolean; toggle?: () => void; note?: string; remove?: () => void }) {
  const hex = String(e.value.hex);
  return (
    <div className="flex items-center gap-3 border-t border-line-soft py-2.5">
      {toggle ? <input type="checkbox" checked={on} onChange={toggle} aria-label={`Select ${e.name}`} className="size-4 accent-primary" /> : <span className="size-4" />}
      <span className="size-8 shrink-0 rounded-lg shadow-[inset_0_0_0_1px_rgba(34,49,61,.08)]" style={{ background: hex }} />
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className={cx('text-[13.5px] font-medium', e.status === 'superseded' && 'text-fg-muted line-through')}>{e.name}</span>
        <span className="truncate text-xs tabular-nums text-fg-subtle">{[hex, e.value.role as string | undefined, note].filter(Boolean).join(' · ')}</span>
      </span>
      {remove && <button type="button" onClick={remove} aria-label={`Delete ${e.name}`} className="rounded-lg p-1.5 text-fg-subtle hover:bg-wash hover:text-[#B3402E]"><Trash size={14} /></button>}
    </div>
  );
}
