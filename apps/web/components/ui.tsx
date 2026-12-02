'use client';
import { useEffect, type ReactNode } from 'react';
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
      <span className={cx('relative h-[22px] w-9 shrink-0 rounded-pill transition-colors', on ? 'bg-primary' : 'bg-line-off')}>
        <span className={cx('absolute top-[3px] size-4 rounded-full bg-white shadow transition-[left]', on ? 'left-[17px]' : 'left-[3px]')} />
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

export function Modal({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-80 flex items-center justify-center bg-deep/40 p-5 backdrop-blur-[3px]" onClick={onClose}>
      <div
        role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-[min(560px,100%)] flex-col gap-5 overflow-auto rounded-xl bg-white p-[26px] shadow-modal"
      >
        {children}
      </div>
    </div>
  );
}

export function Toast() {
  const t = useToast();
  return (
    <div
      aria-live="polite"
      className={cx(
        'pointer-events-none fixed bottom-6 left-1/2 z-90 -translate-x-1/2 rounded-pill bg-ink px-[18px] py-[11px] text-[13px] text-white shadow-modal transition-all duration-300',
        t ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0',
      )}
    >
      {t?.text}
    </div>
  );
}

export const pillBtn = 'rounded-pill px-4 py-[9px] text-[12.5px] font-medium whitespace-nowrap transition';
export const primaryBtn = cx(pillBtn, 'bg-primary text-white font-semibold shadow-cta hover:bg-primary-hover disabled:bg-line-control disabled:shadow-none');
export const ghostBtn = cx(pillBtn, 'bg-white text-ink shadow-chip hover:shadow-pop');
// 16px on phones: iOS Safari zooms the page into any field smaller than that.
export const field = 'rounded-[10px] bg-surface px-3 py-2.5 text-base sm:text-[13px] text-ink outline-none focus:ring-1 focus:ring-inset focus:ring-primary';
