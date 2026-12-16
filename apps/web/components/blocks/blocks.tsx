'use client';
// Block renderers (the portal's "external renderer", spec §1). Studio's Client preview renders
// these same components, so the preview is exactly what clients get. Studio's Edit view renders
// them too, with `ctx.edit` set: then the text marked with <Ed> becomes editable in place.
import { createElement, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowSquareOut, Check, DownloadSimple, FrameCorners, MonitorPlay, Play, Plus } from '@phosphor-icons/react';
import { colors } from '@nineacre/ui/tokens';
import { readBlock, type BlockType, type PropsOf } from '@nineacre/blocks';
import { designTokens, type Activity, type Block, type BrandElement, type Project, type ReviewItem, type ReviewStatus, type User } from '@nineacre/db';
import { Avatar, cx } from '@/components/ui';
import { say } from '@/lib/store';
import { when } from '@/lib/format';
import { downloadText } from '@/lib/download';
import { ColorReadout } from './ColorReadout';
import { LanguageReadout } from './LanguageReadout';
import { PaletteExploration } from './PaletteExploration';
import { FileViewer } from './FileViewer';

export interface BlockCtx {
  project: Project;
  viewer: User;
  reviews: ReviewItem[];
  activity: Activity[];
  people: (id: string) => User | undefined;
  canDecide: boolean;
  decide: (id: string, s: ReviewStatus) => void;
  goto: (slug: string) => void;
  wide: boolean;
  /** Confirmed brand elements the viewer may download as design tokens. */
  elements: BrandElement[];
  /** Studio's Edit view only: save a block's title or props to the draft. Never set in the portal. */
  edit?: BlockEdit;
}

export interface BlockEdit {
  save: (blockId: string, change: { title?: string; props?: Record<string, unknown> }) => void;
}

/** Focus an <Ed> by id once it's on screen (after the change that adds it renders). */
export function focusEd(id: string, tries = 6) {
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(`[data-ed="${CSS.escape(id)}"]`);
    if (!el) { if (tries > 0) focusEd(id, tries - 1); return; }
    el.focus();
    const sel = getSelection(), range = document.createRange();
    range.selectNodeContents(el); range.collapse(false);
    sel?.removeAllRanges(); sel?.addRange(range);
  });
}

/**
 * Text that Studio can edit in place. Without `on` it's exactly `<as className>{value}</as>`,
 * so the portal's markup doesn't change. With it, the same element becomes a plain-text
 * editable field: leaving it saves, Enter saves (or calls onEnter), Escape cancels.
 */
export function Ed({ on, value, save, onEnter, as = 'span', className, placeholder, id, emptyRemoves }: {
  on: boolean; value: string; save?: (v: string) => void; onEnter?: (v: string) => void;
  as?: string; className?: string; placeholder?: string; id?: string;
  /** Leaving it empty removes the item, so save '' even when it was already empty. */
  emptyRemoves?: boolean;
}) {
  const skip = useRef(false);
  // Bumped after each edit so the field re-renders from what was saved (a refused edit, such
  // as clearing a heading that still has paragraphs, snaps back instead of staying blank).
  const [rev, setRev] = useState(0);
  if (!on) return createElement(as, { className }, value);
  const text = (el: HTMLElement) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  return createElement(as, {
    key: rev, 'data-ed': id, contentEditable: 'plaintext-only', suppressContentEditableWarning: true, role: 'textbox', 'aria-label': placeholder,
    'data-placeholder': placeholder, tabIndex: 0,
    className: cx(className, 'cursor-text rounded-[4px] outline-none transition-shadow hover:shadow-[0_0_0_4px_rgba(68,121,154,.12)] focus:shadow-[0_0_0_4px_rgba(68,121,154,.22)] empty:before:text-fg-faint empty:before:content-[attr(data-placeholder)]'),
    onFocus: () => { skip.current = false; },
    onBlur: (e: { currentTarget: HTMLElement }) => { if (skip.current) { skip.current = false; return; } const v = text(e.currentTarget); if (v !== value || (emptyRemoves && !v)) save?.(v); setRev((n) => n + 1); },
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === 'Escape') { e.preventDefault(); e.currentTarget.textContent = value; skip.current = true; e.currentTarget.blur(); }
      if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
        e.preventDefault();
        const v = text(e.currentTarget);
        skip.current = true;
        if (onEnter) { onEnter(v); setRev((n) => n + 1); }
        else { if (v !== value || (emptyRemoves && !v)) save?.(v); setRev((n) => n + 1); }
      }
    },
  }, value);
}

/** Add-an-item button under an editable list (Studio only). */
const AddRow = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" onClick={onClick} className="flex items-center gap-1.5 self-start rounded-md px-1.5 py-1 text-[12.5px] font-medium text-primary transition-colors hover:bg-wash hover:text-primary-hover"><Plus size={13} weight="bold" />{label}</button>
);

export function Card({ children, span = 12, className, title, aside, style, tour }: { children: ReactNode; span?: number; className?: string; title?: ReactNode; aside?: ReactNode; style?: React.CSSProperties; tour?: string }) {
  return (
    <section
      style={style} data-tour={tour}
      className={cx('col-span-12 flex min-w-0 flex-col gap-4 overflow-hidden rounded-lg', className ?? 'bg-white p-6 shadow-card', span === 8 && 'xl:col-span-8', span === 4 && 'xl:col-span-4')}
    >
      {title && (
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          <span className="text-xs text-fg-subtle">{aside}</span>
        </div>
      )}
      {children}
    </section>
  );
}

// ---- Overview pieces ---------------------------------------------------------------------

export function HeroBlock({ ctx }: { ctx: BlockCtx }) {
  const P = ctx.project, open = ctx.reviews.filter((r) => r.status === 'open').length;
  const delivered = P.phase >= P.phases.length;
  return (
    <Card className="p-[22px] text-white shadow-hero md:px-[30px] md:py-7" style={{ background: `linear-gradient(135deg,${colors.primary.DEFAULT} 0%,#36637F 100%)` }}>
      <div className="grid items-end gap-x-10 gap-y-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
        <div className="flex flex-col gap-2.5">
          <span className="text-[13px] text-[#C9D9E5]">{P.engagement}</span>
          <span className="font-display-72 text-[clamp(28px,2.6vw,40px)] leading-[1.08] tracking-[-.025em] text-balance">
            {open ? `${open} item${open === 1 ? ' needs' : 's need'} your review.` : 'You’re all caught up.'}
          </span>
          <span className="max-w-[48ch] text-sm leading-relaxed text-frost">
            {delivered
              ? `Delivered. Everything lives at ${P.domain}.`
              : `We’re in ${P.phases[P.phase]}, ${P.phaseState}. Everything we’re working on lives here until launch, then moves to ${P.domain}.`}
          </span>
        </div>
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-4 gap-1.5">
            {P.phases.map((n, i) => (
              <div key={n} className="flex flex-col gap-2">
                <div className="h-[5px] rounded-[3px]" style={{ background: i < P.phase ? '#FFFFFF' : i === P.phase ? 'linear-gradient(90deg,#FFFFFF 55%,rgba(255,255,255,.3) 55%)' : 'rgba(255,255,255,.25)' }} />
                <span className={cx('text-[12.5px] font-medium', i <= P.phase ? 'text-white' : 'text-[#C9D9E5]')}>{n}</span>
                <span className={cx('text-[11px]', i <= P.phase ? 'text-frost' : 'text-mist')}>{i < P.phase ? 'Complete' : i === P.phase ? 'In progress' : 'Up next'}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" data-export-skip onClick={() => ctx.goto('reviews')} className="rounded-pill bg-white px-[18px] py-[11px] text-[13.5px] font-semibold text-ink shadow-[0_8px_20px_-8px_rgba(0,0,0,.35)] hover:bg-wash-4">
              {open ? 'Review now' : 'See reviews'}
            </button>
            {!delivered && <span className="flex items-center px-1.5 text-[12.5px] text-[#C9D9E5]">Next: {P.phases[P.phase + 1] ?? 'Launch'}</span>}
          </div>
        </div>
      </div>
    </Card>
  );
}

export function ActivityBlock({ ctx, span }: { ctx: BlockCtx; span?: number }) {
  return (
    <Card span={span} title="Recent activity">
      <div className="flex flex-col">
        {ctx.activity.slice(0, 5).map((a) => {
          const p = ctx.people(a.actorId);
          return (
            <div key={a.id} className="flex gap-3 border-t border-line py-2.5">
              {p ? <Avatar user={p} size={28} /> : <span className="size-7" />}
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[13px] leading-[1.45]">{a.text}</span>
                <span className="text-[11.5px] text-fg-subtle">{when(a.createdAt, { time: true })}</span>
              </div>
            </div>
          );
        })}
        {!ctx.activity.length && <span className="border-t border-line py-3 text-[13px] text-fg-muted">Nothing yet.</span>}
      </div>
    </Card>
  );
}

export function TeamBlock({ ctx }: { ctx: BlockCtx }) {
  const team = ctx.project.team.map((t) => ({ ...t, u: ctx.people(t.userId) })).filter((t) => t.u);
  return (
    <Card title="Your team" aside={`${team.length} people`}>
      <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(180px,1fr))]">
        {team.map((t) => (
          <div key={t.userId} className="flex items-center gap-2.5 py-1.5">
            <Avatar user={t.u!} size={34} />
            <span className="flex min-w-0 flex-col">
              <span className="text-[13px] font-medium">{t.u!.name.replace(' Jr.', '')}</span>
              <span className="text-[11.5px] text-fg-muted">{t.role}</span>
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

// ---- Reviews -----------------------------------------------------------------------------

const REVIEW_CHIP: Record<ReviewStatus, [string, string]> = {
  open: ['Awaiting review', 'bg-tint-blue text-tint-blue-fg'],
  approved: ['Approved', 'bg-tint-green text-tint-green-fg'],
  changes: ['Changes requested', 'bg-tint-amber text-tint-amber-fg'],
};

export function ReviewCards({ items, ctx, flat, cols }: { items: ReviewItem[]; ctx: BlockCtx; flat?: boolean; cols: string }) {
  if (!items.length) return <span className="text-[13px] text-fg-muted">Nothing waiting on you right now.</span>;
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: cols }}>
      {items.map((r) => {
        const [st, chip] = REVIEW_CHIP[r.status];
        return (
          <div key={r.id} className={cx('flex flex-col overflow-hidden rounded-[14px] transition hover:-translate-y-0.5', flat ? '' : 'bg-white shadow-soft')}>
            <div className="relative flex aspect-video items-center justify-center overflow-hidden" style={{ background: r.preview.bg ?? '#F2F4F6', borderRadius: flat ? 12 : 0 }}>
              {r.preview.img && (
                <div role="img" aria-label={r.title} className="absolute bg-center bg-no-repeat"
                  style={{ inset: r.preview.fit === 'cover' ? 0 : '18% 22%', backgroundImage: `url(${r.preview.img})`, backgroundSize: r.preview.fit ?? 'contain', filter: r.preview.bg === '#1E3557' ? 'brightness(0) invert(1)' : undefined }} />
              )}
              {r.preview.swatches && <div className="absolute inset-0 flex">{r.preview.swatches.map((s) => <div key={s} className="flex-1" style={{ background: s }} />)}</div>}
              <span className="absolute left-2.5 top-2.5 rounded-pill bg-white/90 px-[9px] py-1 text-[11px] font-medium text-ink shadow-[0_2px_6px_rgba(34,49,61,.12)]">{r.round}</span>
            </div>
            <div className={cx('flex flex-col gap-3', flat ? 'pt-3' : 'p-4')}>
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 flex-col gap-0.5"><span className="text-sm font-semibold">{r.title}</span><span className="text-xs text-fg-muted">{r.meta}</span></div>
                <span className={cx('shrink-0 rounded-pill px-[9px] py-1 text-[11px] font-semibold whitespace-nowrap', chip)}>{st}</span>
              </div>
              {r.status === 'open' && ctx.canDecide && (
                <div className="flex gap-2">
                  <button type="button" data-export-skip onClick={() => ctx.decide(r.id, 'approved')} className="flex flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-ink px-3 py-[9px] text-[12.5px] font-semibold text-white hover:bg-primary"><Check size={14} weight="bold" />Approve</button>
                  <button type="button" data-export-skip onClick={() => ctx.decide(r.id, 'changes')} className="flex-1 rounded-[10px] bg-surface px-3 py-[9px] text-[12.5px] font-medium text-ink shadow-[inset_0_0_0_1px_rgba(34,49,61,.08)] hover:bg-wash-3">Request changes</button>
                </div>
              )}
              {r.status === 'open' && !ctx.canDecide && <span className="text-xs text-fg-subtle">View only: an approver on your team signs off.</span>}
              {r.status !== 'open' && ctx.canDecide && (
                <button type="button" data-export-skip onClick={() => ctx.decide(r.id, 'open')} className="self-start text-xs text-fg-muted underline underline-offset-[3px]">Undo</button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---- Content blocks ----------------------------------------------------------------------

function Doc({ b, p, wide, edit }: { b: Block; p: PropsOf<'doc'>; wide: boolean; edit?: BlockEdit }) {
  // Clients never see the blanks an unfinished in-place edit can leave in a draft.
  const sections = edit ? p.sections : p.sections.map((s) => ({ ...s, p: s.p.filter(Boolean) })).filter((s) => s.h || s.p.length || s.quote);
  const on = !!edit, id = (i: number, k: string) => `${b.id}:${i}:${k}`;
  const put = (next: PropsOf<'doc'>['sections']) => edit?.save(b.id, { props: { sections: next } });
  const withSection = (i: number, fn: (s: PropsOf<'doc'>['sections'][number]) => typeof s | null) =>
    sections.flatMap((s, k) => (k === i ? [fn({ ...s, p: [...s.p] })].filter((x) => x !== null) : [s]));
  return (
    <Card className="bg-white p-5 shadow-card md:px-9 md:py-8">
      <div className={cx('grid items-start gap-x-12 gap-y-7', wide ? 'grid-cols-[180px_minmax(0,1fr)]' : 'grid-cols-1')}>
        {wide && (
          <div className="sticky top-6 flex flex-col gap-0.5">
            <span className="label pb-2 text-[9px] tracking-[.22em] text-fg-faint">On this page</span>
            {sections.map((s, i) => <span key={s.h} className={cx('border-l-2 px-2.5 py-1.5 text-[13px]', i === 0 ? 'border-primary text-ink' : 'border-line-2 text-fg-muted')}>{s.h}</span>)}
          </div>
        )}
        <div className="flex max-w-[68ch] flex-col gap-[30px]">
          {sections.map((s, i) => (
            <div key={on ? i : s.h} data-comment-item={s.h} className="flex flex-col gap-2.5">
              <span className="label text-[10px] tracking-[.2em] text-primary">{String(i + 1).padStart(2, '0')}</span>
              <Ed on={on} as="h3" id={id(i, 'h')} emptyRemoves placeholder="Section heading" className="font-display-72 text-[26px] leading-[1.15] tracking-[-.02em]" value={s.h}
                // A heading left empty removes a section that has nothing else in it.
                save={(v) => put(withSection(i, (x) => (v ? { ...x, h: v } : x.p.length || x.quote ? x : null)))}
                onEnter={(v) => { put(withSection(i, (x) => ({ ...x, h: v || x.h, p: x.p.length ? x.p : [''] }))); focusEd(id(i, 'p0')); }} />
              {s.p.map((p, j) => (
                <Ed key={on ? j : p} on={on} as="p" id={id(i, 'p' + j)} emptyRemoves placeholder="Paragraph" className="text-[15px] leading-[1.75] text-fg-2 text-pretty" value={p}
                  save={(v) => put(withSection(i, (x) => ({ ...x, p: v ? x.p.map((q, k) => (k === j ? v : q)) : x.p.filter((_, k) => k !== j) })))}
                  onEnter={(v) => { if (!v) { put(withSection(i, (x) => ({ ...x, p: x.p.filter((_, k) => k !== j) }))); return; } put(withSection(i, (x) => ({ ...x, p: [...x.p.slice(0, j), v, '', ...x.p.slice(j + 1)] }))); focusEd(id(i, 'p' + (j + 1))); }} />
              ))}
              {s.quote && (
                <Ed on={on} as="blockquote" placeholder="Quote" className="mt-1.5 rounded-[14px] bg-[#F2F6F9] px-5 py-4 font-display-72 text-xl leading-[1.4]" value={s.quote}
                  save={(v) => put(withSection(i, (x) => ({ ...x, quote: v || undefined })))} />
              )}
            </div>
          ))}
          {!sections.length && !on && <span className="text-[13px] text-fg-muted">{b.title}</span>}
          {on && <AddRow label="Add section" onClick={() => { put([...sections, { h: '', p: [] }]); focusEd(id(sections.length, 'h')); }} />}
        </div>
      </div>
    </Card>
  );
}

function Gallery({ p: { items, minW } }: { p: PropsOf<'gallery'> }) {
  return (
    <Card className="p-0">
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fill,minmax(${minW},1fr))` }}>
        {items.map(([cap, meta, bg, mode]) => {
          const opt = mode === 3, has = bg !== null;
          const img = opt ? '/assets/work/optima.webp' : '/assets/pcs-current-logo.png';
          return (
            <figure key={cap} data-comment-item={cap} className="flex flex-col gap-2.5">
              <div data-comment-pin={has ? cap : undefined} className="relative flex items-center justify-center overflow-hidden rounded-[14px] shadow-[0_0_0_1px_rgba(34,49,61,.06),0_10px_24px_-14px_rgba(34,49,61,.3)] transition hover:-translate-y-[3px]"
                style={{ aspectRatio: opt ? '16/10' : '4/3', background: has ? bg! : 'repeating-linear-gradient(135deg,#F2F4F6 0 12px,#ECEFF2 12px 24px)' }}>
                {has ? (
                  <div role="img" aria-label={cap} className="absolute bg-center bg-no-repeat"
                    style={{ inset: opt ? 0 : '22% 26%', backgroundImage: `url(${img})`, backgroundSize: opt ? 'cover' : 'contain', filter: mode === 1 ? 'brightness(0) invert(1)' : mode === 2 ? 'grayscale(1) brightness(.35)' : undefined }} />
                ) : <span className="text-xs text-fg-subtle">Coming in a later round</span>}
              </div>
              <figcaption className="flex justify-between gap-2.5 text-[12.5px]"><span className="font-medium">{cap}</span><span className="text-fg-subtle">{meta}</span></figcaption>
            </figure>
          );
        })}
        {!items.length && <span className="text-[13px] text-fg-muted">Coming in a later round</span>}
      </div>
    </Card>
  );
}

function Palette({ b, p, ctx }: { b: Block; p: PropsOf<'palette'>; ctx: BlockCtx }) {
  const [copied, setCopied] = useState<string | null>(null);
  // Element-backed palettes show the values resolved into the block (frozen at publish).
  const items: [string, string, string][] = p.elements
    ? p.elements.filter((e) => e.kind === 'color').map((e) => [e.name, String(e.value.hex), String(e.value.role ?? '')])
    : p.items;
  const tokens = p.elementIds && ctx.elements.length ? designTokens(ctx.elements, ctx.project.id) : null;
  return (
    <Card className="p-0" title={b.title} aside={tokens && (
      <span className="flex gap-1.5">
        {(['json', 'css'] as const).map((f) => (
          <button key={f} type="button" data-export-skip onClick={() => downloadText(`${ctx.project.id}-tokens.${f}`, tokens[f], f === 'json' ? 'application/json' : 'text/css')}
            className="flex items-center gap-1 rounded-[9px] bg-white px-2.5 py-[5px] text-xs font-medium text-ink shadow-[0_0_0_1px_rgba(34,49,61,.1)]"><DownloadSimple size={13} />Tokens · {f.toUpperCase()}</button>
        ))}
      </span>
    )}>
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(170px,1fr))]">
        {items.map(([name, hex, role], i) => {
          const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, bl = n & 255, lum = (r * 299 + g * 587 + bl * 114) / 1000;
          return (
            <button key={hex} type="button" data-comment-item={name} onClick={() => { navigator.clipboard?.writeText(hex).catch(() => {}); setCopied(hex); say(hex + ' copied'); setTimeout(() => setCopied((c) => (c === hex ? null : c)), 1600); }}
              className="flex flex-col overflow-hidden rounded-[16px] bg-white text-left shadow-soft transition hover:-translate-y-[3px]">
              <div className="flex items-end px-3 py-2.5" style={{ height: i === 0 ? 150 : 120, background: hex }}>
                <span className="text-[11px] font-semibold transition-opacity" style={{ color: lum > 150 ? '#22313D' : '#FFFFFF', opacity: copied === hex ? 1 : 0 }}>Copied</span>
              </div>
              <div className="flex flex-col gap-1 px-3.5 pb-3.5 pt-3">
                <span className="text-[13.5px] font-semibold">{name}</span>
                <span className="text-xs tabular-nums text-fg-muted">{hex} · {r} {g} {bl}</span>
                <span className="text-[11.5px] text-fg-subtle">{role}</span>
              </div>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

function TypeSpecimen({ p: { items } }: { p: PropsOf<'type'> }) {
  return (
    <Card className="bg-white px-[18px] py-1.5 shadow-card md:px-7">
      <div className="flex flex-col">
        {items.map(([name, role, sample, ff, fw, fs, ls, specs], i) => (
          <div key={name} data-comment-item={name} className={cx('grid items-center gap-x-8 gap-y-3 py-[22px] [grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))]', i && 'border-t border-line')}>
            <span style={{ fontFamily: ff.includes('Fraunces') ? 'var(--font-fraunces)' : ff.includes('Josefin') ? 'var(--font-josefin)' : 'var(--font-instrument)', fontWeight: fw, fontSize: fs, letterSpacing: ls, lineHeight: 1.05 }}>{sample}</span>
            <div className="flex flex-col gap-1"><span className="text-[13.5px] font-semibold">{name}</span><span className="text-[12.5px] text-fg-muted">{role}</span><span className="text-xs text-fg-subtle">{specs}</span></div>
          </div>
        ))}
      </div>
    </Card>
  );
}

const EXT: Record<string, string> = { PDF: 'bg-[#FBE9E7] text-[#B3402E]', ZIP: 'bg-tint-blue text-tint-blue-fg' };
function Files({ b, p, edit }: { b: Block; p: PropsOf<'files'>; edit?: BlockEdit }) {
  const on = !!edit, items = on ? p.items : p.items.filter((x) => x[0]);
  const put = (i: number, k: 0 | 2, v: string) => edit?.save(b.id, { props: { items: k === 0 && !v ? items.filter((_, j) => j !== i) : items.map((x, j) => (j === i ? (k === 0 ? [v, x[1], x[2]] : [x[0], x[1], v]) : x)) } });
  return (
    <Card className="bg-white px-3 py-2 shadow-card md:px-4">
      <div className="flex flex-col">
        {items.map(([name, ext, meta], i) => (
          <div key={on ? i : name} data-comment-item={name} className={cx('grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 rounded-[10px] px-2 py-3 transition hover:bg-wash', i && 'border-t border-line')}>
            <span className={cx('flex h-10 w-9 items-end justify-center rounded-lg pb-[7px] text-[9.5px] font-bold tracking-[.04em]', EXT[ext] ?? 'bg-[#EEF0F3] text-fg-3')}>{ext}</span>
            <div className="flex min-w-0 flex-col gap-0.5"><Ed on={on} emptyRemoves className="truncate text-[13.5px] font-medium" value={name} placeholder="File name" save={(v) => put(i, 0, v)} /><Ed on={on} className="text-xs text-fg-subtle" value={meta} placeholder="Details" save={(v) => put(i, 2, v)} /></div>
            <button type="button" data-export-skip onClick={() => say('Downloads connect to file storage later')} className="flex items-center gap-1.5 rounded-[9px] bg-white px-3 py-[7px] text-xs font-medium shadow-[0_0_0_1px_rgba(34,49,61,.1)]"><DownloadSimple size={14} />Download</button>
          </div>
        ))}
        {!items.length && <span className="px-2 py-3 text-[13px] text-fg-muted">{b.title}</span>}
      </div>
    </Card>
  );
}

const STEP = ['Upcoming', 'Current', 'Done'] as const;
function Timeline({ b, p, edit }: { b: Block; p: PropsOf<'timeline'>; edit?: BlockEdit }) {
  const items = edit ? p.items : p.items.filter((x) => x[0]);
  const on = !!edit, id = (i: number) => `${b.id}:${i}:t`;
  type Item = PropsOf<'timeline'>['items'][number];
  const put = (next: Item[]) => edit?.save(b.id, { props: { items: next } });
  const set = (i: number, fn: (x: Item) => Item | null) => put(items.flatMap((x, j) => (j === i ? [fn([...x] as Item)].filter((y): y is Item => y !== null) : [x])));
  return (
    <Card className="bg-white p-5 shadow-card md:px-7 md:py-[26px]">
      <div className="flex flex-col">
        {items.map(([title, desc, at, s], i) => (
          <div key={on ? i : title} data-comment-item={title} className="grid grid-cols-[22px_minmax(0,1fr)_auto] items-start gap-3.5">
            <div className="flex flex-col items-center self-stretch">
              {createElement(on ? 'button' : 'span', {
                className: cx('mt-1 size-3 shrink-0 rounded-full', on && 'cursor-pointer'),
                style: { background: s === 2 ? '#44799A' : s === 1 ? '#FFFFFF' : '#DDE3E8', boxShadow: s === 1 ? '0 0 0 3px #44799A, 0 0 0 7px rgba(68,121,154,.15)' : undefined },
                ...(on ? { type: 'button', title: STEP[s], 'aria-label': `${title || 'Milestone'}: ${STEP[s]}`, onClick: () => set(i, (x) => [x[0], x[1], x[2], ((x[3] + 1) % 3) as Item[3]]) } : {}),
              })}
              <span className="my-1 w-[1.5px] flex-1" style={{ background: i === items.length - 1 ? 'transparent' : s === 2 ? '#44799A' : '#E6EAEE' }} />
            </div>
            <div className="flex flex-col gap-1 pb-[22px]">
              <Ed on={on} id={id(i)} emptyRemoves placeholder="Milestone" className={cx('text-sm font-semibold', s === 0 && 'text-fg-muted')} value={title}
                save={(v) => set(i, (x) => (v ? [v, x[1], x[2], x[3]] : null))} />
              <Ed on={on} placeholder="Description" className="text-[13px] leading-[1.55] text-fg-muted" value={desc} save={(v) => set(i, (x) => [x[0], v, x[2], x[3]])} />
            </div>
            <Ed on={on} placeholder="When" className={cx('whitespace-nowrap pt-0.5 text-xs', s === 1 ? 'text-primary' : 'text-fg-subtle')} value={at} save={(v) => set(i, (x) => [x[0], x[1], v, x[3]])} />
          </div>
        ))}
        {!items.length && !on && <span className="text-[13px] text-fg-muted">{b.title}</span>}
        {on && <AddRow label="Add milestone" onClick={() => { put([...items, ['', '', '', 0]]); focusEd(id(items.length)); }} />}
      </div>
    </Card>
  );
}

function Placeholder({ b, icon, note }: { b: Block; icon: ReactNode; note?: string }) {
  return (
    <Card title={b.title}>
      <div className="flex aspect-[16/7] items-center justify-center gap-2 rounded-[14px] bg-wash px-6 text-center text-[13px] text-fg-subtle">{icon}{note ?? b.sub}</div>
    </Card>
  );
}

type Render<T extends BlockType> = (p: PropsOf<T>, b: Block, ctx: BlockCtx) => ReactNode;

/** One renderer per registered block type; the compiler insists every type has an entry.
 *  null: laid out by PortalPage around the content blocks (the Overview pieces). */
const RENDER: { [T in BlockType]: Render<T> | null } = {
  hero: null, activity: null, team: null, review: null,
  doc: (p, b, ctx) => <Doc b={b} p={p} wide={ctx.wide} edit={ctx.edit} />,
  gallery: (p) => <Gallery p={p} />,
  palette: (p, b, ctx) => (p.themes ? <PaletteExploration b={b} themes={p.themes} intro={p.intro} wide={ctx.wide} /> : <Palette b={b} p={p} ctx={ctx} />),
  type: (p) => <TypeSpecimen p={p} />,
  files: (p, b, ctx) => <Files b={b} p={p} edit={ctx.edit} />,
  viewer: (p, b, ctx) => (p.file ? <FileViewer file={p.file} title={b.title} />
    : <Placeholder b={b} icon={<MonitorPlay size={18} className="shrink-0" />} note={ctx.edit ? 'Drop a PDF, web page or PNG here, or use Upload file' : undefined} />),
  timeline: (p, b, ctx) => <Timeline b={b} p={p} edit={ctx.edit} />,
  readout: (p, b, ctx) =>
    p.variant === 'color' ? <ColorReadout wide={ctx.wide} />
      : p.variant === 'language' ? <LanguageReadout wide={ctx.wide} />
        : <Card title={b.title}><span className="text-[13px] text-fg-muted">{b.sub}</span></Card>,
  text: (p, b, { edit }) => (
    <Card title={edit ? <Ed on value={b.title} placeholder="Title" save={(v) => v && edit.save(b.id, { title: v })} /> : b.title}>
      {(p.body || edit) && <Ed on={!!edit} as="p" className="text-[15px] leading-[1.75] text-fg-2" value={p.body ?? ''} placeholder="Write something…" save={(v) => edit?.save(b.id, { props: { body: v || undefined } })} />}
    </Card>
  ),
  embed: (_, b) => <Placeholder b={b} icon={<FrameCorners size={18} />} />,
  video: (_, b) => <Placeholder b={b} icon={<Play size={18} />} />,
};

/** Renders one block: migrates its props to the current schema version, validates them, then
 *  hands them to the type's renderer. A block that doesn't validate renders nothing. */
export function BlockView({ b, ctx }: { b: Block; ctx: BlockCtx }) {
  const r = readBlock(b);
  if (!r.ok) {
    console.warn(`Block ${b.id} not shown. ${r.error}`);
    return null;
  }
  const render = RENDER[r.type] as Render<BlockType> | null;
  // display: contents keeps the block a direct child of the page grid; comments find blocks by it.
  return render ? <div data-block={b.id} data-block-title={b.title} className="contents">{render(r.props, b, ctx)}</div> : null;
}

export const ExternalHint = () => <ArrowSquareOut size={13} className="inline" />;
