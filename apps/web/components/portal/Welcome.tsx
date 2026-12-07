'use client';
// The client portal's first-time experience (migration 20261212…). The first time a client
// opens a project's portal they're welcomed by the Nine Acre team (the project's welcome note,
// set in Studio's Access panel, or the standard copy), then offered a short tour that spotlights
// the real interface: their pages, review decisions, commenting and where to replay it.
// Finishing or skipping is remembered per person and project (finishOnboarding).
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChatCircle, CheckCircle, Eye, UsersThree, X } from '@phosphor-icons/react';
import type { ClientWelcome, Project, User } from '@nineacre/db';
import { Avatar, Eyebrow, Modal, cx, primaryBtn, quietBtn } from '@/components/ui';
import { firstName } from '@/lib/format';

// ---- Welcome -----------------------------------------------------------------------------

export function WelcomeDialog({ project, viewer, welcome, canDecide, onTour, onClose, preview }: {
  project: Project; viewer: User; welcome: ClientWelcome; canDecide: boolean;
  /** Start the tour (not offered in a preview). */
  onTour?: () => void;
  onClose: () => void;
  /** Studio's preview of the welcome, from the Access panel. */
  preview?: boolean;
}) {
  const from = welcome.from;
  const fromRole = from && project.team.find((t) => t.userId === from.id)?.role;
  const points: [typeof Eye, string, string][] = [
    [Eye, 'Finished work only', 'Pages appear here as we publish them, and we’ll email you when there’s something new to see.'],
    [ChatCircle, 'Comment right on the work', 'Select any text, or click an image, color or file, to leave a note exactly where it applies.'],
    canDecide
      ? [CheckCircle, 'Approve with a click', 'When we need your sign-off, approve or request changes with a note. We’re notified either way.']
      : [UsersThree, 'Everyone in the loop', 'Your comments are shared with your team and ours, so nothing gets lost in email.'],
  ];
  return (
    <Modal label={`Welcome to the ${project.short} portal`} onClose={onClose} wide>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="label flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-white text-[11.5px] tracking-[.06em] shadow-ring" style={{ color: project.accent }}>{project.mono}</span>
          <span className="flex min-w-0 flex-col gap-1">
            <Eyebrow>{preview ? 'Preview · Welcome' : 'Welcome to your portal'}</Eyebrow>
            <span className="truncate text-[12.5px] text-fg-muted">{project.name}</span>
          </span>
        </div>
        <h2 className="font-display-72 text-[clamp(30px,4vw,40px)] leading-[1.06] tracking-[-.025em] text-balance">Welcome, {firstName(viewer.name)}.</h2>
        {welcome.note ? (
          <div className="flex flex-col gap-3.5 rounded-lg bg-surface px-5 py-4">
            <p className="whitespace-pre-line text-[15px] leading-[1.65] text-fg-2 text-pretty">{welcome.note}</p>
            {from && (
              <div className="flex items-center gap-2.5">
                <Avatar user={from} size={32} />
                <span className="flex min-w-0 flex-col"><span className="text-[13px] font-medium">{from.name}</span>{fromRole && <span className="truncate text-[11.5px] text-fg-muted">{fromRole}</span>}</span>
              </div>
            )}
          </div>
        ) : (
          <p className="max-w-[56ch] text-[15px] leading-[1.65] text-fg-2 text-pretty">
            This is your portal for {project.name}. It’s where we’ll share work as it’s ready, collect your feedback, and keep a record of every decision we make together.
          </p>
        )}
      </div>

      <ul className="flex flex-col gap-3.5" aria-label="How the portal works">
        {points.map(([Ic, t, d]) => (
          <li key={t} className="flex items-start gap-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-wash-4 text-primary"><Ic size={17} /></span>
            <span className="flex flex-col gap-0.5 pt-0.5"><span className="text-[13.5px] font-semibold">{t}</span><span className="text-[13px] leading-[1.55] text-fg-muted text-pretty">{d}</span></span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        {preview ? (
          <>
            <span className="mr-auto text-[12px] text-fg-subtle">As {viewer.name} would see it</span>
            <button type="button" onClick={onClose} className={cx(primaryBtn, 'px-[18px] py-[11px] text-[13.5px]')}>Close preview</button>
          </>
        ) : (
          <>
            <span className="mr-auto text-[12px] text-fg-subtle">A quick tour takes about 30 seconds.</span>
            <button type="button" onClick={onClose} className={cx(quietBtn, 'py-[11px] text-[13.5px]')}>Skip</button>
            <button type="button" onClick={onTour} autoFocus className={cx(primaryBtn, 'px-[18px] py-[11px] text-[13.5px]')}>Show me around<ArrowRight size={14} weight="bold" /></button>
          </>
        )}
      </div>
    </Modal>
  );
}

// ---- Tour --------------------------------------------------------------------------------

export interface TourStep {
  id: string;
  title: string;
  body: string;
  /** data-tour values to spotlight, first one found wins. None: a centred card. */
  targets?: string[];
  /** Runs when the step opens (e.g. go to the page the target is on). */
  before?: () => void;
}

const PAD = 8, GAP = 14, CARD_W = 340;

/** A rounded rectangle, as the hole in the scrim (even-odd fill). */
const hole = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}` +
  `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;

/** Finds the step's target inside the portal (so Studio's own chrome never matches) once it's on screen. */
function findTarget(root: HTMLElement | null, targets: string[] | undefined) {
  if (!root || !targets) return null;
  for (const t of targets) {
    const el = root.querySelector<HTMLElement>(`[data-tour="${t}"]`);
    if (el && el.getClientRects().length) return el;
  }
  return null;
}

export function Tour({ root, steps, onDone }: { root: HTMLElement | null; steps: TourStep[]; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [ready, setReady] = useState(false);
  const [vp, setVp] = useState({ w: 0, h: 0 });
  const [cardH, setCardH] = useState(200);
  const el = useRef<HTMLElement | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const titleId = useId(), bodyId = useId();
  const step = steps[i]!;
  const last = i === steps.length - 1;
  // The portal rebuilds its steps on every render; a step opens once, when i changes.
  const live = useRef(steps);
  live.current = steps;

  // Open the step: run its setup, wait (up to ~1.5s) for its target to render, bring it into view.
  useEffect(() => {
    let frame = 0, tries = 0, alive = true;
    const s = live.current[i]!;
    setReady(false);
    s.before?.();
    const look = () => {
      if (!alive) return;
      const t = findTarget(root, s.targets);
      if (!t && s.targets && tries++ < 90) { frame = requestAnimationFrame(look); return; }
      el.current = t;
      if (t) {
        const r = t.getBoundingClientRect();
        if (r.top < 72 || r.bottom > innerHeight - 24) {
          const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
          t.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
        }
      }
      setRect(t ? t.getBoundingClientRect() : null);
      setReady(true);
    };
    frame = requestAnimationFrame(look);
    return () => { alive = false; cancelAnimationFrame(frame); };
  }, [i, root]);

  // Keep the spotlight on its target through scrolling, resizing, layout changes and the
  // target's own entrance animation: measure every frame, re-render only when something moved.
  useLayoutEffect(() => {
    let frame = 0, last = '';
    const tick = () => {
      const r = el.current?.getBoundingClientRect();
      const key = `${innerWidth} ${innerHeight} ${r ? [r.left, r.top, r.width, r.height].map(Math.round).join(' ') : ''}`;
      if (key !== last) { last = key; setVp({ w: innerWidth, h: innerHeight }); setRect(r ?? null); }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [ready]);

  useEffect(() => { if (ready) card.current?.focus(); }, [ready, i]);
  useLayoutEffect(() => { if (card.current) setCardH(card.current.offsetHeight); }, [i, ready, vp.w]);

  const next = useCallback(() => (last ? onDone() : setI((n) => n + 1)), [last, onDone]);
  const back = useCallback(() => setI((n) => Math.max(0, n - 1)), []);

  // Keyboard: arrows step, Escape leaves, Tab stays inside the card.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onDone(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
      else if (e.key === 'Tab' && card.current) {
        const f = [...card.current.querySelectorAll<HTMLElement>('button')];
        if (!f.length) return;
        const at = f.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        f[at < 0 ? (e.shiftKey ? f.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + f.length) % f.length]!.focus();
      }
    };
    addEventListener('keydown', k, true);
    return () => removeEventListener('keydown', k, true);
  }, [next, back, onDone]);

  // Where the card goes: beside the target when there's room, else above or below it. Phones
  // get a full-width card at the bottom (or the top, when the target is low on the screen).
  const phone = vp.w < 640;
  const w = Math.min(CARD_W, vp.w - 32);
  let pos: React.CSSProperties;
  if (!rect) pos = { left: (vp.w - w) / 2, top: '50%', transform: 'translateY(-50%)' };
  else if (phone) pos = rect.top + rect.height / 2 > vp.h * 0.55 ? { left: 16, right: 16, top: 'max(16px, env(safe-area-inset-top))' } : { left: 16, right: 16, bottom: 'max(16px, env(safe-area-inset-bottom))' };
  else {
    const clampY = (y: number) => Math.max(16, Math.min(y, vp.h - 16 - cardH));
    const clampX = (x: number) => Math.max(16, Math.min(x, vp.w - 16 - w));
    const off = PAD + GAP;
    if (rect.right + off + w <= vp.w - 16) pos = { left: rect.right + off, top: clampY(rect.top) };
    else if (rect.left - off - w >= 16) pos = { left: rect.left - off - w, top: clampY(rect.top) };
    else if (vp.h - rect.bottom - off >= cardH + 16) pos = { left: clampX(rect.left), top: rect.bottom + off };
    else if (rect.top - off >= cardH + 16) pos = { left: clampX(rect.left), top: rect.top - off - cardH };
    else pos = { left: vp.w - 16 - w, top: vp.h - 16 - cardH }; // a big target: the corner, over it
  }

  return (
    <div className="fixed inset-0 z-85" data-tour-overlay>
      {/* The scrim, with a hole over the target. Clicks outside the card do nothing. */}
      <svg aria-hidden className="fixed inset-0 size-full fill-deep/55" width={vp.w} height={vp.h}>
        <path fillRule="evenodd" d={`M0 0H${vp.w}V${vp.h}H0Z` + (rect ? hole(rect.left - PAD, rect.top - PAD, rect.width + PAD * 2, rect.height + PAD * 2, 14) : '')} />
      </svg>
      {rect && <div aria-hidden className="pointer-events-none fixed rounded-[14px] ring-2 ring-white/80"
        style={{ top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }} />}

      <div ref={card} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={bodyId} tabIndex={-1}
        className={cx('fixed flex flex-col gap-3 rounded-lg bg-white p-5 shadow-modal outline-none transition-opacity duration-200', ready ? 'opacity-100' : 'opacity-0')}
        style={{ ...pos, width: phone ? undefined : w }}>
        <div className="flex items-center justify-between gap-3">
          <span className="label text-[9.5px] tracking-[.2em] text-fg-subtle">{i + 1} of {steps.length}</span>
          <button type="button" onClick={onDone} aria-label="End the tour" className="-m-1.5 flex size-8 items-center justify-center rounded-full text-fg-muted hover:bg-wash-2 hover:text-ink"><X size={14} /></button>
        </div>
        <span id={titleId} className="text-[16px] font-semibold leading-snug">{step.title}</span>
        <p id={bodyId} className="text-[13.5px] leading-[1.6] text-fg-muted text-pretty">{step.body}</p>
        <div className="flex items-center gap-2 pt-1">
          <span className="mr-auto flex gap-1.5" aria-hidden>
            {steps.map((s, n) => <span key={s.id} className={cx('h-1.5 rounded-full transition-all duration-300', n === i ? 'w-4 bg-primary' : 'w-1.5 bg-line-control')} />)}
          </span>
          {i > 0 && <button type="button" onClick={back} aria-label="Previous" className={cx(quietBtn, 'px-2.5')}><ArrowLeft size={14} /></button>}
          <button type="button" onClick={next} className={primaryBtn}>{last ? 'Done' : 'Next'}{!last && <ArrowRight size={13} weight="bold" />}</button>
        </div>
      </div>
    </div>
  );
}
