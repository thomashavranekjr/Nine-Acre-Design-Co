'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import type { PageStatus, User } from '@nineacre/db';
import { useToast } from '@/lib/store';

export const cx = (...c: (string | number | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** Small caps label (Josefin Sans). */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx('label text-[10px] tracking-[.24em]', className ?? 'text-primary')}>{children}</span>;
}

export function Avatar({ user, size = 28, ring }: { user: Pick<User, 'init' | 'bg' | 'fg' | 'name'>; size?: number; ring?: string }) {
  return (
    <span
      title={user.name}
      className="flex shrink-0 items-center justify-center rounded-full font-semibold"
      style={{ width: size, height: size, background: user.bg, color: user.fg, fontSize: Math.round(size * 0.36), boxShadow: ring }}
    >
      {user.init}
    </span>
  );
}

export function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-3 text-left">
      <span className="flex flex-col gap-0.5">
        <span className="text-[13px] font-semibold text-ink">{label}</span>
        {hint && <span className="text-xs text-fg-muted">{hint}</span>}
      </span>
      <span className={cx('relative h-[22px] w-[38px] shrink-0 rounded-pill p-[3px] transition-colors', on ? 'bg-primary' : 'bg-line-off')}>
        <span className={cx('block size-4 rounded-full bg-white shadow-knob transition-transform duration-200', on && 'translate-x-4')} />
      </span>
    </button>
  );
}

export const STATUS: Record<PageStatus, { label: string; dot: string; chip: string }> = {
  published: { label: 'Published', dot: 'bg-status-published', chip: 'bg-tint-green text-tint-green-fg' },
  changes: { label: 'Unpublished changes', dot: 'bg-status-changes', chip: 'bg-tint-amber text-tint-amber-fg' },
  draft: { label: 'Draft', dot: 'bg-transparent ring-[1.5px] ring-inset ring-status-draft', chip: 'bg-tint-gray text-tint-gray-fg' },
  internal: { label: 'Internal only', dot: 'bg-status-internal', chip: 'bg-tint-gray text-tint-gray-fg' },
};

export function StatusDot({ status, size = 7 }: { status: PageStatus; size?: number }) {
  return <span title={STATUS[status].label} className={cx('shrink-0 rounded-full', STATUS[status].dot)} style={{ width: size, height: size }} />;
}

/** Dialog: centered on desktop, a bottom sheet on phones. Its own scroll never chains to the page. */
export function Modal({ label, onClose, children, wide }: { label: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Escape closes only the topmost dialog (a preview can open over the Access panel).
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const open = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (open[open.length - 1] === box.current) onClose();
    };
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-80 flex items-end justify-center bg-deep/40 backdrop-blur-[3px] sm:items-center sm:p-5" onClick={onClose}>
      <div
        ref={box} role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}
        className={cx('flex max-h-[92dvh] w-full flex-col gap-5 overflow-y-auto overscroll-contain rounded-t-xl bg-white px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-6 shadow-modal sm:max-h-[88dvh] sm:rounded-xl sm:p-7', wide ? 'sm:w-[min(680px,100%)]' : 'sm:w-[min(540px,100%)]')}
      >
        {children}
      </div>
    </div>
  );
}

export function ModalHead({ eyebrow, title, sub }: { eyebrow: ReactNode; title: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Eyebrow>{eyebrow}</Eyebrow>
      <span className="font-display-72 text-[28px] leading-[1.1] tracking-[-.02em]">{title}</span>
      {sub && <span className="text-[13.5px] leading-normal text-fg-muted">{sub}</span>}
    </div>
  );
}

/** Pill segmented control. Thumb and track share the pill radius, so they nest. */
export function Segmented<T extends string>({ value, options, onChange, label, className }: {
  value: T; options: readonly (readonly [T, ReactNode])[]; onChange: (v: T) => void; label: string; className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cx('flex rounded-pill bg-wash-3 p-[3px]', className)}>
      {options.map(([k, l]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}
          className={cx('flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-pill px-3 py-[6px] text-[12.5px] sm:px-3.5 font-medium transition-colors',
            value === k ? 'bg-white text-ink shadow-thumb' : 'text-fg-muted hover:text-ink')}>
          {l}
        </button>
      ))}
    </div>
  );
}

/** Small uppercase heading for a section of a page or panel. */
export function SectionLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="label text-[9.5px] tracking-[.2em] text-fg-subtle">{children}</span>
      {aside && <span className="text-[11.5px] text-fg-subtle">{aside}</span>}
    </div>
  );
}

export function Toast() {
  const t = useToast();
  return (
    <div
      aria-live="polite" data-print-hide
      className={cx(
        'pointer-events-none fixed bottom-6 left-1/2 z-90 -translate-x-1/2 rounded-pill bg-ink px-[18px] py-[11px] text-[13px] text-white shadow-modal transition-all duration-300',
        t ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0',
      )}
    >
      {t?.text}
    </div>
  );
}

export const pillBtn = 'inline-flex items-center justify-center gap-1.5 rounded-pill px-4 py-[9px] text-[12.5px] font-medium whitespace-nowrap transition';
export const primaryBtn = cx(pillBtn, 'bg-primary text-white font-semibold shadow-cta hover:bg-primary-hover disabled:bg-line-control disabled:shadow-none');
export const ghostBtn = cx(pillBtn, 'bg-white text-ink shadow-ring hover:bg-wash');
/** Text-weight button for secondary actions in toolbars and panels. */
export const quietBtn = cx(pillBtn, 'px-3 text-fg-3 hover:bg-wash-2 hover:text-ink');
export const secondaryBtn = cx(pillBtn, 'bg-wash-2 text-ink hover:bg-wash-3');
// 16px on phones: iOS Safari zooms the page into any field smaller than that.
export const field = 'rounded-[10px] bg-surface px-3 py-2.5 text-base sm:text-[13px] text-ink outline-none focus:ring-1 focus:ring-inset focus:ring-primary';
