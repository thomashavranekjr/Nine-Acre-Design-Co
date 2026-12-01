'use client';
// Shared layout for long-form Readout blocks: card + sticky "On this page" nav that tracks scroll.
import { useEffect, useState, type ReactNode } from 'react';
import { cx } from '@/components/ui';

export function ReadoutFrame({ wide, toc, prefix, children }: { wide: boolean; toc: string[]; prefix: string; children: ReactNode }) {
  const [act, setAct] = useState(1);
  useEffect(() => {
    const on = () => {
      let a = 1;
      toc.forEach((_, i) => {
        const el = document.getElementById(`${prefix}-${i + 1}`);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.35) a = i + 1;
      });
      setAct(a);
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [toc, prefix]);
  return (
    <section className={cx('col-span-12 grid items-start gap-x-14 gap-y-7 rounded-lg bg-white p-5 shadow-card md:px-9 md:py-8', wide ? 'grid-cols-[180px_minmax(0,1fr)]' : 'grid-cols-1')}>
      {wide && (
        <nav aria-label="On this page" className="sticky top-6 flex flex-col gap-0.5">
          <span className="label pb-2 text-[9px] tracking-[.22em] text-fg-faint">On this page</span>
          {toc.map((h, i) => (
            <button key={h} type="button" onClick={() => document.getElementById(`${prefix}-${i + 1}`)?.scrollIntoView({ behavior: 'smooth' })}
              className={cx('border-l-2 px-2.5 py-1.5 text-left text-[13px] transition-colors hover:text-ink', act === i + 1 ? 'border-primary text-ink' : 'border-line-2 text-fg-muted')}>{h}</button>
          ))}
        </nav>
      )}
      <div className="flex min-w-0 flex-col gap-[clamp(48px,6vw,72px)]">{children}</div>
    </section>
  );
}

export function Section({ id, n, title, children }: { id: string; n?: string; title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-[22px]">
      <div id={id} className="flex scroll-mt-6 flex-col gap-2">
        {n && <span className="label text-[10px] tracking-[.2em] text-primary">{n}</span>}
        <h3 className="font-display-72 text-[clamp(24px,2.2vw,30px)] leading-[1.12] tracking-[-.02em]">{title}</h3>
      </div>
      {children}
    </div>
  );
}

export function Findings({ items }: { items: [string, string][] }) {
  return (
    <ul className="flex max-w-[72ch] flex-col gap-2.5">
      {items.map(([lead, rest]) => (
        <li key={lead} className="grid grid-cols-[14px_minmax(0,1fr)] gap-2 text-[14.5px] leading-[1.65] text-fg-2">
          <span className="mt-2.5 size-[5px] rounded-full bg-mist" /><span><strong className="font-semibold text-ink">{lead}</strong> {rest}</span>
        </li>
      ))}
    </ul>
  );
}

export function Considerations({ items }: { items: string[] }) {
  return (
    <div className="flex max-w-[72ch] flex-col gap-2.5 border-l-2 border-mist py-1 pl-[18px]">
      <span className="label text-[10px] tracking-[.22em] text-fg-muted">Considerations</span>
      {items.map((q) => <span key={q} className="text-[14.5px] leading-[1.65] text-fg-2">{q}</span>)}
    </div>
  );
}
