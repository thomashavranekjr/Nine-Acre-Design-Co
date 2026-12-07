'use client';
// Inline comments on a published portal page. Clients (and the studio, from Client preview)
// select text, or switch to comment mode (C) and click a swatch, image, file or block; on
// images the click drops a pin. Threads live in a rail on the right (a drawer on narrower
// screens, a sheet on phones). Text highlights use the CSS Custom Highlight API, so the page's
// DOM is never rewrapped; pins and item markers sit in an overlay above the content.
// Anchors are re-found on every render; ones a newer Version no longer has are listed as such.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowCounterClockwise, ChatCircle, ChatCircleText, Check, CursorClick, MapPin, Trash, X,
} from '@phosphor-icons/react';
import {
  addComment, clientComments, deleteComment, setThreadResolved, userById,
  type ClientPage, type Comment, type CommentAnchor, type DB, type User,
} from '@nineacre/db';
import { Avatar, Segmented, cx } from '@/components/ui';
import { describeSelection, findQuote } from '@/lib/anchor';
import { when } from '@/lib/format';
import * as ops from '@/lib/ops';
import { act, now } from '@/lib/store';

export type CommentLayout = 'rail' | 'drawer' | 'sheet';

interface Thread { root: Comment; replies: Comment[] }
interface Geo { top: number; found: boolean; box?: { x: number; y: number; w: number; h: number }; pin?: { x: number; y: number } }
interface Draft { anchor?: CommentAnchor; label: string }

const esc = (s: string) => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(s) : s.replace(/"/g, '\\"'));
const blockEl = (surface: Element, id: string) => surface.querySelector(`[data-block="${esc(id)}"]`);
const boxOf = (el: Element) => (el.firstElementChild && getComputedStyle(el).display === 'contents' ? el.firstElementChild : el);
const highlights = () => (typeof CSS !== 'undefined' && 'highlights' in CSS ? (CSS as unknown as { highlights: Map<string, unknown> }).highlights : null);
const HL = typeof window !== 'undefined' ? (window as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight : undefined;

/** What a thread is attached to, in words. */
function labelOf(a: CommentAnchor | undefined, surface: Element | null): string {
  if (!a) return 'This page';
  if (a.kind === 'text') return a.quote.exact;
  if (a.kind === 'item' || a.kind === 'pin') return a.item;
  return (surface && blockEl(surface, a.blockId)?.getAttribute('data-block-title')) || 'A section';
}

/** The anchor under a click in comment mode: a pin on an image, else an item, else its block. */
function anchorAt(target: Element, x: number, y: number, surface: Element): Draft | null {
  const block = target.closest('[data-block]');
  if (!block || !surface.contains(block)) return { label: 'This page' };
  const blockId = block.getAttribute('data-block')!;
  const pinEl = target.closest('[data-comment-pin]');
  if (pinEl && block.contains(pinEl)) {
    const r = pinEl.getBoundingClientRect(), item = pinEl.getAttribute('data-comment-pin')!;
    const px = Math.min(1, Math.max(0, (x - r.left) / r.width)), py = Math.min(1, Math.max(0, (y - r.top) / r.height));
    return { anchor: { blockId, kind: 'pin', item, x: Math.round(px * 1000) / 1000, y: Math.round(py * 1000) / 1000 }, label: item };
  }
  const itemEl = target.closest('[data-comment-item]');
  if (itemEl && block.contains(itemEl)) {
    const item = itemEl.getAttribute('data-comment-item')!;
    return { anchor: { blockId, kind: 'item', item }, label: item };
  }
  return { anchor: { blockId, kind: 'block' }, label: block.getAttribute('data-block-title') || 'This section' };
}

export function CommentSurface({ db, viewer, actor, page, projectId, layout, initialThread, children }: {
  db: DB; viewer: User; actor: User; page: ClientPage; projectId: string; layout: CommentLayout; initialThread?: string; children: ReactNode;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const ranges = useRef(new Map<string, Range>());
  const [mode, setMode] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftRange, setDraftRange] = useState<Range | null>(null);
  const [active, setActive] = useState<string | null>(initialThread ?? null);
  const [filter, setFilter] = useState<'open' | 'resolved'>('open');
  const [open, setOpen] = useState(layout === 'rail' || !!initialThread);
  const [geo, setGeo] = useState<Record<string, Geo>>({});
  const [hover, setHover] = useState<Geo['box'] | null>(null);
  const [selBtn, setSelBtn] = useState<{ x: number; y: number; draft: Draft; range: Range } | null>(null);
  const [tick, setTick] = useState(0);

  const all = useMemo(() => clientComments(db, viewer, projectId, page.id), [db, viewer, projectId, page.id]);
  const threads: Thread[] = useMemo(() => all.filter((c) => !c.threadId).map((root) => ({
    root, replies: all.filter((c) => c.threadId === root.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  })), [all]);
  const openCount = threads.filter((t) => !t.root.resolvedAt).length;
  const shown = threads.filter((t) => (filter === 'open' ? !t.root.resolvedAt : !!t.root.resolvedAt));

  // ---- Locate every anchor, paint text highlights ------------------------------------------
  const measure = useCallback(() => {
    const s = surface.current;
    if (!s) return;
    const base = s.getBoundingClientRect();
    const rel = (r: DOMRect) => ({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height });
    const next: Record<string, Geo> = {};
    ranges.current.clear();
    for (const { root } of threads) {
      const a = root.anchor;
      if (!a) { next[root.id] = { top: Infinity, found: true }; continue; }
      const block = blockEl(s, a.blockId);
      if (!block) { next[root.id] = { top: Infinity, found: false }; continue; }
      if (a.kind === 'text') {
        const r = findQuote(block, a);
        if (!r) { next[root.id] = { top: Infinity, found: false }; continue; }
        ranges.current.set(root.id, r);
        const b = rel(r.getBoundingClientRect());
        next[root.id] = { top: b.y, found: true, box: b };
      } else if (a.kind === 'pin') {
        const el = block.querySelector(`[data-comment-pin="${esc(a.item)}"]`);
        if (!el) { next[root.id] = { top: Infinity, found: false }; continue; }
        const b = rel(el.getBoundingClientRect());
        next[root.id] = { top: b.y + b.h * a.y, found: true, box: b, pin: { x: b.x + b.w * a.x, y: b.y + b.h * a.y } };
      } else {
        const el = a.kind === 'item' ? block.querySelector(`[data-comment-item="${esc(a.item)}"]`) : boxOf(block);
        if (!el) { next[root.id] = { top: Infinity, found: false }; continue; }
        const b = rel(el.getBoundingClientRect());
        next[root.id] = { top: b.y, found: true, box: b };
      }
    }
    setGeo(next);
    const hl = highlights();
    if (hl && HL) {
      const rest: Range[] = [], hot: Range[] = [];
      for (const { root } of threads) {
        const r = ranges.current.get(root.id);
        if (!r) continue;
        if (root.id === active) hot.push(r);
        else if (!root.resolvedAt || filter === 'resolved') rest.push(r);
      }
      if (draftRange) hot.push(draftRange);
      hl.set('na-comment', new HL(...rest));
      hl.set('na-comment-active', new HL(...hot));
    }
  }, [threads, active, draftRange, filter]);

  useLayoutEffect(measure, [measure, tick]);
  useEffect(() => () => { highlights()?.delete('na-comment'); highlights()?.delete('na-comment-active'); }, []);
  useEffect(() => {
    const s = surface.current;
    if (!s) return;
    let raf = 0;
    const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setTick((t) => t + 1)); };
    const ro = new ResizeObserver(later);
    ro.observe(s);
    s.addEventListener('transitionend', later);
    s.addEventListener('animationend', later);
    const timers = [250, 900, 2000].map((ms) => setTimeout(later, ms)); // reveal animations, late fonts
    return () => { ro.disconnect(); s.removeEventListener('transitionend', later); s.removeEventListener('animationend', later); timers.forEach(clearTimeout); cancelAnimationFrame(raf); };
  }, [page.id]);

  // ---- Keyboard: C toggles comment mode, Escape backs out ---------------------------------
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input,textarea,select,[contenteditable]');
      if (e.key === 'Escape') { setMode(false); setSelBtn(null); setHover(null); if (!typing) { setDraft(null); setDraftRange(null); setActive(null); } }
      else if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'c') { setMode((m) => !m); setHover(null); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  // A thread from the URL (the studio email's "Reply in Studio" link): show it once it's placed.
  const shownInitial = useRef(false);
  useEffect(() => {
    if (!initialThread || shownInitial.current || !geo[initialThread]) return;
    shownInitial.current = true;
    reveal(initialThread);
  });

  // ---- Selection → floating "Comment" button -----------------------------------------------
  const readSelection = useCallback(() => {
    const s = surface.current, sel = window.getSelection();
    if (!s || !sel || sel.isCollapsed || !sel.rangeCount) { setSelBtn(null); return; }
    const r = sel.getRangeAt(0);
    const startB = (r.startContainer.nodeType === 1 ? (r.startContainer as Element) : r.startContainer.parentElement)?.closest('[data-block]');
    const endB = (r.endContainer.nodeType === 1 ? (r.endContainer as Element) : r.endContainer.parentElement)?.closest('[data-block]');
    if (!startB || startB !== endB || !s.contains(startB)) { setSelBtn(null); return; }
    const anchor = describeSelection(startB, startB.getAttribute('data-block')!, r);
    if (!anchor) { setSelBtn(null); return; }
    const base = s.getBoundingClientRect(), rr = r.getBoundingClientRect();
    const touch = window.matchMedia('(pointer: coarse)').matches;
    setSelBtn({ x: rr.left - base.left + rr.width / 2, y: touch ? rr.bottom - base.top + 12 : rr.top - base.top - 8, draft: { anchor, label: anchor.quote.exact }, range: r.cloneRange() });
  }, []);
  useEffect(() => {
    let t = 0;
    const on = () => { clearTimeout(t); t = window.setTimeout(readSelection, 180); };
    document.addEventListener('selectionchange', on);
    return () => { document.removeEventListener('selectionchange', on); clearTimeout(t); };
  }, [readSelection]);

  const startDraft = (d: Draft, range?: Range) => {
    setDraft(d); setDraftRange(range ?? null); setActive(null); setOpen(true); setFilter('open'); setSelBtn(null); setMode(false); setHover(null);
    window.getSelection()?.removeAllRanges();
  };

  // ---- Clicks: place a comment in comment mode; otherwise a highlight opens its thread -------
  const onClickCapture = (e: React.MouseEvent) => {
    const s = surface.current;
    if (!s || (e.target as Element).closest('[data-comment-ui]')) return;
    if (mode) {
      e.preventDefault(); e.stopPropagation();
      const d = anchorAt(e.target as Element, e.clientX, e.clientY, s);
      if (d) startDraft(d);
      return;
    }
    if (!window.getSelection()?.isCollapsed) return;
    const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null };
    const pos = doc.caretPositionFromPoint?.(e.clientX, e.clientY);
    const cr = pos ? null : document.caretRangeFromPoint?.(e.clientX, e.clientY);
    const node = pos?.offsetNode ?? cr?.startContainer, off = pos?.offset ?? cr?.startOffset ?? 0;
    if (!node) return;
    for (const [id, r] of ranges.current) {
      const t = threads.find((x) => x.root.id === id);
      if (t && (!t.root.resolvedAt || filter === 'resolved') && r.isPointInRange(node, off)) { setActive(id); setOpen(true); setDraft(null); setDraftRange(null); return; }
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!mode || !surface.current) return;
    const t = e.target as Element, s = surface.current;
    const el = t.closest('[data-comment-pin]') ?? t.closest('[data-comment-item]') ?? (t.closest('[data-block]') ? boxOf(t.closest('[data-block]')!) : null);
    if (!el || !s.contains(el)) { setHover(null); return; }
    const b = el.getBoundingClientRect(), base = s.getBoundingClientRect();
    setHover({ x: b.left - base.left, y: b.top - base.top, w: b.width, h: b.height });
  };

  // ---- Writes --------------------------------------------------------------------------------
  const post = (body: string, threadId?: string) => {
    const before = new Set(db.comments.map((c) => c.id));
    const ok = act((d) => addComment(d, {
      projectId, pageId: page.id, authorId: actor.id, body, visibility: 'client', now: now(),
      ...(threadId ? { threadId } : { anchor: draft?.anchor, version: page.version }),
    }), threadId ? 'Reply posted' : 'Comment posted', ops.addComment);
    if (ok && !threadId) { setDraft(null); setDraftRange(null); pendingNew.current = before; }
    return ok;
  };
  const pendingNew = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!pendingNew.current) return;
    const fresh = db.comments.find((c) => !pendingNew.current!.has(c.id) && !c.threadId && c.pageId === page.id);
    if (fresh) { pendingNew.current = null; setActive(fresh.id); }
  }, [db, page.id]);
  const resolve = (id: string, v: boolean) => act((d) => setThreadResolved(d, id, v, actor.id, now()), v ? 'Thread resolved' : 'Thread reopened', ops.setThreadResolved(id, v));
  const remove = (c: Comment) => act((d) => deleteComment(d, c.id, actor.id), c.threadId ? 'Reply deleted' : 'Thread deleted', ops.deleteComment(c.id));

  /** Select a thread and bring what it's attached to into view. */
  function reveal(id: string) {
    setActive(id); setDraft(null); setDraftRange(null); setOpen(true);
    const t = threads.find((x) => x.root.id === id), s = surface.current;
    if (t?.root.resolvedAt) setFilter('resolved');
    const a = t?.root.anchor;
    if (!a || !s) return;
    const r = ranges.current.get(id);
    const block = blockEl(s, a.blockId);
    const el = r ? (r.startContainer.parentElement) : a.kind === 'item' ? block?.querySelector(`[data-comment-item="${esc(a.item)}"]`) : a.kind === 'pin' ? block?.querySelector(`[data-comment-pin="${esc(a.item)}"]`) : block && boxOf(block);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // Rail order: page position, then whole-page threads, then ones this Version no longer has.
  const ordered = [...shown].sort((a, b) => (geo[a.root.id]?.top ?? Infinity) - (geo[b.root.id]?.top ?? Infinity) || a.root.createdAt.localeCompare(b.root.createdAt));
  const placed = ordered.filter((t) => t.root.anchor && geo[t.root.id]?.found !== false);
  const general = ordered.filter((t) => !t.root.anchor);
  const lost = ordered.filter((t) => t.root.anchor && geo[t.root.id]?.found === false);

  // Overlay markers: pins, and a bubble on each commented item or block (grouped).
  const markers = useMemo(() => {
    const groups = new Map<string, { ids: string[]; x: number; y: number; pin: boolean; author: string }>();
    for (const t of threads) {
      if (t.root.resolvedAt && filter !== 'resolved') continue;
      const g = geo[t.root.id], a = t.root.anchor;
      if (!g?.found || !a || a.kind === 'text' || !g.box) continue;
      const key = a.kind === 'pin' ? t.root.id : `${a.blockId}|${a.kind === 'item' ? a.item : ''}`;
      const at = a.kind === 'pin' ? g.pin! : { x: g.box.x + g.box.w - 14, y: g.box.y - 10 };
      const m = groups.get(key) ?? { ids: [], x: at.x, y: at.y, pin: a.kind === 'pin', author: t.root.authorId };
      m.ids.push(t.root.id);
      groups.set(key, m);
    }
    return [...groups.values()];
  }, [threads, geo, filter]);

  const rail = (
    <Rail
      layout={layout} filter={filter} setFilter={setFilter} openCount={openCount} resolvedCount={threads.length - openCount}
      onClose={() => { setOpen(false); setDraft(null); setDraftRange(null); setActive(null); }}
    >
      {draft && <Composer key={draft.label} context={draft.anchor ? draft : null} placeholder="Add a comment…" autoFocus submit="Comment"
        onCancel={() => { setDraft(null); setDraftRange(null); }} onSubmit={(b) => post(b)} />}
      {placed.map((t) => <ThreadCard key={t.root.id} t={t} db={db} actor={actor} active={active === t.root.id} label={labelOf(t.root.anchor, surface.current)}
        onSelect={() => reveal(t.root.id)} onReply={(b) => post(b, t.root.id)} onResolve={resolve} onDelete={remove} />)}
      {general.length > 0 && <RailHeading>On the whole page</RailHeading>}
      {general.map((t) => <ThreadCard key={t.root.id} t={t} db={db} actor={actor} active={active === t.root.id} label={null}
        onSelect={() => reveal(t.root.id)} onReply={(b) => post(b, t.root.id)} onResolve={resolve} onDelete={remove} />)}
      {lost.length > 0 && <RailHeading>From earlier versions</RailHeading>}
      {lost.map((t) => <ThreadCard key={t.root.id} t={t} db={db} actor={actor} active={active === t.root.id} label={labelOf(t.root.anchor, null)} lost
        onSelect={() => reveal(t.root.id)} onReply={(b) => post(b, t.root.id)} onResolve={resolve} onDelete={remove} />)}
      {!draft && !shown.length && (
        <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
          <ChatCircleText size={26} className="text-fg-faint" />
          <span className="text-[13.5px] font-medium">{filter === 'open' ? 'No open comments' : 'Nothing resolved yet'}</span>
          {filter === 'open' && <span className="text-[12.5px] leading-normal text-fg-muted">Select any text, or use Comment{layout === 'sheet' ? '' : <> (<Kbd>C</Kbd>)</>} and tap a color, image or file.</span>}
        </div>
      )}
      {!draft && filter === 'open' && (
        <div className="mt-auto border-t border-line pt-3">
          <Composer context={null} placeholder={`Comment on ${page.label}…`} submit="Comment" compact autoFocus={false} onSubmit={(b) => { setDraft(null); return post(b); }} />
        </div>
      )}
    </Rail>
  );

  return (
    <div className={cx('flex items-start gap-8', layout === 'rail' && open && 'pr-0')}>
      <div ref={surface} className={cx('relative min-w-0 flex-1', mode && 'cursor-crosshair [&_*]:cursor-crosshair')}
        onClickCapture={onClickCapture} onPointerMove={onPointerMove} onPointerLeave={() => setHover(null)}>
        {children}
        <div data-comment-ui aria-hidden={!markers.length} className="pointer-events-none absolute inset-0 z-[4]">
          {mode && hover && <span className="absolute rounded-[12px] ring-2 ring-primary/70 ring-offset-2 transition-all duration-100" style={{ left: hover.x, top: hover.y, width: hover.w, height: hover.h }} />}
          {markers.map((m) => {
            const u = userById(db, m.author), on = m.ids.includes(active ?? '');
            return (
              <button key={m.ids[0]} type="button" onClick={() => reveal(m.ids[0]!)} aria-label={`${m.ids.length} comment${m.ids.length === 1 ? '' : 's'}`}
                className={cx('pointer-events-auto absolute flex items-center gap-1 rounded-full bg-white p-[3px] shadow-chip transition-transform hover:scale-110',
                  m.pin ? '-translate-y-full rounded-bl-[4px]' : '', on && 'ring-2 ring-mark-pin')}
                style={{ left: m.x, top: m.y }}>
                {u ? <Avatar user={u} size={22} /> : <ChatCircle size={16} />}
                {m.ids.length > 1 && <span className="pr-1.5 text-[11px] font-semibold tabular-nums">{m.ids.length}</span>}
              </button>
            );
          })}
          {draft?.anchor?.kind === 'pin' && geo && (() => {
            const s = surface.current, a = draft.anchor, el = s && blockEl(s, a.blockId)?.querySelector(`[data-comment-pin="${esc(a.item)}"]`);
            if (!s || !el) return null;
            const b = el.getBoundingClientRect(), base = s.getBoundingClientRect();
            return <span className="absolute flex size-7 -translate-y-full items-center justify-center rounded-full rounded-bl-[4px] bg-mark-pin text-white shadow-chip"
              style={{ left: b.left - base.left + b.width * a.x, top: b.top - base.top + b.height * a.y }}><ChatCircle size={14} weight="fill" /></span>;
          })()}
          {selBtn && !mode && (
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => {
                // Highlight the word-snapped anchor, not the raw drag.
                const a = selBtn.draft.anchor, b = a && surface.current && blockEl(surface.current, a.blockId);
                startDraft(selBtn.draft, (b && a?.kind === 'text' && findQuote(b, a)) || selBtn.range);
              }}
              className={cx('pointer-events-auto absolute flex -translate-x-1/2 items-center gap-1.5 rounded-pill bg-ink px-3 py-[7px] text-[12.5px] font-medium text-white shadow-pop', 'animate-[naFade_.18s_ease-out]', window.matchMedia?.('(pointer: coarse)').matches ? '' : '-translate-y-full')}
              style={{ left: selBtn.x, top: selBtn.y }}>
              <ChatCircle size={14} weight="bold" />Comment
            </button>
          )}
        </div>
      </div>

      {open && layout === 'rail' && <aside data-comment-ui aria-label="Comments" className="sticky top-3 w-[320px] shrink-0 self-start">{rail}</aside>}
      {open && layout === 'sheet' && <div data-comment-ui aria-hidden className="fixed inset-0 z-[69] bg-deep/30" onClick={() => setOpen(false)} />}
      {open && layout !== 'rail' && (
        <aside data-comment-ui aria-label="Comments"
          className={cx('fixed z-70 flex flex-col bg-white shadow-modal',
            layout === 'sheet' ? 'inset-x-0 bottom-0 max-h-[82dvh] rounded-t-xl' : 'bottom-3 right-3 top-3 w-[min(380px,calc(100vw-24px))] rounded-xl')}>
          {rail}
        </aside>
      )}

      {/* The dock: comment mode and the rail toggle, always within reach. With the rail open it
          sits centred under the rail's column (the rail stops short of it), clear of the page. */}
      <div data-comment-ui className={cx('pointer-events-none fixed bottom-[max(16px,env(safe-area-inset-bottom))] z-60 flex justify-center',
        layout === 'rail' && open ? 'right-[clamp(24px,3vw,44px)] w-[320px]' : 'right-4',
        open && layout !== 'rail' && 'hidden')}>
      <div data-tour="comment" className="pointer-events-auto flex items-center gap-1 rounded-pill bg-ink p-1 text-white shadow-pop">
        <button type="button" onClick={() => { setMode((m) => !m); setHover(null); }} aria-pressed={mode}
          className={cx('flex items-center gap-2 rounded-pill px-3.5 py-2 text-[13px] font-medium transition-colors', mode ? 'bg-white text-ink' : 'hover:bg-white/10')}>
          {mode ? <CursorClick size={15} weight="bold" /> : <ChatCircle size={15} weight="bold" />}
          {mode ? 'Click to place' : 'Comment'}
          <span className="[@media(pointer:coarse)]:hidden"><Kbd dark={!mode}>C</Kbd></span>
        </button>
        {(!open || layout !== 'rail') && (
          <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1.5 rounded-pill px-3 py-2 text-[13px] font-medium hover:bg-white/10">
            <ChatCircleText size={15} />{openCount}<span className="sr-only"> open comments</span>
          </button>
        )}
      </div>
      </div>
    </div>
  );
}

// ---- Rail pieces -------------------------------------------------------------------------

function Rail({ layout, filter, setFilter, openCount, resolvedCount, onClose, children }: {
  layout: CommentLayout; filter: 'open' | 'resolved'; setFilter: (f: 'open' | 'resolved') => void; openCount: number; resolvedCount: number; onClose: () => void; children: ReactNode;
}) {
  return (
    <div className={cx('flex min-h-0 flex-col', layout === 'rail' ? 'max-h-[calc(100dvh-88px)]' : 'h-full')}>
      <div className={cx('flex items-center justify-between gap-3 pb-3', layout === 'rail' ? 'pt-1' : 'px-4 pt-4')}>
        <span className="text-[15px] font-semibold">Comments</span>
        <div className="flex items-center gap-1.5">
          <Segmented label="Show" value={filter} onChange={setFilter} options={[['open', <>Open<span className="tabular-nums opacity-50">{openCount}</span></>], ['resolved', <>Resolved<span className="tabular-nums opacity-50">{resolvedCount}</span></>]]} />
          <button type="button" onClick={onClose} aria-label="Close comments" className="flex size-8 items-center justify-center rounded-full text-fg-muted hover:bg-wash-2 hover:text-ink"><X size={15} /></button>
        </div>
      </div>
      <div className={cx('flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain pb-3 pt-1', layout === 'rail' ? '-mx-1 px-1' : 'px-4 pb-[max(16px,env(safe-area-inset-bottom))]')}>
        {children}
      </div>
    </div>
  );
}

const RailHeading = ({ children }: { children: ReactNode }) => <span className="label px-1 pt-3 text-[9px] tracking-[.22em] text-fg-subtle">{children}</span>;
const Kbd = ({ children, dark }: { children: ReactNode; dark?: boolean }) => (
  <kbd className={cx('rounded-[5px] px-1.5 py-px font-sans text-[10.5px] font-semibold', dark ? 'bg-white/15 text-white/80' : 'bg-wash-3 text-fg-muted')}>{children}</kbd>
);

function Context({ anchor, label, lost }: { anchor?: CommentAnchor; label: string; lost?: boolean }) {
  if (anchor?.kind === 'text') {
    return <span className={cx('line-clamp-2 border-l-2 pl-2.5 text-[12.5px] leading-[1.5] text-fg-muted', lost ? 'border-line-3 line-through decoration-fg-faint/50' : 'border-mark-pin')}>{label}</span>;
  }
  return (
    <span className="flex items-center gap-1.5 text-[12px] text-fg-muted">
      {anchor?.kind === 'pin' ? <MapPin size={13} weight="fill" className="text-mark-pin" /> : <CursorClick size={13} className="text-fg-subtle" />}
      <span className="truncate">{anchor?.kind === 'pin' ? `Pin on ${label}` : label}</span>
    </span>
  );
}

function ThreadCard({ t, db, actor, active, label, lost, onSelect, onReply, onResolve, onDelete }: {
  t: Thread; db: DB; actor: User; active: boolean; label: string | null; lost?: boolean;
  onSelect: () => void; onReply: (body: string) => boolean; onResolve: (id: string, v: boolean) => void; onDelete: (c: Comment) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (active) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [active]);
  const resolved = !!t.root.resolvedAt;
  return (
    <div ref={ref} role="button" tabIndex={0} onClick={onSelect} onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onSelect()}
      className={cx('group/thread flex cursor-pointer flex-col gap-3 rounded-[14px] bg-white p-3.5 text-left transition-shadow',
        active ? 'shadow-thread' : 'shadow-ring hover:shadow-chip', resolved && !active && 'opacity-75')}>
      {(label || lost) && (
        <div className="flex flex-col gap-1">
          {label && <Context anchor={t.root.anchor} label={label} lost={lost} />}
          {lost && <span className="text-[11px] text-fg-subtle">Left on version {t.root.version ?? '—'} · no longer on this page</span>}
        </div>
      )}
      <Message c={t.root} db={db} actor={actor} onDelete={onDelete}
        action={(
          <button type="button" onClick={(e) => { e.stopPropagation(); onResolve(t.root.id, !resolved); }}
            aria-label={resolved ? 'Reopen thread' : 'Resolve thread'} title={resolved ? 'Reopen' : 'Resolve'}
            className={cx('flex size-7 items-center justify-center rounded-full transition', resolved ? 'text-status-published hover:bg-wash-2' : 'text-fg-subtle hover:bg-tint-green hover:text-tint-green-fg')}>
            {resolved ? <ArrowCounterClockwise size={14} /> : <Check size={15} weight="bold" />}
          </button>
        )} />
      {t.replies.map((r) => <Message key={r.id} c={r} db={db} actor={actor} onDelete={onDelete} />)}
      {resolved && t.root.resolvedBy && <span className="text-[11.5px] text-fg-subtle">Resolved by {userById(db, t.root.resolvedBy)?.name ?? 'someone'} · {when(t.root.resolvedAt!)}</span>}
      {!resolved && (active
        ? <div onClick={(e) => e.stopPropagation()}><Composer context={null} placeholder="Reply…" submit="Reply" compact autoFocus={false} onSubmit={onReply} /></div>
        : t.replies.length === 0 && <span className="text-[12px] font-medium text-fg-subtle group-hover/thread:text-primary">Reply</span>)}
    </div>
  );
}

function Message({ c, db, actor, action, onDelete }: { c: Comment; db: DB; actor: User; action?: ReactNode; onDelete: (c: Comment) => void }) {
  const a = userById(db, c.authorId);
  return (
    <div className="group/msg flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        {a && <Avatar user={a} size={24} />}
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate text-[12.5px] font-semibold">{a?.name ?? 'Someone'}</span>
          <span className="text-[11px] text-fg-subtle">{when(c.createdAt)}{a?.kind === 'studio' ? ' · Nine Acre' : ''}</span>
        </span>
        {c.authorId === actor.id && (
          <button type="button" onClick={(e) => { e.stopPropagation(); onDelete(c); }} aria-label="Delete comment" title="Delete"
            className="flex size-7 items-center justify-center rounded-full text-fg-faint opacity-0 transition hover:bg-tint-red hover:text-tint-red-fg focus-visible:opacity-100 group-hover/msg:opacity-100"><Trash size={13} /></button>
        )}
        {action}
      </div>
      <p className="whitespace-pre-wrap break-words text-[13.5px] leading-[1.55] text-fg-2">{c.body}</p>
    </div>
  );
}

function Composer({ context, placeholder, submit, onSubmit, onCancel, compact, autoFocus = true }: {
  context: Draft | null; placeholder: string; submit: string; onSubmit: (body: string) => boolean; onCancel?: () => void; compact?: boolean; autoFocus?: boolean;
}) {
  const [body, setBody] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus({ preventScroll: true }); }, [autoFocus]);
  // Grow with the text, up to a point.
  useLayoutEffect(() => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 180) + 'px'; } }, [body]);
  const send = () => { if (body.trim() && onSubmit(body)) setBody(''); };
  return (
    <div className={cx('flex flex-col gap-2.5', !compact && 'rounded-[14px] bg-white p-3.5 shadow-thread')}>
      {context?.anchor && <Context anchor={context.anchor} label={context.label} />}
      <textarea ref={ref} rows={1} value={body} onChange={(e) => setBody(e.target.value)} placeholder={placeholder} aria-label={placeholder}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
          if (e.key === 'Escape' && onCancel) { e.stopPropagation(); onCancel(); }
        }}
        className="w-full resize-none rounded-[10px] bg-wash px-3 py-2.5 text-[13.5px] leading-[1.5] text-ink outline-none placeholder:text-fg-faint focus:bg-white focus:ring-[1.5px] focus:ring-primary" />
      {(body.trim() || onCancel) && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-fg-faint">Enter to send · Shift+Enter for a new line</span>
          <span className="flex gap-1.5">
            {onCancel && <button type="button" onClick={onCancel} className="rounded-pill px-3 py-1.5 text-[12.5px] font-medium text-fg-muted hover:bg-wash-2">Cancel</button>}
            <button type="button" onClick={send} disabled={!body.trim()} className="rounded-pill bg-primary px-3.5 py-1.5 text-[12.5px] font-medium text-white disabled:bg-line-control">{submit}</button>
          </span>
        </div>
      )}
    </div>
  );
}
